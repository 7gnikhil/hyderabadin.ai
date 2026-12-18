import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/store";
import {
  badRequest,
  optStringStrict,
  parseJsonBody,
  rateLimit,
  rejectUnknownFields,
  reqString,
  requireAdmin,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "get:prompts", 120, 60_000);
  if (limited) return limited;
  const db = await readDb();
  return NextResponse.json({ prompts: db.prompts });
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "post:prompts", 30, 60_000);
  if (limited) return limited;
  const admin = requireAdmin(req);
  if (admin) return admin;

  const body = parseJsonBody(await req.json().catch(() => null));
  if (!body) return badRequest("Invalid JSON body.");
  const unknown = rejectUnknownFields(body, ["id", "prompt", "title"]);
  if (unknown) return badRequest(unknown);
  const id = reqString(body, "id", 100);
  if (!id) return badRequest("Provide a valid id.");

  const db = await readDb();
  const item = db.prompts.find((p) => p.id === id);
  if (!item) return NextResponse.json({ error: "Prompt not found" }, { status: 404 });
  const prompt = optStringStrict(body, "prompt", 10000);
  if (prompt === null) return badRequest("prompt must be at most 10000 characters.");
  if (prompt !== undefined) item.prompt = prompt;
  const title = optStringStrict(body, "title", 200);
  if (title === null) return badRequest("title must be at most 200 characters.");
  if (title !== undefined) item.title = title;
  await writeDb(db);
  return NextResponse.json({ prompt: item });
}
