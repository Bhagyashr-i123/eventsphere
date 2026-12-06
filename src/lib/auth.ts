export type UserRole = "super_admin" | "judge";

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  judge: "Judge",
};

export const ROLE_ROUTES: Record<UserRole, string> = {
  super_admin: "/admin",
  judge: "/judge",
};

export function isUserRole(role: string | null | undefined): role is UserRole {
  return role === "super_admin" || role === "judge";
}

export function getHomeRouteForRole(
  role: string | null | undefined
): string | null {
  if (isUserRole(role)) {
    return ROLE_ROUTES[role];
  }
  return null;
}
