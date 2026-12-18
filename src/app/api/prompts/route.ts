import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ prompts: db.prompts });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const db = await readDb();
  if (!body.id) return NextResponse.json({ error: "Provide id." }, { status: 400 });
  const item = db.prompts.find((p) => p.id === body.id);
  if (!item) return NextResponse.json({ error: "Prompt not found" }, { status: 404 });
  if (typeof body.prompt === "string") item.prompt = body.prompt;
  if (typeof body.title === "string") item.title = body.title;
  await writeDb(db);
  return NextResponse.json({ prompt: item });
}
