import { NextRequest, NextResponse } from "next/server";
import { newId, readDb, writeDb } from "@/lib/store";
import type { Draft, DraftStatus } from "@/lib/types";
import {
  badRequest,
  optIsoDate,
  optString,
  optStringStrict,
  optStringArray,
  parseJsonBody,
  rateLimit,
  rejectUnknownFields,
  reqEnum,
  reqString,
  requireAdmin,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const DRAFT_STATUSES = ["draft", "approved", "scheduled", "published"] as const;

export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "get:drafts", 120, 60_000);
  if (limited) return limited;
  const db = await readDb();
  return NextResponse.json({ drafts: db.drafts });
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "post:drafts", 30, 60_000);
  if (limited) return limited;
  const admin = requireAdmin(req);
  if (admin) return admin;

  const body = parseJsonBody(await req.json().catch(() => null));
  if (!body) return badRequest("Invalid JSON body.");
  const unknown = rejectUnknownFields(body, [
    "trendId",
    "id",
    "title",
    "caption",
    "commentPrompt",
    "hashtags",
    "status",
    "scheduledAt",
  ]);
  if (unknown) return badRequest(unknown);

  const db = await readDb();

  // Create a draft from a trend, with caption + comment-PROMPT text + hashtags.
  const trendId = optString(body, "trendId", 100);
  if (trendId) {
    const trend = db.trends.find((t) => t.id === trendId);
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
  const id = optString(body, "id", 100);
  if (id) {
    const draft = db.drafts.find((d) => d.id === id);
    if (!draft) return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    const title = optStringStrict(body, "title", 200);
    if (title === null) return badRequest("title must be at most 200 characters.");
    if (title !== undefined) draft.title = title;
    const caption = optStringStrict(body, "caption", 5000);
    if (caption === null) return badRequest("caption must be at most 5000 characters.");
    if (caption !== undefined) draft.caption = caption;
    const commentPrompt = optStringStrict(body, "commentPrompt", 5000);
    if (commentPrompt === null) return badRequest("commentPrompt must be at most 5000 characters.");
    if (commentPrompt !== undefined) draft.commentPrompt = commentPrompt;
    const hashtags = optStringArray(body, "hashtags", 10, 50);
    if (hashtags === null) return badRequest("hashtags must be at most 10 tags of at most 50 characters.");
    if (hashtags !== undefined) draft.hashtags = hashtags;
    // Status was previously cast from any string — now it must be a real status.
    if (body.status !== undefined) {
      const status = reqEnum(body, "status", DRAFT_STATUSES);
      if (!status) return badRequest("status must be draft, approved, scheduled or published.");
      draft.status = status as DraftStatus;
    }
    const scheduledAt = optIsoDate(body, "scheduledAt");
    if (scheduledAt === undefined && body.scheduledAt !== undefined) {
      return badRequest("scheduledAt must be a valid date.");
    }
    if (scheduledAt !== undefined) draft.scheduledAt = scheduledAt;
    await writeDb(db);
    return NextResponse.json({ draft });
  }

  return NextResponse.json({ error: "Provide trendId to create, or id to update." }, { status: 400 });
}
