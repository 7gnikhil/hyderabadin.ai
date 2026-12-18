import { NextRequest, NextResponse } from "next/server";
import { readDb } from "@/lib/store";
import { rateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "get:trends", 120, 60_000);
  if (limited) return limited;
  const db = await readDb();
  const trends = [...db.trends].sort((a, b) => b.score - a.score);
  return NextResponse.json({ trends });
}
