/**
 * Local admin-token handling for the optional backend authentication
 * (auth.admin_token). Stored in plain localStorage — same trust scope as the
 * rest of this self-hosted single-user client.
 */

export const ADMIN_TOKEN_STORAGE_KEY = "adminToken";

export function getAdminToken(): string | null {
  try {
    const token = localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) ?? "";
    const trimmed = token.trim();
    return trimmed === "" ? null : trimmed;
  } catch {
    return null;
  }
}

export function setAdminToken(token: string) {
  localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
}

/** HTTP headers carrying the admin token (when configured) */
export function adminTokenHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { "X-Admin-Token": token } : {};
}
