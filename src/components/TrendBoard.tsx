"use client";
import { useState } from "react";
import TimingPanel from "@/components/TimingPanel";
import type { Trend } from "@/lib/types";

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ fontSize: 13 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span>{label}</span><span>{value}</span>
      </div>
      <div className="bar"><div style={{ width: `${value}%` }} /></div>
    </div>
  );
}

export default function TrendBoard({ trends, onMadeDraft }: { trends: Trend[]; onMadeDraft: () => void }) {
  const [platform, setPlatform] = useState("All");
  const [msg, setMsg] = useState("");
  const filtered = platform === "All" ? trends : trends.filter((t) => t.platform === platform || t.platform === "All");
  const top = trends[0];

  async function makeDraft(trendId: string) {
    setMsg("Creating draft…");
    const res = await fetch("/api/drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trendId }) });
    setMsg(res.ok ? "Draft created — see the Drafts tab." : "Could not create draft.");
    if (res.ok) onMadeDraft();
  }

  return (
    <div>
      <TimingPanel />
      {top && (
        <div className="card">
          <h2>#{1} today — {top.title} ({top.score})</h2>
          <p>{top.summary}</p>
          <ScoreBar label="Popularity" value={top.scores.popularity} />
          <ScoreBar label="Growth" value={top.scores.growth} />
          <ScoreBar label="Tutorial demand" value={top.scores.tutorialDemand} />
          <ScoreBar label="India relevance" value={top.scores.indiaRelevance} />
          <ScoreBar label="Ease" value={top.scores.ease} />
          <ScoreBar label="Saturation" value={top.scores.saturation} />
          <p><a href={top.sourceUrl} target="_blank" rel="noreferrer">{top.sourceLabel}</a></p>
        </div>
      )}
      <div>
        <label>Platform filter</label>
        <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
          {["All", "Instagram", "YouTube", "TikTok"].map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>
      {msg && <p>{msg}</p>}
      <div className="grid">
        {filtered.map((t, i) => (
          <div key={t.id} className="card">
            <h3>#{i + 1} {t.title} — {t.score}</h3>
            <p className="muted">{t.platform} · {t.category}</p>
            <p>{t.summary}</p>
            <p><a href={t.sourceUrl} target="_blank" rel="noreferrer">{t.sourceLabel}</a></p>
            <button className="primary" onClick={() => makeDraft(t.id)}>Make draft from this trend</button>
          </div>
        ))}
      </div>
      {filtered.length === 0 && <p>No trends for this platform yet.</p>}
    </div>
  );
}
