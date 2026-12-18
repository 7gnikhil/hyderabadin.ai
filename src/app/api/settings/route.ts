import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/store";
import {
  badRequest,
  optStringStrict,
  parseJsonBody,
  rateLimit,
  rejectUnknownFields,
  reqInt,
  requireAdmin,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "get:settings", 120, 60_000);
  if (limited) return limited;
  const db = await readDb();
  return NextResponse.json({ settings: db.settings });
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "post:settings", 30, 60_000);
  if (limited) return limited;
  const admin = requireAdmin(req);
  if (admin) return admin;

  const body = parseJsonBody(await req.json().catch(() => null));
  if (!body) return badRequest("Invalid JSON body.");
  const unknown = rejectUnknownFields(body, [
    "handle",
    "alias",
    "postsPerDay",
    "approvalFirst",
    "commentKeyword",
  ]);
  if (unknown) return badRequest(unknown);

  const db = await readDb();
  const handle = optStringStrict(body, "handle", 100);
  if (handle === null) return badRequest("handle must be at most 100 characters.");
  if (handle !== undefined) db.settings.handle = handle;
  const alias = optStringStrict(body, "alias", 100);
  if (alias === null) return badRequest("alias must be at most 100 characters.");
  if (alias !== undefined) db.settings.alias = alias;
  if (body.postsPerDay !== undefined) {
    const postsPerDay = reqInt(body, "postsPerDay", 1, 10);
    if (postsPerDay === null) return badRequest("postsPerDay must be a whole number from 1 to 10.");
    db.settings.postsPerDay = postsPerDay;
  }
  if (body.approvalFirst !== undefined) {
    if (typeof body.approvalFirst !== "boolean") {
      return badRequest("approvalFirst must be true or false.");
    }
    db.settings.approvalFirst = body.approvalFirst;
  }
  const commentKeyword = optStringStrict(body, "commentKeyword", 20);
  if (commentKeyword === null) return badRequest("commentKeyword must be at most 20 characters.");
  if (commentKeyword !== undefined) db.settings.commentKeyword = commentKeyword;
  await writeDb(db);
  return NextResponse.json({ settings: db.settings });
}
