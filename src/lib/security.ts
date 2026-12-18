// Shared security helpers for TrendPix API routes.
//
// Design notes (read before changing):
// - There are no user accounts and no passwords in this app. Admin access is
//   one shared secret: the ADMIN_TOKEN env var, sent as the `x-admin-token`
//   header. The public dashboard never embeds it; the user types it once
//   into the dashboard's "Admin access" box and it lives only in that
//   browser tab's sessionStorage.
// - Public GET routes stay public (the dashboard is public-read by design).
//   Only mutating POST routes require the admin token.
// - GET /api/research stays unauthenticated on purpose: the hourly ping cron
//   hits it with a plain GET and no header. It is rate-limited instead.
// - If ADMIN_TOKEN is not set, every POST route fails closed with 503 —
//   nothing can be written until the user sets it in Render. See the
//   security audit report for the exact steps.
// - Rate limiting is in-memory and per-process. Render free runs one
//   instance, so that is enough here; it resets on restart and is not a
//   substitute for a WAF on a bigger deployment.

import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

// ---------------------------------------------------------------------------
// Client IP (Render sits behind Cloudflare; x-forwarded-for carries the
// real client IP first). Used only for rate-limit keys, never logged.
// ---------------------------------------------------------------------------
export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

// ---------------------------------------------------------------------------
// In-memory per-IP rate limiting. Returns a 429 Response when the caller
// is over the limit, or null when the request may proceed.
// ---------------------------------------------------------------------------
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(
  req: NextRequest,
  scope: string,
  limit: number,
  windowMs: number,
): NextResponse | null {
  const key = `${scope}:${clientIp(req)}`;
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    return NextResponse.json(
      { error: "Too many requests. Slow down and try again shortly." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Admin authentication for mutating routes. Fail closed: no token
// configured on the server means no writes at all (503), and a wrong or
// missing header means 401. Comparison is constant-time on hashes.
// ---------------------------------------------------------------------------
function tokensMatch(provided: string, expected: string): boolean {
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function requireAdmin(req: NextRequest): NextResponse | null {
  const token = process.env.ADMIN_TOKEN;
  if (!token) {
    return NextResponse.json(
      {
        error:
          "Admin access is not configured on this server. Set ADMIN_TOKEN in the Render dashboard, then enter the same token in the dashboard's Admin access box.",
      },
      { status: 503 },
    );
  }
  const provided = req.headers.get("x-admin-token") ?? "";
  if (!provided || !tokensMatch(provided, token)) {
    return NextResponse.json({ error: "Admin token required." }, { status: 401 });
  }
  return null;
}

// ---------------------------------------------------------------------------
// Input validation. POST bodies must be plain JSON objects with only the
// fields the route expects, and every string has a length cap so one bad
// request cannot bloat data/db.json.
// ---------------------------------------------------------------------------
export type JsonBody = Record<string, unknown>;

export function parseJsonBody(raw: unknown): JsonBody | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  return raw as JsonBody;
}

export function rejectUnknownFields(body: JsonBody, allowed: string[]): string | null {
  const extra = Object.keys(body).filter((k) => !allowed.includes(k));
  return extra.length > 0 ? `Unexpected field(s): ${extra.join(", ")}` : null;
}

export function reqString(body: JsonBody, field: string, maxLen: number): string | null {
  const v = body[field];
  if (typeof v !== "string" || v.length === 0 || v.length > maxLen) return null;
  return v;
}

export function optString(body: JsonBody, field: string, maxLen: number): string | undefined {
  const v = body[field];
  if (v === undefined) return undefined;
  if (typeof v !== "string" || v.length > maxLen) return undefined;
  return v;
}

// Like optString, but distinguishes "absent" (undefined) from "present but
// invalid" (null) so routes can reject over-long values instead of silently
// dropping them.
export function optStringStrict(
  body: JsonBody,
  field: string,
  maxLen: number,
): string | null | undefined {
  const v = body[field];
  if (v === undefined) return undefined;
  if (typeof v !== "string" || v.length > maxLen) return null;
  return v;
}

export function reqInt(body: JsonBody, field: string, min: number, max: number): number | null {
  const v = body[field];
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) return null;
  return v;
}

export function optStringArray(
  body: JsonBody,
  field: string,
  maxItems: number,
  maxLen: number,
): string[] | null | undefined {
  const v = body[field];
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length > maxItems) return null;
  if (!v.every((s) => typeof s === "string" && s.length > 0 && s.length <= maxLen)) return null;
  return v as string[];
}

export function reqEnum<T extends string>(
  body: JsonBody,
  field: string,
  values: readonly T[],
): T | null {
  const v = body[field];
  if (typeof v !== "string") return null;
  return (values as readonly string[]).includes(v) ? (v as T) : null;
}

export function optIsoDate(body: JsonBody, field: string): string | undefined {
  const v = body[field];
  if (v === undefined) return undefined;
  if (typeof v !== "string" || v.length > 100 || Number.isNaN(Date.parse(v))) return undefined;
  return v;
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 });
}

// ---------------------------------------------------------------------------
// Never let a stored secret leak through an error message or an upstream
// response body: strip every known secret value before returning text.
// ---------------------------------------------------------------------------
export function redactSecrets(text: string, secrets: (string | undefined)[]): string {
  let out = text;
  for (const s of secrets) {
    if (s && s.length >= 8) out = out.split(s).join("[redacted]");
  }
  return out;
}
