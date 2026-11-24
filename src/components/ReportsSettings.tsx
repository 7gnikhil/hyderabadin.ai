"use client";
import { useState } from "react";
import type { Report, ResearchRun, Settings } from "@/lib/types";

export default function ReportsSettings({ reports, runs, settings, onChanged }: { reports: Report[]; runs: ResearchRun[]; settings: Settings; onChanged: () => void }) {
  const [msg, setMsg] = useState("");

  async function save() {
    const handle = (document.getElementById("set-handle") as HTMLInputElement).value;
    const posts = parseInt((document.getElementById("set-posts") as HTMLInputElement).value || "1", 10);
    const keyword = (document.getElementById("set-keyword") as HTMLInputElement).value;
    const approval = (document.getElementById("set-approval") as HTMLInputElement).checked;
    await fetch("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ handle, postsPerDay: posts, commentKeyword: keyword, approvalFirst: approval }) });
    setMsg("Settings saved.");
    onChanged();
  }

  async function runResearch() {
    setMsg("Running research…");
    const res = await fetch("/api/research");
    const data = await res.json();
    setMsg(data.reportCreated ? "Research run done — a report was written for this IST slot." : "Research run done.");
    onChanged();
  }

  return (
    <div>
      <div className="card">
        <h2>Settings</h2>
        <label>Instagram handle</label>
        <input id="set-handle" defaultValue={settings.handle} />
        <p className="muted">Also known as: {settings.alias}</p>
        <label>Posts per day</label>
        <input id="set-posts" type="number" defaultValue={settings.postsPerDay} />
        <label>Comment keyword (followers comment this to get the prompt)</label>
        <input id="set-keyword" defaultValue={settings.commentKeyword} />
        <label><input id="set-approval" type="checkbox" defaultChecked={settings.approvalFirst} style={{ width: "auto" }} /> Approval-first (nothing posts without approval)</label>
        <div><button className="primary" onClick={save}>Save settings</button></div>
        {msg && <p>{msg}</p>}
      </div>

      <div className="card">
        <h2>Reports &amp; log</h2>
        <p className="muted">Research runs hourly. Reports are written at 9am, 2pm and 8pm IST.</p>
        <button onClick={runResearch}>Run research now</button>
        <h3>Reports</h3>
        {reports.map((r) => <div key={r.id}><strong>{r.title}</strong> — {r.body}</div>)}
        {reports.length === 0 && <p>No reports yet.</p>}
        <h3>Research log</h3>
        {runs.slice(0, 10).map((r) => <div key={r.id} className="muted">{r.at} — {r.trendsFound} trends — {r.note}</div>)}
      </div>
    </div>
  );
}
