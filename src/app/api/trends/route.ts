import { NextResponse } from "next/server";
import { readDb } from "@/lib/store";

export async function GET() {
  const db = await readDb();
  const trends = [...db.trends].sort((a, b) => b.score - a.score);
  return NextResponse.json({ trends });
}
