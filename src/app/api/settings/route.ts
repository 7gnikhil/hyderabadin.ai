import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ settings: db.settings });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const db = await readDb();
  if (typeof body.handle === "string") db.settings.handle = body.handle;
  if (typeof body.alias === "string") db.settings.alias = body.alias;
  if (typeof body.postsPerDay === "number") db.settings.postsPerDay = body.postsPerDay;
  if (typeof body.approvalFirst === "boolean") db.settings.approvalFirst = body.approvalFirst;
  if (typeof body.commentKeyword === "string") db.settings.commentKeyword = body.commentKeyword;
  await writeDb(db);
  return NextResponse.json({ settings: db.settings });
}
