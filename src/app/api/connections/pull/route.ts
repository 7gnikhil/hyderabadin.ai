import { NextRequest, NextResponse } from "next/server";
import { newId, readDb, writeDb } from "@/lib/store";
import { chatCompletions } from "@/lib/external";

// Pull ideas from the connected external LLM and turn them into a
// scored trend + a ready draft + a prompt. Nothing posts to Instagram.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const db = await readDb();
  const conn = db.connections.find((c) => c.id === body.id) || db.connections[0];
  if (!conn) return NextResponse.json({ error: "No external AI connection saved yet." }, { status: 400 });

  const topic = typeof body.topic === "string" && body.topic ? body.topic : "AI photo and video editing trends for Indian Instagram users";
  const text = await chatCompletions(conn, [
    {
      role: "system",
      content: "You suggest Instagram content ideas for Indian users learning AI photo/video editing. Reply with one idea only, in this exact format:\nTITLE: <short title>\nSCORE: <0-100>\nSUMMARY: <one sentence>\nPROMPT: <the full reusable prompt, identity-preserving, use the follower's own photo>",
    },
    { role: "user", content: `Suggest one fresh idea about: ${topic}` },
  ]);

  const pick = (label: string) => {
    const m = text.match(new RegExp(`${label}:\\s*(.+)`, "i"));
    return m ? m[1].trim() : "";
  };
  const title = pick("TITLE") || "External AI idea";
  const score = Math.max(1, Math.min(100, parseInt(pick("SCORE") || "70", 10) || 70));
  const summary = pick("SUMMARY") || text.slice(0, 200);
  const promptText = pick("PROMPT") || text;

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
