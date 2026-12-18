import { NextRequest, NextResponse } from "next/server";
import { newId, readDb, writeDb } from "@/lib/store";
import type { Draft, DraftStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ drafts: db.drafts });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const db = await readDb();

  // Create a draft from a trend, with caption + comment-PROMPT text + hashtags.
  if (body.trendId) {
    const trend = db.trends.find((t) => t.id === body.trendId);
    if (!trend) return NextResponse.json({ error: "Trend not found" }, { status: 404 });
    const draft: Draft = {
      id: newId("draft"),
      trendId: trend.id,
      title: trend.title,
      caption: `Raw vs AI ✨ ${trend.title}. Comment ${db.settings.commentKeyword} and I will DM you the exact prompt. AI-generated — use your own photo.`,
      commentPrompt: `Hyper-realistic 8k cinematic edit inspired by: ${trend.title}. ${trend.summary} Keep the face the same, film-grade colour.`,
      hashtags: ["#AIPhotoEditing", "#HyderabadAI", "#ChatGPTPrompt"],
      status: "draft",
      createdAt: new Date().toISOString(),
    };
    db.drafts.unshift(draft);
    db.prompts.unshift({
      id: newId("prompt"),
      title: trend.title,
      category: trend.category,
      draftId: draft.id,
      prompt: draft.commentPrompt,
    });
    await writeDb(db);
    return NextResponse.json({ draft }, { status: 201 });
  }

  // Update a draft (edit / approve / schedule / publish).
  if (body.id) {
    const draft = db.drafts.find((d) => d.id === body.id);
    if (!draft) return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    if (typeof body.title === "string") draft.title = body.title;
    if (typeof body.caption === "string") draft.caption = body.caption;
    if (typeof body.commentPrompt === "string") draft.commentPrompt = body.commentPrompt;
    if (Array.isArray(body.hashtags)) draft.hashtags = body.hashtags;
    if (typeof body.status === "string") draft.status = body.status as DraftStatus;
    if (typeof body.scheduledAt === "string") draft.scheduledAt = body.scheduledAt;
    await writeDb(db);
    return NextResponse.json({ draft });
  }

  return NextResponse.json({ error: "Provide trendId to create, or id to update." }, { status: 400 });
}
