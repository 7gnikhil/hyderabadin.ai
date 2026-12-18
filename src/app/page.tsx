"use client";
import { useCallback, useEffect, useState } from "react";
import TrendBoard from "@/components/TrendBoard";
import DraftsPanel from "@/components/DraftsPanel";
import PromptStudio from "@/components/PromptStudio";
import ExternalAI from "@/components/ExternalAI";
import ReportsSettings from "@/components/ReportsSettings";
import TimingPanel from "@/components/TimingPanel";
import type { ConnectionPublic, Draft, PromptItem, Report, ResearchRun, Settings, Trend } from "@/lib/types";

type Tab = "trends" | "drafts" | "prompts" | "external" | "reports" | "timing";

export default function Home() {
  const [tab, setTab] = useState<Tab>("trends");
  const [trends, setTrends] = useState<Trend[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [prompts, setPrompts] = useState<PromptItem[]>([]);
  const [connections, setConnections] = useState<ConnectionPublic[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [runs, setRuns] = useState<ResearchRun[]>([]);
  const [settings, setSettings] = useState<Settings>({ handle: "hyderabad.ai", alias: "hyderabadin.ai", postsPerDay: 1, approvalFirst: true, commentKeyword: "PROMPT" });

  const load = useCallback(async () => {
    const [t, d, p, c, r] = await Promise.all([
      fetch("/api/trends").then((x) => x.json()),
      fetch("/api/drafts").then((x) => x.json()),
      fetch("/api/prompts").then((x) => x.json()),
      fetch("/api/connections").then((x) => x.json()),
      fetch("/api/reports").then((x) => x.json()),
    ]);
    setTrends(t.trends || []);
    setDrafts(d.drafts || []);
    setPrompts(p.prompts || []);
    setConnections(c.connections || []);
    setReports(r.reports || []);
    setRuns(r.researchRuns || []);
    if (r.settings) setSettings(r.settings);
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <main style={{ maxWidth: 980, margin: "0 auto", padding: 20 }}>
      <h1>TrendPix AI</h1>
      <p className="muted">AI photo/video editing trends for Indian users · Instagram @{settings.handle} (also {settings.alias}) · Approval-first — nothing posts automatically.</p>
      <p className="muted">Trends {trends.length} · Drafts {drafts.length} · Prompts {prompts.length} · External AI connections {connections.length}</p>
      <div className="tabs">
        {(["trends", "drafts", "prompts", "external", "reports", "timing"] as Tab[]).map((t) => (
          <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
            {t === "trends" ? "Trend board" : t === "drafts" ? "Drafts" : t === "prompts" ? "Prompt Studio" : t === "external" ? "External AI" : t === "timing" ? "Timing" : "Reports & Settings"}
          </button>
        ))}
      </div>
      {tab === "trends" && <TrendBoard trends={trends} onMadeDraft={load} />}
      {tab === "drafts" && <DraftsPanel drafts={drafts} onChanged={load} />}
      {tab === "prompts" && <PromptStudio prompts={prompts} onChanged={load} />}
      {tab === "external" && <ExternalAI connections={connections} onChanged={load} />}
      {tab === "reports" && <ReportsSettings reports={reports} runs={runs} settings={settings} onChanged={load} />}
      {tab === "timing" && <TimingPanel />}
    </main>
  );
}
