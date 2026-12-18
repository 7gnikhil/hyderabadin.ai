import { NextResponse } from "next/server";
import { newId, readDb, writeDb } from "@/lib/store";

export const dynamic = "force-dynamic";

// Hourly research trigger. Called every hour by the Render background
// worker (scripts/research-worker.mjs, see render.yaml), or by any
// system cron hitting this URL.
// Reports are written at the 9am, 2pm and 8pm IST runs.
// IST = UTC + 5:30, so those slots are 03:30, 08:30 and 14:30 UTC.
export async function GET() {
  const db = await readDb();
  const now = new Date();
  const istHour = (now.getUTCHours() + 5 + (now.getUTCMinutes() >= 30 ? 1 : 0)) % 24;
  // Simpler IST hour: floor of UTC+5:30
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const hour = ist.getUTCHours();

  const run = {
    id: newId("run"),
    at: now.toISOString(),
    trendsFound: db.trends.length,
    note: `Hourly research run. IST hour ${hour}.`,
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
        ? `Top trend: ${top.title} (${top.score}). ${top.summary} Drafts ready: ${db.drafts.length}.`
        : "No trends yet.",
      createdAt: now.toISOString(),
    });
    reportCreated = true;
  }
  await writeDb(db);
  return NextResponse.json({ ok: true, run, reportCreated, istHour });
}
