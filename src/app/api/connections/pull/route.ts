import { NextRequest, NextResponse } from "next/server";
import { newId, readDb, writeDb } from "@/lib/store";
import { chatCompletions } from "@/lib/external";
import {
  badRequest,
  optString,
  parseJsonBody,
  rateLimit,
  rejectUnknownFields,
  requireAdmin,
} from "@/lib/security";

// Pull ideas from the connected external LLM and turn them into a
// scored trend + a ready draft + a prompt. Nothing posts to Instagram.
export async function POST(req: NextRequest) {
  // Pull calls a paid external LLM, so it is throttled harder than other writes.
  const limited = rateLimit(req, "post:connections-pull", 10, 60_000);
  if (limited) return limited;
  const admin = requireAdmin(req);
  if (admin) return admin;

  const body = parseJsonBody(await req.json().catch(() => null));
  if (!body) return badRequest("Invalid JSON body.");
  const unknown = rejectUnknownFields(body, ["id", "topic"]);
  if (unknown) return badRequest(unknown);
  const id = optString(body, "id", 100);
  const topic =
    optString(body, "topic", 500) ||
    "AI photo and video editing trends for Indian Instagram users";

  const db = await readDb();
  const conn = (id ? db.connections.find((c) => c.id === id) : undefined) || db.connections[0];
  if (!conn) return NextResponse.json({ error: "No external AI connection saved yet." }, { status: 400 });

  let text: string;
  try {
    text = await chatCompletions(conn, [
      {
        role: "system",
        content: "You suggest Instagram content ideas for Indian users learning AI photo/video editing. Reply with one idea only, in this exact format:\nTITLE: <short title>\nSCORE: <0-100>\nSUMMARY: <one sentence>\nPROMPT: <the full reusable prompt, identity-preserving, use the follower's own photo>",
      },
      { role: "user", content: `Suggest one fresh idea about: ${topic}` },
    ]);
  } catch (e) {
    return NextResponse.json(
      { error: `External AI request failed: ${String(e).slice(0, 300)}` },
      { status: 502 },
    );
  }

  const pick = (label: string) => {
    const m = text.match(new RegExp(`${label}:\\s*(.+)`, "i"));
    return m ? m[1].trim() : "";
  };
  const title = (pick("TITLE") || "External AI idea").slice(0, 200);
  const score = Math.max(1, Math.min(100, parseInt(pick("SCORE") || "70", 10) || 70));
  const summary = (pick("SUMMARY") || text.slice(0, 200)).slice(0, 500);
  // Cap LLM output before storing: the model can return arbitrarily long text.
  const promptText = (pick("PROMPT") || text).slice(0, 5000);

  const trend = {
    id: newId("trend"),
    title,
    score,
    scores: { popularity: score, growth: score, tutorialDemand: 80, indiaRelevance: 85, ease: 70, saturation: 50 },
    platform: "Instagram" as const,
    category: "External AI",
    summary,
    sourceUrl: "https://github.com/tashfeenahmed/freellmapi",
    sourceLabel: `Pulled from ${conn.provider}`,
    createdAt: new Date().toISOString(),
  };
  const draft = {
    id: newId("draft"),
    trendId: trend.id,
    title,
    caption: `Raw vs AI ✨ ${title}. Comment ${db.settings.commentKeyword} and I will DM you the exact prompt. AI-generated — use your own photo.`,
    commentPrompt: promptText,
    hashtags: ["#AIPhotoEditing", "#HyderabadAI"],
    status: "draft" as const,
    createdAt: new Date().toISOString(),
  };
  db.trends.unshift(trend);
  db.drafts.unshift(draft);
  db.prompts.unshift({ id: newId("prompt"), title, category: "External AI", draftId: draft.id, prompt: promptText });
  await writeDb(db);
  return NextResponse.json({ trend, draft });
}
