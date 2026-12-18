import { NextRequest, NextResponse } from "next/server";
import { readDb } from "@/lib/store";
import { testConnection } from "@/lib/external";
import {
  badRequest,
  parseJsonBody,
  rateLimit,
  rejectUnknownFields,
  reqString,
  requireAdmin,
} from "@/lib/security";

export async function POST(req: NextRequest) {
  // Test calls an external LLM, so it is throttled harder than other writes.
  const limited = rateLimit(req, "post:connections-test", 10, 60_000);
  if (limited) return limited;
  const admin = requireAdmin(req);
  if (admin) return admin;

  const body = parseJsonBody(await req.json().catch(() => null));
  if (!body) return badRequest("Invalid JSON body.");
  const unknown = rejectUnknownFields(body, ["id"]);
  if (unknown) return badRequest(unknown);
  const id = reqString(body, "id", 100);
  if (!id) return badRequest("Provide a valid connection id.");

  const db = await readDb();
  const conn = db.connections.find((c) => c.id === id);
  if (!conn) return NextResponse.json({ error: "Connection not found" }, { status: 404 });
  try {
    const result = await testConnection(conn);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ ok: false, detail: String(e).slice(0, 300) }, { status: 200 });
  }
}
