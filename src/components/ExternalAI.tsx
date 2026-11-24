"use client";
import { useState } from "react";
import type { ConnectionPublic } from "@/lib/types";

export default function ExternalAI({ connections, onChanged }: { connections: ConnectionPublic[]; onChanged: () => void }) {
  const [msg, setMsg] = useState("");
  const [topic, setTopic] = useState("");

  async function save(provider: "freellmapi" | "github-models") {
    const keyEl = document.getElementById(`key-${provider}`) as HTMLInputElement;
    const endpointEl = document.getElementById(`endpoint-${provider}`) as HTMLInputElement;
    const modelEl = document.getElementById(`model-${provider}`) as HTMLInputElement;
    if (!keyEl.value) { setMsg("Enter a key first — it is stored server-side only, never shown in full."); return; }
    const res = await fetch("/api/connections", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, apiKey: keyEl.value, endpoint: endpointEl.value, model: modelEl.value, label: provider }),
    });
    setMsg(res.ok ? "Connection saved (key stored server-side, shown masked)." : "Could not save connection.");
    if (res.ok) onChanged();
  }

  async function test(id: string) {
    setMsg("Testing…");
    const res = await fetch("/api/connections/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    const data = await res.json();
    setMsg(data.ok ? `Test passed: ${data.detail}` : `Test failed: ${data.detail}`);
  }

  async function pull(id?: string) {
    setMsg("Pulling an idea from the external AI…");
    const res = await fetch("/api/connections/pull", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, topic }) });
    const data = await res.json();
    setMsg(res.ok ? `Pulled: ${data.trend?.title} — now in Trends and Drafts.` : `Pull failed: ${data.error || "unknown error"}`);
    if (res.ok) onChanged();
  }

  async function remove(id: string) {
    await fetch("/api/connections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", id }) });
    setMsg("Connection removed.");
    onChanged();
  }

  const card = (provider: "freellmapi" | "github-models", title: string, endpoint: string, model: string, link: string, linkLabel: string, note: string) => {
    const existing = connections.find((c) => c.provider === provider);
    return (
      <div className="card">
        <h3>{title}</h3>
        <p className="muted">{note}</p>
        <p><a href={link} target="_blank" rel="noreferrer">{linkLabel}</a></p>
        {existing && <p>Saved: {existing.label} · {existing.endpoint} · model {existing.model} · key {existing.maskedKey}</p>}
        <label>Endpoint</label>
        <input id={`endpoint-${provider}`} defaultValue={existing?.endpoint || endpoint} />
        <label>Model</label>
        <input id={`model-${provider}`} defaultValue={existing?.model || model} />
        <label>API key (stored server-side only, shown masked)</label>
        <input id={`key-${provider}`} type="password" placeholder={existing ? "Saved — enter a new key to replace it" : "Paste key here"} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="primary" onClick={() => save(provider)}>Save connection</button>
          {existing && <><button onClick={() => test(existing.id)}>Test</button><button onClick={() => pull(existing.id)}>Pull ideas</button><button onClick={() => remove(existing.id)}>Remove</button></>}
        </div>
      </div>
    );
  };

  return (
    <div>
      <p className="muted">Connect an external LLM and pull ideas into TrendPix. Keys are stored server-side only (data/db.json, gitignored) and only ever shown masked. Nothing posts to Instagram.</p>
      <p className="muted"><strong>Localhost caveat:</strong> FreeLLMAPI at http://localhost:3001/v1 runs on your own PC. The hosted dashboard cannot reach your localhost — expose it with a tunnel / public URL, or use GitHub Models (public) instead.</p>
      {card("freellmapi", "FreeLLMAPI", "http://localhost:3001/v1", "auto", "https://github.com/tashfeenahmed/freellmapi", "FreeLLMAPI on GitHub — 87 free providers, 1,313 endpoints behind one /v1 endpoint", "Self-hosted router. Add your free provider keys in FreeLLMAPI, then paste its unified freellmapi-… key here.")}
      {card("github-models", "GitHub Models", "https://models.github.ai/inference", "openai/gpt-4o-mini", "https://models.github.ai/inference", "GitHub Models", "Free OpenAI-compatible inference. Create a fine-grained PAT with Models = Read-only (models:read) and paste it here.")}
      <div>
        <label>Topic for the next pull (optional)</label>
        <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. retro saree portraits, 3D biker DP" />
        <button onClick={() => pull()}>Pull idea from first connection</button>
      </div>
      {msg && <p>{msg}</p>}
    </div>
  );
}
