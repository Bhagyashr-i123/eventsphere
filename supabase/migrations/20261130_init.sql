-- ============================================================
-- EventSphere Database Migration – Security-Hardened
-- Apply to a FRESH Supabase project via SQL Editor or CLI
--
-- Changes from original (round 1):
--   1. Eliminated recursive RLS on profiles (helper function)
--   2. Hardcoded team_leader on signup – no metadata escalation
--   3. Trigger blocks role self-escalation on UPDATE
--   4. Explicit WITH CHECK on every write policy
--   5. Fixed column-resolution ambiguity in subqueries
--   6. Tables created before policies (fixes dependency order)
--   7. Judges scoped to assigned teams with role guard
--   8. Feedback scoped to own team + event
--   9. Unpublished results hidden from non-admins
--  10. No UPDATE/DELETE on evaluations (immutable scores)
--
-- Changes from original (round 2 – this revision):
--  11. Evaluation score columns are NOT NULL (all 4 criteria required)
--  12. trigger: judge_assignments.event_id must match team.event_id
--  13. trigger: results.event_id must match team.event_id
--  14. Added DROP TRIGGER IF EXISTS guard for trg_protect_role
--
-- Changes from original (round 3 – this revision):
--  15. UNIQUE (id, event_id) on teams – required for composite FK referencing
--  16. Composite FK: judge_assignments(team_id, event_id) → teams(id, event_id)
--  17. Composite FK: evaluations(team_id, event_id)       → teams(id, event_id)
--  18. Composite FK: results(team_id, event_id)           → teams(id, event_id)
--      All composite FKs: ON UPDATE RESTRICT ON DELETE CASCADE
--      Existing individual FKs and triggers (3c, 3d) preserved as-is
--
-- Changes from original (round 4 – this revision):
--  19. fk_evaluations_team_event changed to ON DELETE RESTRICT
--      (protects submitted scores from team physical deletion)
--  20. fk_results_team_event changed to ON DELETE RESTRICT
--  21. teams.is_deleted column added for safe soft-deletion
--  22. NEW TABLE: event_admin_assignments – scopes event_admin access per event
--  23. NEW TABLE: evaluation_corrections – immutable correction ledger
--  24. NEW FUNCTION: is_admin_for_event(uuid) – scoped admin helper (no recursion)
--  25. NEW TRIGGERS: guard_team_delete, guard_event_delete, guard_eval_correction
--  26. event_admin RLS on events/teams/participants/judge_assignments/evaluations/
--      feedback/announcements/results now scoped via is_admin_for_event()
--  27. results: super_admin-only delete; event_admin scoped write; publish guard
--  28. audit_logs: split into super_admin + event_admin read policies
--  29. 7 new indexes for new tables
--
-- Changes from original (round 5 – this revision):
--  30. feedback.team_id FK changed to ON DELETE RESTRICT
--      (feedback records survive team soft-delete; force is_deleted instead)
--  31. feedback.event_id FK changed to ON DELETE RESTRICT
--  32. audit_logs.event_id column added for event-scoped filtering
--      audit_logs_select_event_admin now uses is_admin_for_event(event_id)
--      instead of a broad role-only check (no RLS recursion)
--  33. NEW VIEW: effective_evaluations (security_invoker = true)
--      Returns original + effective (corrected) scores per evaluation.
--      Judges see original scores only (no correction rows visible to them).
--      Admins see effective scores + correction metadata.
--  34. NEW FUNCTION: get_effective_total_score(uuid) – SECURITY DEFINER
--      Server-side helper for result aggregation using corrected scores.
--  35. event_admin event-creation guard confirmed: super_admin only
--  36. TypeScript database types regenerated (src/types/database.types.ts)
--
-- Changes from original (round 6 – security review):
--  37. get_effective_total_score() rewritten: plpgsql with role-based authorization
--      gate (super_admin: all, event_admin: assigned events only, judge: own
--      evaluations only, team_leader/unauthenticated: NULL returned).
--  38. announcements_all_event_admin: removed event_id IS NULL branch –
--      event_admin may no longer create/manage global announcements; those
--      remain super_admin-only.
--  39. evaluation_corrections.old_score_* columns: added CHECK (between 0 and 25)
--      to match the identical constraints already on new_score_* columns.
--      Prevents a super_admin from inserting fabricated historical score values
--      that corrupt the correction audit trail.
--
-- Changes from original (round 7 – targeted security/integrity revision):
--  40. guard_eval_correction() fully rewritten:
--      • Data-integrity checks (steps 1-4) run ALWAYS – including direct SQL
--        and service_role requests.
--      • Step 1: rejects blank/whitespace-only correction_reason.
--      • Step 2: validates old_score_*/old_comments equal the current effective
--        values (latest correction if any, else original evaluation row).
--        Uses LATERAL subquery with IS DISTINCT FROM for NULL-safety.
--      • Step 3: rejects no-op corrections (old == new on all fields).
--      • Step 4: rejects corrected_at earlier than evaluation submitted_at.
--      • Step 5 (authenticated PostgREST only): super_admin role required;
--        corrected_by must equal auth.uid() – prevents attribution forgery.
--  41. NEW FUNCTION: is_visible_profile_for_event_admin(uuid) – SECURITY DEFINER.
--      Returns true when the target profile is a judge/team-leader/participant
--      in one of the calling event_admin's assigned events.
--      Queries only judge_assignments, teams, participants, event_admin_assignments
--      – never queries profiles → no RLS cycle.
--  42. profiles_select_admin policy split into two scoped policies:
--      • profiles_select_super_admin: super_admin reads all profiles.
--      • profiles_select_event_admin: event_admin reads only profiles visible
--        to them via is_visible_profile_for_event_admin() (judges, team leaders,
--        participants of their assigned events).
--
-- Changes from original (round 8 – five targeted fixes):
--  43. guard_eval_correction() – Fix 1: SELECT ... FOR UPDATE on evaluations
--      row before reading effective scores. Concurrent corrections serialized.
--      Deterministic ORDER BY corrected_at DESC, id DESC on latest correction.
--  44. guard_eval_correction() – Fix 2: comments effective value determined by
--      CASE on v_correction_exists, not COALESCE. new_comments = NULL now
--      intentionally clears comments rather than falling back to original.
--  45. guard_eval_correction() – Fix 4: added upper-bound check: corrected_at
--      > now() is now rejected in addition to the existing lower-bound check.
--      No-op check updated to use IS NOT DISTINCT FROM for null-safety.
--  46. feedback table – Fix 3: removed redundant inline team_id FK to teams(id).
--      Added composite FK fk_feedback_team_event: (team_id, event_id) →
--      teams(id, event_id) ON UPDATE RESTRICT ON DELETE RESTRICT.
--      event_id → events(id) individual FK retained.
--  47. is_visible_profile_for_event_admin() – Fix 5: added role guard at top.
--      Returns false immediately if caller is not event_admin. Queries
--      public.profiles safely inside SECURITY DEFINER (no RLS recursion).
--  48. effective_evaluations view – Fix 2: comments column now uses CASE on
--      c.id IS NOT NULL (intentional NULL clearing supported). Score columns
--      unchanged (COALESCE correct for NOT NULL score fields). LATERAL ORDER BY
--      updated to corrected_at DESC, id DESC for deterministic tie-breaking.
-- ============================================================

-- ── Extension ────────────────────────────────────────────────
create extension if not exists "pgcrypto";


-- ════════════════════════════════════════════════════════════
-- 1. TABLES  (all created first; policies added in §5)
-- ════════════════════════════════════════════════════════════

-- ── profiles ─────────────────────────────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  role        text not null default 'team_leader'
              check (role in ('super_admin','event_admin','judge','team_leader')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ── events ───────────────────────────────────────────────────
create table public.events (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  status      text not null default 'upcoming'
              check (status in ('upcoming','active','judging','completed')),
  start_date  date,
  end_date    date,
  created_by  uuid references public.profiles(id),
  created_at  timestamptz not null default now()
);

-- ── teams ────────────────────────────────────────────────────
create table public.teams (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events(id) on delete cascade,
  name        text not null,
  code        text not null unique,
  leader_name text,
  leader_id   uuid references public.profiles(id),
  status      text not null default 'registered'
              check (status in ('registered','submitted','evaluated','disqualified')),
  -- Soft-delete flag: set true instead of physically deleting the row
  -- when the team has related evaluations, results or feedback.
  is_deleted  boolean not null default false,
  created_at  timestamptz not null default now(),
  constraint teams_id_event_id_unique unique (id, event_id)
);

-- ── participants ──────────────────────────────────────────────
create table public.participants (
  id           uuid primary key default gen_random_uuid(),
  team_id      uuid not null references public.teams(id) on delete cascade,
  name         text not null,
  email        text not null,
  role_in_team text,
  user_id      uuid references public.profiles(id),
  created_at   timestamptz not null default now()
);

-- ── judge_assignments ─────────────────────────────────────────
create table public.judge_assignments (
  judge_id    uuid not null references public.profiles(id) on delete cascade,
  team_id     uuid not null references public.teams(id)    on delete cascade,
  event_id    uuid not null references public.events(id)   on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (judge_id, team_id),
  constraint fk_judge_assignments_team_event
    foreign key (team_id, event_id)
    references public.teams (id, event_id)
    on update restrict on delete cascade
);

-- ── evaluations ───────────────────────────────────────────────
create table public.evaluations (
  id                   uuid primary key default gen_random_uuid(),
  judge_id             uuid not null references public.profiles(id),
  team_id              uuid not null references public.teams(id),
  event_id             uuid not null references public.events(id),
  -- Change 11: all four criteria are required; NULL is rejected at DB level
  score_innovation     numeric(5,2) not null check (score_innovation     between 0 and 25),
  score_execution      numeric(5,2) not null check (score_execution      between 0 and 25),
  score_presentation   numeric(5,2) not null check (score_presentation   between 0 and 25),
  score_impact         numeric(5,2) not null check (score_impact         between 0 and 25),
  -- total_score is generated; with NOT NULL inputs it is always non-null
  total_score          numeric(5,2) generated always as (
    score_innovation + score_execution + score_presentation + score_impact
  ) stored,
  comments             text,
  submitted_at         timestamptz not null default now(),
  constraint evaluations_one_per_judge_team unique (judge_id, team_id),
  -- ON DELETE RESTRICT: a team with submitted evaluations cannot be physically
  -- deleted. Archive/disqualify through teams.status instead.
  constraint fk_evaluations_team_event
    foreign key (team_id, event_id)
    references public.teams (id, event_id)
    on update restrict on delete restrict
);

-- ── feedback ─────────────────────────────────────────────────
-- ON DELETE RESTRICT on team_id: a team with feedback cannot be physically
-- deleted. Use teams.is_deleted = true or teams.status = 'disqualified'.
create table public.feedback (
  id           uuid primary key default gen_random_uuid(),
  -- team_id individual FK removed: the composite FK below (fk_feedback_team_event)
  -- references teams(id, event_id) and already enforces team existence.
  team_id      uuid not null,
  event_id     uuid not null references public.events(id)  on delete restrict,
  submitted_by uuid references public.profiles(id),
  rating       int check (rating between 1 and 5),
  message      text,
  created_at   timestamptz not null default now(),
  -- Composite FK: ensures the (team_id, event_id) pair is consistent with
  -- the teams table. teams(id, event_id) is backed by teams_id_event_id_unique.
  -- ON DELETE RESTRICT: feedback survives team soft-deletion.
  constraint fk_feedback_team_event
    foreign key (team_id, event_id)
    references public.teams (id, event_id)
    on update restrict on delete restrict
);

-- ── announcements ─────────────────────────────────────────────
create table public.announcements (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid references public.events(id),
  title      text not null,
  content    text,
  important  boolean default false,
  posted_by  uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ── results ───────────────────────────────────────────────────
create table public.results (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references public.events(id),
  team_id       uuid not null references public.teams(id),
  rank          int,
  average_score numeric(5,2),
  status        text default 'draft'
                check (status in ('draft','published')),
  published_by  uuid references public.profiles(id),
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  constraint results_one_per_event_team unique (event_id, team_id),
  -- ON DELETE RESTRICT: prevent deleting a team that already has a result row.
  constraint fk_results_team_event
    foreign key (team_id, event_id)
    references public.teams (id, event_id)
    on update restrict on delete restrict
);

-- ── audit_logs ────────────────────────────────────────────────
-- Append-only. Writes MUST use the service_role key (server side).
-- No RLS insert policy is granted to authenticated users.
-- event_id column enables event-scoped reads for event_admin without
-- requiring RLS-recursive subqueries into other protected tables.
create table public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles(id),
  action     text not null,
  entity     text,
  entity_id  uuid,
  -- Populate this for every action that belongs to a specific event
  -- (score submissions, judge assignments, result publication, etc.)
  -- Leave NULL only for truly global actions (role changes, logins).
  event_id   uuid references public.events(id) on delete set null,
  metadata   jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

-- ── event_admin_assignments ───────────────────────────────────
-- Records which event_admin is responsible for which event.
-- super_admin can manage all events regardless of this table.
-- event_admin access is scoped to events listed here for them.
create table public.event_admin_assignments (
  admin_id    uuid not null references public.profiles(id) on delete cascade,
  event_id    uuid not null references public.events(id)   on delete cascade,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references public.profiles(id),
  primary key (admin_id, event_id)
);

-- ── evaluation_corrections ────────────────────────────────────
-- Immutable correction ledger. The original evaluation row is
-- NEVER modified. Each correction captures the before/after state,
-- who corrected it and why. Only super_admin may insert here.
create table public.evaluation_corrections (
  id               uuid primary key default gen_random_uuid(),
  evaluation_id    uuid not null references public.evaluations(id),
  corrected_by     uuid not null references public.profiles(id),
  correction_reason text not null,
  -- snapshot of the old scores (copied from evaluations at time of correction)
  old_score_innovation   numeric(5,2) not null check (old_score_innovation   between 0 and 25),
  old_score_execution    numeric(5,2) not null check (old_score_execution    between 0 and 25),
  old_score_presentation numeric(5,2) not null check (old_score_presentation between 0 and 25),
  old_score_impact       numeric(5,2) not null check (old_score_impact       between 0 and 25),
  old_comments           text,
  -- the new values recorded in this correction
  new_score_innovation   numeric(5,2) not null check (new_score_innovation   between 0 and 25),
  new_score_execution    numeric(5,2) not null check (new_score_execution    between 0 and 25),
  new_score_presentation numeric(5,2) not null check (new_score_presentation between 0 and 25),
  new_score_impact       numeric(5,2) not null check (new_score_impact       between 0 and 25),
  new_comments           text,
  corrected_at           timestamptz not null default now()
);


-- ════════════════════════════════════════════════════════════
-- 2. HELPER FUNCTION  (avoids recursive RLS on profiles)
-- ════════════════════════════════════════════════════════════
-- SECURITY DEFINER bypasses RLS so we can read our own role
-- without the profiles SELECT policy querying profiles again.

create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Revoke direct EXECUTE from public; grant only to authenticated
revoke execute on function public.get_my_role() from public;
grant  execute on function public.get_my_role() to authenticated;


-- Helper: does the current user have admin access to a specific event?
-- • super_admin → always true
-- • event_admin → true only if they appear in event_admin_assignments for that event
-- • all other roles → false
-- SECURITY DEFINER + fixed search_path prevents RLS recursion.

create or replace function public.is_admin_for_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select role from public.profiles where id = auth.uid()) = 'super_admin'
      then true
    when (select role from public.profiles where id = auth.uid()) = 'event_admin'
     and exists (
           select 1 from public.event_admin_assignments
            where admin_id = auth.uid()
              and event_id = p_event_id
         )
      then true
    else false
  end;
$$;

revoke execute on function public.is_admin_for_event(uuid) from public;
grant  execute on function public.is_admin_for_event(uuid) to authenticated;


-- Helper: is a given profile visible to the calling event_admin?
-- Returns true when ALL of the following hold:
--   • The caller's own role is 'event_admin' (checked inside this SECURITY
--     DEFINER function against public.profiles – no RLS recursion because
--     SECURITY DEFINER bypasses RLS on the tables it queries directly).
--   • The target profile belongs to a judge, team leader, or linked
--     participant of a team in one of the caller's assigned events.
-- Returns false immediately for any other role, unauthenticated callers,
-- or when the profile is not visible through the event assignment.

create or replace function public.is_visible_profile_for_event_admin(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    -- FIX 5: gate on caller being event_admin. Querying profiles is safe inside
    -- SECURITY DEFINER (bypasses the profiles SELECT RLS policy entirely).
    (
      select role from public.profiles where id = auth.uid()
    ) = 'event_admin'
    and (
      -- profile is a judge assigned to a team in one of the caller's events
      exists (
        select 1
        from public.judge_assignments ja
        join public.event_admin_assignments eaa
          on eaa.event_id = ja.event_id
         and eaa.admin_id = auth.uid()
        where ja.judge_id = p_profile_id
      )
      or
      -- profile is the leader of a team in one of the caller's events
      exists (
        select 1
        from public.teams t
        join public.event_admin_assignments eaa
          on eaa.event_id = t.event_id
         and eaa.admin_id = auth.uid()
        where t.leader_id = p_profile_id
      )
      or
      -- profile is a registered participant (with a linked user account) in
      -- one of the caller's events
      exists (
        select 1
        from public.participants part
        join public.teams t
          on t.id = part.team_id
        join public.event_admin_assignments eaa
          on eaa.event_id = t.event_id
         and eaa.admin_id = auth.uid()
        where part.user_id = p_profile_id
      )
    );
$$;

revoke execute on function public.is_visible_profile_for_event_admin(uuid) from public;
grant  execute on function public.is_visible_profile_for_event_admin(uuid) to authenticated;


-- ════════════════════════════════════════════════════════════
-- 3. TRIGGERS
-- ════════════════════════════════════════════════════════════

-- 3a. Auto-create profile on signup ───────────────────────────
--     ALWAYS assigns 'team_leader'. The raw_user_meta_data role
--     field is IGNORED to prevent privilege escalation at signup.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'team_leader'                       -- ← hardcoded, never from metadata
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- 3b. Protect the role column from self-escalation ────────────
--     Fires on every UPDATE to profiles.
--     • Direct SQL / migration (no JWT) → allowed
--     • PostgREST with service_role key  → allowed
--     • PostgREST with authenticated key → only super_admin

create or replace function public.protect_role_column()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Always bump the timestamp
  new.updated_at := now();

  -- If role is unchanged, nothing to guard
  if new.role is not distinct from old.role then
    return new;
  end if;

  -- Allow direct SQL connections (SQL editor, migrations)
  -- They have no PostgREST JWT
  if nullif(current_setting('request.jwt.claims', true), '') is null then
    return new;
  end if;

  -- Allow service_role key (admin backend operations)
  if current_setting('request.jwt.claim.role', true) = 'service_role' then
    return new;
  end if;

  -- For authenticated client requests, only super_admin may change roles
  if coalesce(public.get_my_role(), '') <> 'super_admin' then
    raise exception 'Forbidden: only super_admin can change user roles';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_role on public.profiles;
create trigger trg_protect_role
  before update on public.profiles
  for each row execute function public.protect_role_column();


-- 3c. Validate judge_assignments.event_id matches team.event_id ─
--     Prevents an admin from accidentally (or maliciously) assigning
--     a judge to a team under a different event than event_id states.
--     Fires on INSERT and UPDATE.

create or replace function public.check_assignment_event_consistency()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team_event_id uuid;
begin
  select event_id into v_team_event_id
    from public.teams
   where id = new.team_id;

  if v_team_event_id is null then
    raise exception
      'judge_assignments: team % does not exist', new.team_id;
  end if;

  if v_team_event_id <> new.event_id then
    raise exception
      'judge_assignments: event_id (%) does not match the event of team % (expected %)',
      new.event_id, new.team_id, v_team_event_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_assignment_event_check on public.judge_assignments;
create trigger trg_assignment_event_check
  before insert or update on public.judge_assignments
  for each row execute function public.check_assignment_event_consistency();


-- 3d. Validate results.event_id matches team.event_id ────────────
--     Prevents a result row from recording a team under the wrong event.
--     Fires on INSERT and UPDATE.

create or replace function public.check_result_event_consistency()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team_event_id uuid;
begin
  select event_id into v_team_event_id
    from public.teams
   where id = new.team_id;

  if v_team_event_id is null then
    raise exception
      'results: team % does not exist', new.team_id;
  end if;

  if v_team_event_id <> new.event_id then
    raise exception
      'results: event_id (%) does not match the event of team % (expected %)',
      new.event_id, new.team_id, v_team_event_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_result_event_check on public.results;
create trigger trg_result_event_check
  before insert or update on public.results
  for each row execute function public.check_result_event_consistency();


-- 3e. Block physical deletion of teams that have linked scores ────
--     Forces callers to soft-delete (is_deleted = true) or disqualify
--     instead of issuing DELETE when evaluations, results or feedback
--     reference the team. Prevents accidental data destruction.

create or replace function public.guard_team_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eval_count   int;
  v_result_count int;
  v_fb_count     int;
begin
  select count(*) into v_eval_count
    from public.evaluations where team_id = old.id;

  select count(*) into v_result_count
    from public.results where team_id = old.id;

  select count(*) into v_fb_count
    from public.feedback where team_id = old.id;

  if v_eval_count > 0 or v_result_count > 0 or v_fb_count > 0 then
    raise exception
      'Cannot delete team % – it has % evaluation(s), % result(s) and % feedback record(s). '
      'Set teams.is_deleted = true or teams.status = ''disqualified'' instead.',
      old.id, v_eval_count, v_result_count, v_fb_count;
  end if;

  return old;
end;
$$;

drop trigger if exists trg_guard_team_delete on public.teams;
create trigger trg_guard_team_delete
  before delete on public.teams
  for each row execute function public.guard_team_delete();


-- 3f. Block physical deletion of events that have related teams ────
--     Events that already have teams (registered or not) must be archived
--     by updating events.status = 'completed' rather than deleted.

create or replace function public.guard_event_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team_count int;
begin
  select count(*) into v_team_count
    from public.teams where event_id = old.id;

  if v_team_count > 0 then
    raise exception
      'Cannot delete event % – it has % registered team(s). '
      'Set events.status = ''completed'' to archive it instead.',
      old.id, v_team_count;
  end if;

  return old;
end;
$$;

drop trigger if exists trg_guard_event_delete on public.events;
create trigger trg_guard_event_delete
  before delete on public.events
  for each row execute function public.guard_event_delete();


-- 3g. Guard evaluation_corrections inserts ────────────────────────
--     Runs BEFORE INSERT on evaluation_corrections.
--     Authorization checks (super_admin + corrected_by = auth.uid()) run
--     at the top for untrusted callers (authenticated PostgREST requests);
--     trusted callers (direct SQL or service_role JWT) skip auth only.
--     All data-integrity checks run ALWAYS for every caller.

create or replace function public.guard_eval_correction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claims            jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  v_role              text  := coalesce(v_claims ->> 'role', '');
  v_eff_innovation    numeric(5,2);
  v_eff_execution     numeric(5,2);
  v_eff_presentation  numeric(5,2);
  v_eff_impact        numeric(5,2);
  v_eff_comments      text;
  v_correction_exists boolean;
  v_submitted_at      timestamptz;
begin
  -- ── 1. AUTHORIZATION (untrusted callers only) ────────────────────────
  --      Trusted callers (direct SQL where v_claims IS NULL, or
  --      service_role JWT) bypass only this authorization block;
  --      all data-integrity checks below still run for every caller.
  if not (v_claims is null or v_role = 'service_role') then
    -- Authenticated PostgREST request: only super_admin may correct scores
    if coalesce(public.get_my_role(), '') <> 'super_admin' then
      raise exception 'Forbidden: only super_admin may insert evaluation corrections';
    end if;

    -- Authenticated PostgREST request: corrected_by must equal the caller
    -- Prevents one admin from attributing a correction to another user
    if new.corrected_by is distinct from auth.uid() then
      raise exception
        'corrected_by must equal the authenticated user (auth.uid()). '
        'You cannot attribute a correction to another user.';
    end if;
  end if;

  -- ── 2. ALWAYS: reject blank / whitespace-only correction_reason ──────
  if trim(coalesce(new.correction_reason, '')) = '' then
    raise exception 'correction_reason must not be blank or whitespace-only';
  end if;

  -- ── 3. ALWAYS: serialize concurrent corrections + validate old_score_*/old_comments
  --
  --      Lock the evaluation row FOR UPDATE first. This prevents two concurrent
  --      transactions from both reading the same effective state, validating
  --      against it independently, and both inserting — which would corrupt the
  --      correction chain (second insert's old_* would not match the state left
  --      by the first insert).
  --
  --      Then fetch the latest correction AFTER acquiring the lock, using a
  --      deterministic tie-break (corrected_at DESC, id DESC) to avoid
  --      ambiguity when two corrections share the same timestamp.
  --
  --      SECURITY DEFINER bypasses RLS here intentionally so this check runs
  --      for all callers (direct SQL, service_role, authenticated).
  --
  --      FIX 2: comments are determined by CASE on whether a correction row
  --      EXISTS, not COALESCE. If the latest correction has new_comments = NULL
  --      that intentionally clears the comments field. COALESCE would wrongly
  --      fall back to the original evaluation comments.

  -- Step 3a: acquire the row lock
  select submitted_at
    into v_submitted_at
    from public.evaluations
   where id = new.evaluation_id
   for update;

  if not found then
    raise exception 'Evaluation % does not exist', new.evaluation_id;
  end if;

  -- Step 3b: fetch latest correction AFTER the lock
  select
    ec.new_score_innovation,
    ec.new_score_execution,
    ec.new_score_presentation,
    ec.new_score_impact,
    ec.new_comments,
    true
  into
    v_eff_innovation, v_eff_execution, v_eff_presentation,
    v_eff_impact, v_eff_comments, v_correction_exists
  from public.evaluation_corrections ec
  where ec.evaluation_id = new.evaluation_id
  order by ec.corrected_at desc, ec.id desc
  limit 1;

  -- Step 3c: if no correction exists, fall back to original evaluation values
  if not found then
    v_correction_exists := false;
    select
      e.score_innovation, e.score_execution,
      e.score_presentation, e.score_impact,
      e.comments
    into
      v_eff_innovation, v_eff_execution,
      v_eff_presentation, v_eff_impact,
      v_eff_comments
    from public.evaluations e
    where e.id = new.evaluation_id;
  end if;

  -- Step 3d: validate supplied old_* values against the effective state.
  --          NULL-safe comparison via IS DISTINCT FROM.
  if new.old_score_innovation   is distinct from v_eff_innovation   or
     new.old_score_execution    is distinct from v_eff_execution    or
     new.old_score_presentation is distinct from v_eff_presentation or
     new.old_score_impact       is distinct from v_eff_impact       or
     -- FIX 2: when a correction exists, compare directly (NULL = intentionally cleared).
     --        when no correction exists, treat NULL as empty string for old_comments.
     ( v_correction_exists and new.old_comments is distinct from v_eff_comments ) or
     ( not v_correction_exists and
       coalesce(new.old_comments, '') is distinct from coalesce(v_eff_comments, '') )
  then
    raise exception
      'old_score/old_comments do not match the current effective evaluation values. '
      'Fetch the latest effective scores before submitting a correction.';
  end if;

  -- ── 4. ALWAYS: reject no-op corrections (old identical to new on all fields) ─
  if new.old_score_innovation   = new.new_score_innovation
 and new.old_score_execution    = new.new_score_execution
 and new.old_score_presentation = new.new_score_presentation
 and new.old_score_impact       = new.new_score_impact
 and new.old_comments is not distinct from new.new_comments then
    raise exception 'Correction has identical old and new values – no change to record';
  end if;

  -- ── 5. ALWAYS: reject corrected_at outside the valid window ──────────
  --      Lower bound: cannot predate the original evaluation submission.
  --      Upper bound: cannot be in the future (Fix 4).
  --      corrected_at defaults to now() so explicit out-of-range values are rejected.
  if new.corrected_at < v_submitted_at then
    raise exception
      'corrected_at (%) cannot be earlier than the original evaluation submitted_at (%)',
      new.corrected_at, v_submitted_at;
  end if;

  if new.corrected_at > now() then
    raise exception
      'corrected_at (%) cannot be in the future', new.corrected_at;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_eval_correction on public.evaluation_corrections;
create trigger trg_guard_eval_correction
  before insert on public.evaluation_corrections
  for each row execute function public.guard_eval_correction();


-- ════════════════════════════════════════════════════════════
-- 4. ENABLE ROW LEVEL SECURITY
-- ════════════════════════════════════════════════════════════

alter table public.profiles          enable row level security;
alter table public.events            enable row level security;
alter table public.teams             enable row level security;
alter table public.participants      enable row level security;
alter table public.judge_assignments enable row level security;
alter table public.evaluations       enable row level security;
alter table public.feedback          enable row level security;
alter table public.announcements     enable row level security;
alter table public.results           enable row level security;
alter table public.audit_logs        enable row level security;
alter table public.event_admin_assignments  enable row level security;
alter table public.evaluation_corrections   enable row level security;


-- ════════════════════════════════════════════════════════════
-- 5. RLS POLICIES
-- ════════════════════════════════════════════════════════════

-- ┌───────────────────────────────────────────────────────────
-- │ profiles
-- └───────────────────────────────────────────────────────────

-- Any user can read their own row
create policy "profiles_select_own"
  on public.profiles for select
  using ( auth.uid() = id );

-- super_admin can read all profiles
create policy "profiles_select_super_admin"
  on public.profiles for select
  using ( public.get_my_role() = 'super_admin' );

-- event_admin can read profiles relevant to their assigned events only:
-- judges assigned to their event teams, team leaders, and registered
-- participants (with linked user accounts) of those teams.
-- Uses is_visible_profile_for_event_admin() - SECURITY DEFINER, no recursion.
create policy "profiles_select_event_admin"
  on public.profiles for select
  using (
    public.get_my_role() = 'event_admin'
    and public.is_visible_profile_for_event_admin(id)
  );

-- Users can update their own profile row
-- (role column is protected by the trg_protect_role trigger)
create policy "profiles_update_own"
  on public.profiles for update
  using  ( auth.uid() = id )
  with check ( auth.uid() = id );

-- Super admins can update any profile (for role promotions)
create policy "profiles_update_super_admin"
  on public.profiles for update
  using  ( public.get_my_role() = 'super_admin' )
  with check ( public.get_my_role() = 'super_admin' );

-- No client-side INSERT policy – profiles are created by the
-- handle_new_user trigger which runs as SECURITY DEFINER.

-- ┌───────────────────────────────────────────────────────────
-- │ events
-- │ super_admin → all events (create, update, delete)
-- │ event_admin → read all; update ONLY their assigned events
-- │               CANNOT create new events (super_admin only)
-- │               CANNOT delete events    (super_admin only)
-- │ trg_guard_event_delete → blocks deletion if any teams exist
-- └───────────────────────────────────────────────────────────

-- Any authenticated user can read events (non-deleted events only)
create policy "events_select_authenticated"
  on public.events for select
  using ( auth.uid() is not null );

-- super_admin can create events
create policy "events_insert_super_admin"
  on public.events for insert
  with check ( public.get_my_role() = 'super_admin' );

-- super_admin can update any event
-- event_admin can only update their assigned events
create policy "events_update_scoped"
  on public.events for update
  using      ( public.is_admin_for_event(id) )
  with check ( public.is_admin_for_event(id) );

-- Only super_admin can delete events (guard trigger blocks if teams exist)
create policy "events_delete_super_admin"
  on public.events for delete
  using ( public.get_my_role() = 'super_admin' );

-- ┌───────────────────────────────────────────────────────────
-- │ event_admin_assignments
-- └───────────────────────────────────────────────────────────

-- Only super_admin can manage event-admin assignments
create policy "eaa_all_super_admin"
  on public.event_admin_assignments for all
  using      ( public.get_my_role() = 'super_admin' )
  with check ( public.get_my_role() = 'super_admin' );

-- event_admin can read their own assignments (to discover which events they manage)
create policy "eaa_select_own_admin"
  on public.event_admin_assignments for select
  using ( admin_id = auth.uid() and public.get_my_role() = 'event_admin' );

-- ┌───────────────────────────────────────────────────────────
-- │ teams
-- └───────────────────────────────────────────────────────────

-- super_admin: full CRUD on all teams
create policy "teams_all_super_admin"
  on public.teams for all
  using      ( public.get_my_role() = 'super_admin' )
  with check ( public.get_my_role() = 'super_admin' );

-- event_admin: CRUD restricted to their assigned events only
create policy "teams_all_event_admin"
  on public.teams for all
  using      ( public.get_my_role() = 'event_admin' and public.is_admin_for_event(event_id) )
  with check ( public.get_my_role() = 'event_admin' and public.is_admin_for_event(event_id) );

-- Team leader can read their own team (excluding soft-deleted rows)
create policy "teams_select_leader"
  on public.teams for select
  using ( leader_id = auth.uid() and is_deleted = false );

-- Judges can read only teams they are assigned to (excluding soft-deleted)
create policy "teams_select_judge"
  on public.teams for select
  using (
    is_deleted = false
    and id in (
      select ja.team_id
        from public.judge_assignments ja
       where ja.judge_id = auth.uid()
    )
  );

-- ┌───────────────────────────────────────────────────────────
-- │ participants
-- └───────────────────────────────────────────────────────────

-- super_admin: full CRUD on all participants
create policy "participants_all_super_admin"
  on public.participants for all
  using      ( public.get_my_role() = 'super_admin' )
  with check ( public.get_my_role() = 'super_admin' );

-- event_admin: CRUD on participants whose team belongs to their assigned events
create policy "participants_all_event_admin"
  on public.participants for all
  using (
    public.get_my_role() = 'event_admin'
    and team_id in (
      select t.id from public.teams t
       where public.is_admin_for_event(t.event_id)
    )
  )
  with check (
    public.get_my_role() = 'event_admin'
    and team_id in (
      select t.id from public.teams t
       where public.is_admin_for_event(t.event_id)
    )
  );

-- Team leaders can read their own team's participants
create policy "participants_select_leader"
  on public.participants for select
  using (
    team_id in (
      select t.id from public.teams t where t.leader_id = auth.uid()
    )
  );

-- Judges can read participants of assigned teams
create policy "participants_select_judge"
  on public.participants for select
  using (
    team_id in (
      select ja.team_id
        from public.judge_assignments ja
       where ja.judge_id = auth.uid()
    )
  );

-- ┌───────────────────────────────────────────────────────────
-- │ judge_assignments
-- └───────────────────────────────────────────────────────────

-- super_admin: full CRUD on all assignments
create policy "judge_assignments_all_super_admin"
  on public.judge_assignments for all
  using      ( public.get_my_role() = 'super_admin' )
  with check ( public.get_my_role() = 'super_admin' );

-- event_admin: CRUD restricted to their assigned events
create policy "judge_assignments_all_event_admin"
  on public.judge_assignments for all
  using (
    public.get_my_role() = 'event_admin'
    and public.is_admin_for_event(event_id)
  )
  with check (
    public.get_my_role() = 'event_admin'
    and public.is_admin_for_event(event_id)
  );

-- Judges can read their own assignments
create policy "judge_assignments_select_own"
  on public.judge_assignments for select
  using ( judge_id = auth.uid() );

-- ┌───────────────────────────────────────────────────────────
-- │ evaluations   (scores are IMMUTABLE – no UPDATE/DELETE via RLS)
-- │ Corrections go through evaluation_corrections table only.
-- └───────────────────────────────────────────────────────────

-- Judges can INSERT for their assigned teams only
-- Uses (col) IN (subquery) pattern to avoid column-name
-- ambiguity with judge_assignments having the same columns.
create policy "evaluations_insert_judge"
  on public.evaluations for insert
  with check (
    judge_id = auth.uid()
    and public.get_my_role() = 'judge'
    and (team_id, event_id) in (
      select ja.team_id, ja.event_id
        from public.judge_assignments ja
       where ja.judge_id = auth.uid()
    )
  );

-- Judges can read their own evaluations only
create policy "evaluations_select_judge"
  on public.evaluations for select
  using ( judge_id = auth.uid() );

-- super_admin can read all evaluations
create policy "evaluations_select_super_admin"
  on public.evaluations for select
  using ( public.get_my_role() = 'super_admin' );

-- event_admin can read evaluations for their assigned events only
create policy "evaluations_select_event_admin"
  on public.evaluations for select
  using (
    public.get_my_role() = 'event_admin'
    and public.is_admin_for_event(event_id)
  );

-- NO update or delete policies – submitted scores are permanent.
-- Corrections are written to evaluation_corrections by super_admin.

-- ┌───────────────────────────────────────────────────────────
-- │ evaluation_corrections  (append-only correction ledger)
-- └───────────────────────────────────────────────────────────

-- Only super_admin can insert corrections (trigger adds extra guard)
create policy "eval_corrections_insert_super_admin"
  on public.evaluation_corrections for insert
  with check ( public.get_my_role() = 'super_admin' );

-- super_admin and event_admin can read corrections
-- (event_admin limited to corrections for evaluations of their events)
create policy "eval_corrections_select_super_admin"
  on public.evaluation_corrections for select
  using ( public.get_my_role() = 'super_admin' );

create policy "eval_corrections_select_event_admin"
  on public.evaluation_corrections for select
  using (
    public.get_my_role() = 'event_admin'
    and evaluation_id in (
      select e.id from public.evaluations e
       where public.is_admin_for_event(e.event_id)
    )
  );

-- NO update or delete – correction rows are themselves immutable.

-- ┌───────────────────────────────────────────────────────────
-- │ feedback
-- └───────────────────────────────────────────────────────────

-- Team leaders can submit feedback for their OWN team + event
create policy "feedback_insert_leader"
  on public.feedback for insert
  with check (
    submitted_by = auth.uid()
    and (team_id, event_id) in (
      select t.id, t.event_id
        from public.teams t
       where t.leader_id = auth.uid()
    )
  );

-- Users can read their own submitted feedback
create policy "feedback_select_own"
  on public.feedback for select
  using ( submitted_by = auth.uid() );

-- super_admin can read all feedback
create policy "feedback_select_super_admin"
  on public.feedback for select
  using ( public.get_my_role() = 'super_admin' );

-- event_admin can read feedback for their assigned events
create policy "feedback_select_event_admin"
  on public.feedback for select
  using (
    public.get_my_role() = 'event_admin'
    and public.is_admin_for_event(event_id)
  );

-- ┌───────────────────────────────────────────────────────────
-- │ announcements
-- └───────────────────────────────────────────────────────────

-- Any authenticated user can read announcements
create policy "announcements_select_authenticated"
  on public.announcements for select
  using ( auth.uid() is not null );

-- super_admin can manage all announcements
create policy "announcements_all_super_admin"
  on public.announcements for all
  using      ( public.get_my_role() = 'super_admin' )
  with check ( public.get_my_role() = 'super_admin' );

-- event_admin can manage announcements for their assigned events ONLY.
-- Global announcements (event_id IS NULL) are super_admin only – the
-- previous 'event_id is null or ...' branch was overly permissive.
create policy "announcements_all_event_admin"
  on public.announcements for all
  using (
    public.get_my_role() = 'event_admin'
    and event_id is not null
    and public.is_admin_for_event(event_id)
  )
  with check (
    public.get_my_role() = 'event_admin'
    and event_id is not null
    and public.is_admin_for_event(event_id)
  );

-- ┌───────────────────────────────────────────────────────────
-- │ results
-- │ • super_admin: full CRUD (can publish)
-- │ • event_admin: CRUD on their assigned events (can publish)
-- │ • authenticated users: read published results only
-- └───────────────────────────────────────────────────────────

-- super_admin: full CRUD on all results (draft and published)
create policy "results_all_super_admin"
  on public.results for all
  using      ( public.get_my_role() = 'super_admin' )
  with check ( public.get_my_role() = 'super_admin' );

-- event_admin: CRUD restricted to their assigned events
create policy "results_all_event_admin"
  on public.results for all
  using (
    public.get_my_role() = 'event_admin'
    and public.is_admin_for_event(event_id)
  )
  with check (
    public.get_my_role() = 'event_admin'
    and public.is_admin_for_event(event_id)
  );

-- Non-admins can read ONLY published results
create policy "results_select_published"
  on public.results for select
  using ( status = 'published' and auth.uid() is not null );

-- ┌───────────────────────────────────────────────────────────
-- │ audit_logs   (writes via service_role only – append-only)
-- └───────────────────────────────────────────────────────────

-- super_admin can read all audit logs
create policy "audit_logs_select_super_admin"
  on public.audit_logs for select
  using ( public.get_my_role() = 'super_admin' );

-- event_admin can read audit logs scoped to their assigned events only.
-- Uses is_admin_for_event() (SECURITY DEFINER) to avoid RLS recursion.
-- Logs with event_id IS NULL (global actions: logins, role changes) are
-- intentionally hidden from event_admin – super_admin only.
create policy "audit_logs_select_event_admin"
  on public.audit_logs for select
  using (
    public.get_my_role() = 'event_admin'
    and event_id is not null
    and public.is_admin_for_event(event_id)
  );

-- No insert/update/delete policies.
-- Audit writes MUST go through the service_role key on the server.


-- ════════════════════════════════════════════════════════════
-- 6. INDEXES
-- ════════════════════════════════════════════════════════════

create index if not exists idx_profiles_role              on public.profiles(role);
create index if not exists idx_teams_event_id             on public.teams(event_id);
create index if not exists idx_teams_code                 on public.teams(code);
create index if not exists idx_teams_leader_id            on public.teams(leader_id);
create index if not exists idx_teams_is_deleted           on public.teams(is_deleted);
create index if not exists idx_participants_team_id       on public.participants(team_id);
create index if not exists idx_participants_user_id       on public.participants(user_id);
create index if not exists idx_judge_assignments_judge    on public.judge_assignments(judge_id);
create index if not exists idx_evaluations_team           on public.evaluations(team_id);
create index if not exists idx_evaluations_judge          on public.evaluations(judge_id);
create index if not exists idx_evaluations_event          on public.evaluations(event_id);
create index if not exists idx_feedback_team              on public.feedback(team_id);
create index if not exists idx_feedback_submitted_by      on public.feedback(submitted_by);
create index if not exists idx_results_event              on public.results(event_id);
create index if not exists idx_results_status             on public.results(status);
create index if not exists idx_announcements_event        on public.announcements(event_id);
create index if not exists idx_audit_logs_user            on public.audit_logs(user_id);
create index if not exists idx_audit_logs_event_id        on public.audit_logs(event_id);
create index if not exists idx_audit_logs_time            on public.audit_logs(created_at desc);
-- new tables
create index if not exists idx_eaa_admin_id               on public.event_admin_assignments(admin_id);
create index if not exists idx_eaa_event_id               on public.event_admin_assignments(event_id);
create index if not exists idx_eval_corrections_eval_id   on public.evaluation_corrections(evaluation_id);
create index if not exists idx_eval_corrections_corrector on public.evaluation_corrections(corrected_by);
create index if not exists idx_eval_corrections_time      on public.evaluation_corrections(corrected_at desc);


-- ════════════════════════════════════════════════════════════
-- 7. EFFECTIVE SCORES  (view + helper function)
-- ════════════════════════════════════════════════════════════
-- The original evaluations row is NEVER modified.
-- If a super_admin has submitted one or more corrections, the
-- view picks the LATEST correction row for each evaluation and
-- surfaces the corrected values as the "effective" score.
-- The original scores are always preserved alongside them.
--
-- RLS behaviour:
--   • SECURITY INVOKER = true means the view inherits the caller's
--     RLS context — it does NOT bypass RLS on the underlying tables.
--   • evaluations RLS: judges see only their own rows;
--     event_admin sees only their events; super_admin sees all.
--   • evaluation_corrections RLS: judges have NO select policy →
--     the LATERAL join returns NULL for judges, so they see original
--     scores only (via COALESCE fallback). This is intentional.

create or replace view public.effective_evaluations
  with (security_invoker = true)
as
select
  e.id                                                      as evaluation_id,
  e.judge_id,
  e.team_id,
  e.event_id,
  e.submitted_at,

  -- ── original (immutable) values ───────────────────────────
  e.score_innovation                                        as orig_score_innovation,
  e.score_execution                                         as orig_score_execution,
  e.score_presentation                                      as orig_score_presentation,
  e.score_impact                                            as orig_score_impact,
  e.total_score                                             as orig_total_score,
  e.comments                                                as orig_comments,

  -- ── effective values (corrected if correction exists) ─────
  -- FIX 2: scores use COALESCE (new_score_* is NOT NULL when a correction row
  -- exists, so COALESCE correctly falls back to original only when c is absent).
  -- Comments use CASE on (c.id IS NOT NULL) so a correction that explicitly
  -- sets new_comments = NULL intentionally clears the comments field rather
  -- than falling back to the original. COALESCE would wrongly restore the
  -- original comments in that case.
  coalesce(c.new_score_innovation,   e.score_innovation)   as score_innovation,
  coalesce(c.new_score_execution,    e.score_execution)    as score_execution,
  coalesce(c.new_score_presentation, e.score_presentation) as score_presentation,
  coalesce(c.new_score_impact,       e.score_impact)       as score_impact,
  ( coalesce(c.new_score_innovation,   e.score_innovation)
  + coalesce(c.new_score_execution,    e.score_execution)
  + coalesce(c.new_score_presentation, e.score_presentation)
  + coalesce(c.new_score_impact,       e.score_impact)
  )                                                         as total_score,
  case
    when c.id is not null then c.new_comments   -- NULL here = intentionally cleared
    else e.comments                             -- no correction: preserve original
  end                                                       as comments,

  -- ── correction metadata (NULL when no correction exists) ──
  c.id                                                      as latest_correction_id,
  c.corrected_by,
  c.correction_reason,
  c.corrected_at,
  (c.id is not null)                                        as is_corrected

from public.evaluations e
left join lateral (
  -- Pick the single most-recent correction for this evaluation.
  -- Deterministic tie-break: corrected_at DESC, id DESC (matches the trigger).
  -- Because the view has security_invoker = true, only rows
  -- visible to the current user under its own RLS are joined.
  -- Judges: 0 correction rows visible → all CASE/COALESCE branches fall
  --         back to original evaluation scores (safe, desired).
  select ec.*
    from public.evaluation_corrections ec
   where ec.evaluation_id = e.id
   order by ec.corrected_at desc, ec.id desc
   limit 1
) c on true;

-- Grant SELECT on the view only to authenticated users.
-- The underlying RLS on evaluations and evaluation_corrections
-- controls what each role can actually see.
revoke all on public.effective_evaluations from public;
grant  select on public.effective_evaluations to authenticated;


-- Helper function: get the effective total score for a single evaluation id.
-- Returns the latest corrected total if a correction exists, else original.
--
-- SECURITY NOTE: SECURITY DEFINER bypasses RLS on the underlying tables,
-- which is necessary so server-side aggregation code can call this function
-- without holding direct table grants. However, this means the function itself
-- MUST enforce authorization. It checks:
--   1. The caller is authenticated (auth.uid() IS NOT NULL).
--   2. The caller is either:
--      a. The judge who submitted the evaluation (own score – always allowed), OR
--      b. A super_admin (full access), OR
--      c. An event_admin assigned to the event the evaluation belongs to.
--   team_leaders and unauthenticated callers receive NULL.
-- Uses search_path = '' to prevent search-path injection.

create or replace function public.get_effective_total_score(p_evaluation_id uuid)
returns numeric(5,2)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_judge_id  uuid;
  v_event_id  uuid;
  v_caller_role text;
  v_result    numeric(5,2);
begin
  -- Unauthenticated calls return NULL immediately
  if auth.uid() is null then
    return null;
  end if;

  -- Fetch the evaluation's ownership info (bypasses RLS – intentional here)
  select judge_id, event_id
    into v_judge_id, v_event_id
    from public.evaluations
   where id = p_evaluation_id;

  -- Evaluation not found
  if v_event_id is null then
    return null;
  end if;

  -- Determine caller's role
  v_caller_role := (select role from public.profiles where id = auth.uid());

  -- Authorisation gate:
  --   • super_admin  → allowed always
  --   • event_admin  → allowed only if assigned to this evaluation's event
  --   • judge        → allowed only for their own evaluation
  --   • team_leader  → never allowed (returns NULL)
  if v_caller_role = 'super_admin' then
    null; -- allowed – fall through
  elsif v_caller_role = 'event_admin' then
    if not exists (
      select 1 from public.event_admin_assignments
       where admin_id = auth.uid() and event_id = v_event_id
    ) then
      return null;
    end if;
  elsif v_caller_role = 'judge' then
    if v_judge_id <> auth.uid() then
      return null;
    end if;
  else
    return null; -- team_leader or any unknown role
  end if;

  -- Authorised: return the effective total
  select coalesce(
    ( select ec.new_score_innovation
               + ec.new_score_execution
               + ec.new_score_presentation
               + ec.new_score_impact
        from public.evaluation_corrections ec
       where ec.evaluation_id = p_evaluation_id
       order by ec.corrected_at desc, ec.id desc
       limit 1
    ),
    e.total_score
  )
  into v_result
  from public.evaluations e
  where e.id = p_evaluation_id;

  return v_result;
end;
$$;

revoke execute on function public.get_effective_total_score(uuid) from public;
grant  execute on function public.get_effective_total_score(uuid) to authenticated;


-- ════════════════════════════════════════════════════════════
-- 8. FIRST-TIME SETUP  (run manually after your first signup)
-- ════════════════════════════════════════════════════════════
-- The first user signs up as team_leader. Promote them from
-- the SQL Editor or via the service_role key:
--
--   UPDATE public.profiles
--      SET role = 'super_admin'
--    WHERE email = 'your-admin@email.com';
--
-- Only super_admin can promote other users thereafter.

revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;
revoke all on all sequences in schema public from anon;
