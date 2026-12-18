import { NextRequest, NextResponse } from "next/server";
import { newId, readDb, writeDb } from "@/lib/store";
import { toPublicConnection } from "@/lib/types";

export const dynamic = "force-dynamic";

// Keys are stored server-side only (data/db.json, gitignored).
// The client only ever receives the masked key (last 4 chars).
export async function GET() {
  const db = await readDb();
  return NextResponse.json({ connections: db.connections.map(toPublicConnection) });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const db = await readDb();

  if (body.action === "delete" && body.id) {
    db.connections = db.connections.filter((c) => c.id !== body.id);
    await writeDb(db);
    return NextResponse.json({ ok: true });
  }

  if (!body.provider || !body.apiKey || !body.endpoint) {
    return NextResponse.json({ error: "provider, endpoint and apiKey are required." }, { status: 400 });
  }
  const conn = {
    id: newId("conn"),
    provider: body.provider,
    label: body.label || body.provider,
    endpoint: String(body.endpoint).replace(/\/$/, ""),
    model: body.model || (body.provider === "github-models" ? "openai/gpt-4o-mini" : "auto"),
    apiKey: String(body.apiKey),
    createdAt: new Date().toISOString(),
  };
  // One connection per provider — replace the old one.
  db.connections = [...db.connections.filter((c) => c.provider !== conn.provider), conn];
  await writeDb(db);
  return NextResponse.json({ connection: toPublicConnection(conn) }, { status: 201 });
}
