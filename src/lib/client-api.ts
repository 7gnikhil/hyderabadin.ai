// Client-side helper for mutating API calls.
//
// The admin token is typed once by the user into the "Admin access" box and
// kept only in this browser tab's sessionStorage — it is never written to
// data/db.json, never embedded in the page, and sent only as the
// x-admin-token header on POST requests. Close the tab and it is gone.
const KEY = "trendpix-admin-token";

export function getAdminToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return sessionStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

export function setAdminToken(token: string): void {
  try {
    if (token) sessionStorage.setItem(KEY, token);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage unavailable — the token just won't persist for the tab.
  }
}

export function hasAdminToken(): boolean {
  return getAdminToken().length > 0;
}

export async function apiPost(path: string, body: unknown): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getAdminToken();
  if (token) headers["x-admin-token"] = token;
  return fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
}
