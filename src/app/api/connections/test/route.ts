import { NextRequest, NextResponse } from "next/server";
import { readDb } from "@/lib/store";
import { testConnection } from "@/lib/external";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const db = await readDb();
  const conn = db.connections.find((c) => c.id === body.id);
  if (!conn) return NextResponse.json({ error: "Connection not found" }, { status: 404 });
  try {
    const result = await testConnection(conn);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ ok: false, detail: String(e) }, { status: 200 });
  }
}
