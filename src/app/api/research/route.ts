import { NextRequest, NextResponse } from "next/server";
import { newId, readDb, writeDb } from "@/lib/store";
import { fetchAllSources } from "@/lib/trend-sources";
import { candidateToTrend, dedupeKey, scoreCandidate } from "@/lib/gap-scorer";
import type { SourceStatus } from "@/lib/types";
import { rateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

// Hourly research trigger. Called every hour by the Render background
// worker (scripts/research-worker.mjs, see render.yaml), or by any
// system cron hitting this URL.
// Reports are written at the 9am, 2pm and 8pm IST runs.
// IST = UTC + 5:30, so those slots are 03:30, 08:30 and 14:30 UTC.
//
// Since 18 Dec 2026 this run actually fetches trends: YouTube official
// (needs YOUTUBE_API_KEY), Google Trends India, Reddit public JSON and a
// best-effort YouTube innertube fallback. Each source is isolated — one
// dead source never stops the run, and if ALL sources fail the run still
// returns ok:true with zero new trends, so the hourly ping never 500s.
export async function GET(req: NextRequest) {
  // No auth on purpose: the hourly ping cron hits this with a plain GET
  // and no header. Rate-limited instead — each call fetches 4 external
  // sources and writes the database, so 10/min per IP is plenty (the
  // ping runs once an hour).
  const limited = rateLimit(req, "get:research", 10, 60_000);
  if (limited) return limited;
  const db = await readDb();
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const hour = ist.getUTCHours();

  let sources: SourceStatus[] = [];
  let newTrends = 0;
  let note = `Hourly research run. IST hour ${hour}.`;

  try {
    const results = await fetchAllSources();
    sources = results.map((r) => ({
      source: r.source,
      ok: r.ok,
      status: r.status,
      items: r.items.length,
      error: r.error,
    }));

    const okSources = results.filter((r) => r.ok);
    if (okSources.length === 0) {
      note += " All trend sources failed or are not configured — no new trends this run; existing trends kept.";
    } else {
      // Score every candidate, dedupe by normalised title, keep only
      // genuinely new titles, add at most 5 per run.
      const existing = new Set(db.trends.map((t) => dedupeKey(t.title)));
      const seen = new Set<string>();
      const scored: { candidate: (typeof results)[number]["items"][number]; source: string; gap: ReturnType<typeof scoreCandidate> }[] = [];
      for (const r of okSources) {
        r.items.forEach((item, idx) => {
          const gap = scoreCandidate(item, idx, r.items.length);
          scored.push({ candidate: item, source: r.source, gap });
        });
      }
      scored.sort((a, b) => b.gap.gap.combined - a.gap.gap.combined);
      const labels: Record<string, string> = {
        "youtube-official": "YouTube trending India (official API)",
        "google-trends": "Google Trends India",
        reddit: "Reddit India communities",
        "youtube-unofficial": "YouTube India search (unofficial, proxy for trending)",
      };
      for (const s of scored) {
        if (newTrends >= 5) break;
        const key = dedupeKey(s.candidate.title);
        if (existing.has(key) || seen.has(key)) continue;
        seen.add(key);
        const trend = candidateToTrend(
          s.candidate,
          s.source,
          labels[s.source] ?? s.source,
          s.gap.gap,
          s.gap.category,
          newId("trend"),
          now.toISOString(),
        );
        db.trends.unshift(trend);
        newTrends++;
      }
      // Keep the board tidy: newest first, cap at 30 trends.
      db.trends = db.trends.slice(0, 30);
      const okNames = okSources.map((r) => `${r.source} (${r.items.length})`).join(", ");
      note += ` Sources OK: ${okNames}. ${newTrends} new trend${newTrends === 1 ? "" : "s"} added.`;
    }
  } catch (err) {
    // Never 500 the hourly ping.
    note += ` Research fetch error (kept existing trends): ${err instanceof Error ? err.message : String(err)}`.slice(0, 300);
  }

  const run = {
    id: newId("run"),
    at: now.toISOString(),
    trendsFound: db.trends.length,
    note,
    sources,
    newTrends,
  };
  db.researchRuns.unshift(run);
  db.researchRuns = db.researchRuns.slice(0, 100);

  let reportCreated = false;
  if ([9, 14, 20].includes(hour)) {
    const slot = hour === 9 ? "9am IST" : hour === 14 ? "2pm IST" : "8pm IST";
    const top = [...db.trends].sort((a, b) => b.score - a.score)[0];
    db.reports.unshift({
      id: newId("report"),
      title: `Trend report — ${slot}`,
      slot,
      body: top
        ? `Top trend: ${top.title} (${top.score}). ${top.summary} Drafts ready: ${db.drafts.length}. New trends this run: ${newTrends}.`
        : "No trends yet.",
      createdAt: now.toISOString(),
    });
    reportCreated = true;
  }
  await writeDb(db);
  return NextResponse.json({ ok: true, run, reportCreated, istHour: hour });
}
