"use client";
import { useState } from "react";
import type { PromptItem } from "@/lib/types";

export default function PromptStudio({ prompts, onChanged }: { prompts: PromptItem[]; onChanged: () => void }) {
  const [copied, setCopied] = useState("");
  const [editing, setEditing] = useState<PromptItem | null>(null);

  async function copy(text: string, id: string) {
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard may be unavailable */ }
    setCopied(id);
    setTimeout(() => setCopied(""), 1500);
  }

  async function save(id: string) {
    const el = document.getElementById(`prompt-${id}`) as HTMLTextAreaElement;
    await fetch("/api/prompts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, prompt: el.value }) });
    setEditing(null);
    onChanged();
  }

  return (
    <div>
      <p className="muted">Every prompt, including the Ramayana trio — Ranbir Kapoor as Rama, Sai Pallavi as Sita, Yash as Ravana. Copy it, edit it, reuse it with your own photo.</p>
      {prompts.map((p) => (
        <div key={p.id} className="card">
          <h3>{p.title}</h3>
          <p className="muted">{p.category}</p>
          {editing?.id === p.id ? (
            <div>
              <textarea id={`prompt-${p.id}`} rows={4} defaultValue={p.prompt} />
              <button className="primary" onClick={() => save(p.id)}>Save prompt</button>
            </div>
          ) : (
            <p>{p.prompt}</p>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => copy(p.prompt, p.id)}>{copied === p.id ? "Copied!" : "Copy prompt"}</button>
            <button onClick={() => setEditing(p)}>Edit</button>
          </div>
        </div>
      ))}
    </div>
  );
}
