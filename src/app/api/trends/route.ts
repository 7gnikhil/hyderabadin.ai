import { NextResponse } from "next/server";
import { readDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await readDb();
  const trends = [...db.trends].sort((a, b) => b.score - a.score);
  return NextResponse.json({ trends });
}
