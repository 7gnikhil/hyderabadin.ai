import { NextRequest, NextResponse } from "next/server";
import { readDb } from "@/lib/store";
import { rateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "get:reports", 120, 60_000);
  if (limited) return limited;
  const db = await readDb();
  return NextResponse.json({
    reports: db.reports,
    researchRuns: db.researchRuns,
    settings: db.settings,
  });
}
