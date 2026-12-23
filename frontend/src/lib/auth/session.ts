import type { AuthSession, UserRole } from "@/lib/types";

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Amministratore",
  educatore: "Educatore",
  viewer: "Viewer",
};

/** Chi può compilare valutazioni e gestire le proprie bozze. */
export function canCompile(role: UserRole): boolean {
  return role === "admin" || role === "educatore";
}

const AUTH_KEYS = [
  "jwt_token",
  "auth_role",
  "auth_username",
  "ai_enabled",
  "must_change_password",
] as const;

export function purgeLegacyLocalStorageTokens(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of AUTH_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of AUTH_KEYS) {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function saveAuthSession(session: AuthSession): void {
  if (typeof window === "undefined") return;
  purgeLegacyLocalStorageTokens();
  window.sessionStorage.setItem("jwt_token", session.token);
  window.sessionStorage.setItem("auth_role", session.role);
  window.sessionStorage.setItem("auth_username", session.username);
  window.sessionStorage.setItem("ai_enabled", String(session.ai_enabled));
  window.sessionStorage.setItem(
    "must_change_password",
    String(session.must_change_password)
  );
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  purgeLegacyLocalStorageTokens();
  try {
    const token = window.sessionStorage.getItem("jwt_token");
    if (!token) return null;
    const roleRaw = window.sessionStorage.getItem("auth_role") ?? "viewer";
    const role: UserRole =
      roleRaw === "admin" || roleRaw === "educatore" ? roleRaw : "viewer";
    const username = window.sessionStorage.getItem("auth_username") ?? "";
    const ai_enabled = window.sessionStorage.getItem("ai_enabled") === "true";
    const must_change_password =
      window.sessionStorage.getItem("must_change_password") === "true";
    return { token, role, username, ai_enabled, must_change_password };
  } catch {
    return null;
  }
}

export function getAuthToken(): string | null {
  return getAuthSession()?.token ?? null;
}

export function isAdminRole(): boolean {
  return getAuthSession()?.role === "admin";
}

export function isViewerRole(): boolean {
  return getAuthSession()?.role === "viewer";
}
