import { NextRequest, NextResponse } from "next/server";
import { newId, readDb, writeDb } from "@/lib/store";
import { toPublicConnection } from "@/lib/types";
import { assertSafeEndpoint } from "@/lib/endpoint-guard";
import {
  badRequest,
  optString,
  parseJsonBody,
  rateLimit,
  rejectUnknownFields,
  reqEnum,
  reqString,
  requireAdmin,
} from "@/lib/security";

export const dynamic = "force-dynamic";

// Keys are stored server-side only (data/db.json, gitignored).
// The client only ever receives the masked key (last 4 chars).
export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "get:connections", 120, 60_000);
  if (limited) return limited;
  const db = await readDb();
  return NextResponse.json({ connections: db.connections.map(toPublicConnection) });
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "post:connections", 30, 60_000);
  if (limited) return limited;
  const admin = requireAdmin(req);
  if (admin) return admin;

  const body = parseJsonBody(await req.json().catch(() => null));
  if (!body) return badRequest("Invalid JSON body.");
  const unknown = rejectUnknownFields(body, [
    "action",
    "id",
    "provider",
    "label",
    "endpoint",
    "model",
    "apiKey",
  ]);
  if (unknown) return badRequest(unknown);

  const db = await readDb();

  if (body.action === "delete") {
    const id = reqString(body, "id", 100);
    if (!id) return badRequest("Provide a valid id to delete.");
    db.connections = db.connections.filter((c) => c.id !== id);
    await writeDb(db);
    return NextResponse.json({ ok: true });
  }
  if (body.action !== undefined) return badRequest("Unknown action.");

  const provider = reqEnum(body, "provider", ["freellmapi", "github-models"] as const);
  const apiKey = reqString(body, "apiKey", 1000);
  const endpoint = reqString(body, "endpoint", 500);
  if (!provider || !apiKey || !endpoint) {
    return badRequest("provider (freellmapi or github-models), endpoint and apiKey are required.");
  }
  // SSRF guard at save time: only models.github.ai and the configured
  // FreeLLMAPI host may ever be fetched. Re-checked on every use, too.
  try {
    await assertSafeEndpoint(endpoint);
  } catch (e) {
    return badRequest(e instanceof Error ? e.message : "Endpoint not allowed.");
  }
  const label = optString(body, "label", 100) || provider;
  const model =
    optString(body, "model", 200) ||
    (provider === "github-models" ? "openai/gpt-4o-mini" : "auto");
  const conn = {
    id: newId("conn"),
    provider,
    label,
    endpoint: endpoint.replace(/\/$/, ""),
    model,
    apiKey,
    createdAt: new Date().toISOString(),
  };
  // One connection per provider — replace the old one.
  db.connections = [...db.connections.filter((c) => c.provider !== conn.provider), conn];
  await writeDb(db);
  return NextResponse.json({ connection: toPublicConnection(conn) }, { status: 201 });
}
