"use client";
import { useState } from "react";
import type { Draft, DraftStatus } from "@/lib/types";

export default function DraftsPanel({ drafts, onChanged }: { drafts: Draft[]; onChanged: () => void }) {
  const [editing, setEditing] = useState<Draft | null>(null);

  async function update(id: string, patch: Partial<Draft>) {
    await fetch("/api/drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...patch }) });
    setEditing(null);
    onChanged();
  }

  const counts = {
    draft: drafts.filter((d) => d.status === "draft").length,
    approved: drafts.filter((d) => d.status === "approved").length,
    scheduled: drafts.filter((d) => d.status === "scheduled").length,
  };

  return (
    <div>
      <p>Drafts: {drafts.length} · Ready: {counts.draft} · Approved: {counts.approved} · Scheduled: {counts.scheduled}</p>
      <p className="muted">Approval-first: nothing posts to Instagram automatically. Approve a draft first, then schedule it.</p>
      {drafts.map((d) => (
        <div key={d.id} className="card">
          <h3>{d.title} — {d.status}</h3>
          <p>{d.caption}</p>
          <p className="muted">Comment keyword reply: {d.commentPrompt}</p>
          <p className="muted">{d.hashtags.join(" ")}</p>
          {d.scheduledAt && <p className="muted">Scheduled: {d.scheduledAt}</p>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={() => setEditing(d)}>Edit</button>
            <button onClick={() => update(d.id, { status: "approved" as DraftStatus })}>Approve</button>
            <button onClick={() => update(d.id, { status: "scheduled" as DraftStatus, scheduledAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString() })}>Schedule +24h</button>
          </div>
          {editing?.id === d.id && (
            <div style={{ marginTop: 12 }}>
              <label>Caption</label>
              <textarea rows={3} defaultValue={editing.caption} id={`cap-${d.id}`} />
              <label>Comment-PROMPT reply</label>
              <textarea rows={3} defaultValue={editing.commentPrompt} id={`cp-${d.id}`} />
              <button className="primary" onClick={() => {
                const cap = (document.getElementById(`cap-${d.id}`) as HTMLTextAreaElement).value;
                const cp = (document.getElementById(`cp-${d.id}`) as HTMLTextAreaElement).value;
                update(d.id, { caption: cap, commentPrompt: cp });
              }}>Save</button>
            </div>
          )}
        </div>
      ))}
      {drafts.length === 0 && <p>No drafts yet — make one from the trend board.</p>}
    </div>
  );
}
