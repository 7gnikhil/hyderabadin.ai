import { NextRequest, NextResponse } from "next/server";
import { readDb } from "@/lib/store";
import { computeBestTime } from "@/lib/timing";
import { rateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

// Best posting windows for the hyderabad.ai Instagram account.
// Until the Instagram connection feeds real own-post insights, this
// returns generic India fallback windows, labelled as such.
export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "get:timing", 120, 60_000);
  if (limited) return limited;
  const db = await readDb();
  const result = computeBestTime(db.postInsights ?? []);
  return NextResponse.json({ ok: true, ...result });
}
