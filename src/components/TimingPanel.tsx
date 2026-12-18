"use client";
import { useEffect, useState } from "react";
import type { ResearchRun, TimingWindow } from "@/lib/types";

type TimingData = {
  bestWindows: TimingWindow[];
  postAt: string;
  dataSource: string;
  note: string;
  insightsCount: number;
};

export default function TimingPanel() {
  const [timing, setTiming] = useState<TimingData | null>(null);
  const [latestRun, setLatestRun] = useState<ResearchRun | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/timing").then((x) => x.json()),
      fetch("/api/reports").then((x) => x.json()),
    ])
      .then(([t, r]) => {
        if (t?.ok) setTiming(t);
        if (r?.researchRuns?.length) setLatestRun(r.researchRuns[0]);
      })
      .catch(() => setErr("Could not load timing data."));
  }, []);

  return (
    <div className="card">
      <h2>Trend sources &amp; best time to post</h2>
      {err && <p>{err}</p>}
      {timing && (
        <>
          <p>
            <strong>Post today at {timing.postAt}</strong> — best windows:
          </p>
          <ul>
            {timing.bestWindows.map((w) => (
              <li key={w.label}>
                #{w.rank} {w.label} — post at {w.postAtIST}
              </li>
            ))}
          </ul>
          <p className="muted">
            {timing.dataSource === "generic-india-fallback"
              ? "Generic India fallback — no own-post Instagram data yet. Reliable best-time learning needs 4–6 weeks of our own posts after the Instagram connection is done."
              : timing.note}
          </p>
        </>
      )}
      {latestRun && (
        <>
          <p>
            <strong>Latest research run</strong> {new Date(latestRun.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
            {typeof latestRun.newTrends === "number" ? ` — ${latestRun.newTrends} new trend${latestRun.newTrends === 1 ? "" : "s"}` : ""}
          </p>
          {latestRun.sources && latestRun.sources.length > 0 ? (
            <ul>
              {latestRun.sources.map((s) => (
                <li key={s.source}>
                  {s.source}: {s.status === "ok" ? `✅ ${s.items} items` : s.status === "not-configured" ? "⚪ not configured" : `❌ failed${s.error ? ` — ${s.error}` : ""}`}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No source status recorded for this run yet.</p>
          )}
        </>
      )}
    </div>
  );
}
