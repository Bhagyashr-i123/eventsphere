"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth-server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

type EventRow = Database["public"]["Tables"]["events"]["Row"];
type EventStatus = EventRow["status"];

export type EventActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; error: string };

const EVENT_STATUS_VALUES = [
  "upcoming",
  "active",
  "judging",
  "completed",
] as const satisfies readonly EventStatus[];

const dateStringSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^\d{4}-\d{2}-\d{2}$/.test(val),
    "Date must be in YYYY-MM-DD format."
  );

const eventPayloadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Event name must be at least 2 characters.")
      .max(120, "Event name must be 120 characters or fewer."),
    description: z
      .string()
      .trim()
      .max(2000, "Description must be 2000 characters or fewer.")
      .optional()
      .default(""),
    start_date: dateStringSchema.optional().default(""),
    end_date: dateStringSchema.optional().default(""),
    venue: z
      .string()
      .trim()
      .max(200, "Venue must be 200 characters or fewer.")
      .optional()
      .default(""),
    status: z.enum(EVENT_STATUS_VALUES),
  })
  .refine(
    (data) => {
      if (data.start_date && data.end_date) {
        return data.end_date >= data.start_date;
      }
      return true;
    },
    {
      message: "End date cannot be earlier than start date.",
      path: ["end_date"],
    }
  );

const updateEventSchema = eventPayloadSchema.safeExtend({
  id: z.string().uuid("Invalid event identifier."),
});

const uuidSchema = z.string().uuid("Invalid event identifier.");

function formatSupabaseEventError(
  context: string,
  error: {
    code?: string;
    message?: string;
    details?: string | null;
    hint?: string | null;
  } | null,
  fallbackMessage: string
): string {
  if (!error) return fallbackMessage;
  console.error(`[admin-events] ${context}:`, {
    code: error.code,
    message: error.message,
    details: error.details,
    hint: error.hint,
  });

  const msg = (error.message ?? "").toLowerCase();
  if (
    error.code === "PGRST204" ||
    (msg.includes("venue") && msg.includes("column"))
  ) {
    return "The database `events.venue` column is missing. Apply the pending SQL migration `20261204_event_venue_participants_limit.sql` in Supabase and retry.";
  }
  if (
    error.code === "23503" ||
    msg.includes("foreign key") ||
    msg.includes("linked")
  ) {
    return "This event cannot be deleted because it still has associated teams or historical records. Remove teams first or mark the event as completed.";
  }
  if (error.code === "23505") {
    return "An event with conflicting details already exists.";
  }
  if (error.code === "23514" || error.code === "22P02") {
    return "Please check that the event fields and dates are valid.";
  }
  if (error.code === "42501") {
    return "You do not have permission to perform this action.";
  }
  return fallbackMessage;
}

export type CreateEventInput = z.input<typeof eventPayloadSchema>;
export type UpdateEventInput = z.input<typeof updateEventSchema>;

export async function createEventAction(
  input: CreateEventInput
): Promise<EventActionResult<EventRow>> {
  const profile = await requireRole("super_admin");

  try {
    const parsed = eventPayloadSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid event details.",
      };
    }

    const { name, description, start_date, end_date, venue, status } = parsed.data;
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("events")
      .insert({
        name,
        description: description || null,
        start_date: start_date || null,
        end_date: end_date || null,
        venue: venue || null,
        status,
        created_by: profile.userId,
      })
      .select("*")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: formatSupabaseEventError(
          "createEventAction insert failed",
          error,
          "Failed to create event. Please try again."
        ),
      };
    }

    revalidatePath("/admin/events");
    revalidatePath("/admin/teams");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Event "${data.name}" created.`,
      data,
    };
  } catch (err) {
    console.error("[admin-events] createEventAction unexpected error:", err);
    return {
      ok: false,
      error: "Failed to create event.",
    };
  }
}

export async function updateEventAction(
  input: UpdateEventInput
): Promise<EventActionResult<EventRow>> {
  await requireRole("super_admin");

  try {
    const parsed = updateEventSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid event details.",
      };
    }

    const { id, name, description, start_date, end_date, venue, status } = parsed.data;
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("events")
      .update({
        name,
        description: description || null,
        start_date: start_date || null,
        end_date: end_date || null,
        venue: venue || null,
        status,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: formatSupabaseEventError(
          "updateEventAction update failed",
          error,
          "Event not found or could not be updated."
        ),
      };
    }

    revalidatePath("/admin/events");
    revalidatePath("/admin/teams");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Event "${data.name}" updated.`,
      data,
    };
  } catch (err) {
    console.error("[admin-events] updateEventAction unexpected error:", err);
    return {
      ok: false,
      error: "Failed to update event.",
    };
  }
}

export async function deleteEventAction(
  eventId: string
): Promise<EventActionResult> {
  await requireRole("super_admin");

  try {
    const parsedId = uuidSchema.safeParse(eventId);
    if (!parsedId.success) {
      return { ok: false, error: "Invalid event identifier." };
    }

    const supabase = await createClient();
    const { count, error: countError } = await supabase
      .from("teams")
      .select("id", { count: "exact", head: true })
      .eq("event_id", parsedId.data);

    if (countError) {
      console.error("[admin-events] deleteEventAction team count failed:", {
        code: countError.code,
        message: countError.message,
      });
      return {
        ok: false,
        error: "Unable to verify linked teams before deleting this event.",
      };
    }

    if ((count ?? 0) > 0) {
      return {
        ok: false,
        error:
          "This event cannot be deleted because it has teams linked to it. Delete or archive its teams first, or set the event status to Completed.",
      };
    }

    const { error } = await supabase
      .from("events")
      .delete()
      .eq("id", parsedId.data);

    if (error) {
      return {
        ok: false,
        error: formatSupabaseEventError(
          "deleteEventAction delete failed",
          error,
          "Failed to delete event."
        ),
      };
    }

    revalidatePath("/admin/events");
    revalidatePath("/admin/teams");
    revalidatePath("/admin");

    return {
      ok: true,
      message: "Event deleted.",
    };
  } catch (err) {
    console.error("[admin-events] deleteEventAction unexpected error:", err);
    return {
      ok: false,
      error: "Failed to delete event.",
    };
  }
}
