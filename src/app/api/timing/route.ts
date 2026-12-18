import { NextResponse } from "next/server";
import { readDb } from "@/lib/store";
import { computeBestTime } from "@/lib/timing";

export const dynamic = "force-dynamic";

// Best posting windows for the hyderabad.ai Instagram account.
// Until the Instagram connection feeds real own-post insights, this
// returns generic India fallback windows, labelled as such.
export async function GET() {
  const db = await readDb();
  const result = computeBestTime(db.postInsights ?? []);
  return NextResponse.json({ ok: true, ...result });
}
