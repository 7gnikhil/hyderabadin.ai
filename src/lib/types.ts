export type Scores = {
  popularity: number;
  growth: number;
  tutorialDemand: number;
  indiaRelevance: number;
  ease: number;
  saturation: number;
};

export type Trend = {
  id: string;
  title: string;
  score: number;
  scores: Scores;
  platform: "Instagram" | "YouTube" | "TikTok" | "All";
  category: string;
  summary: string;
  sourceUrl: string;
  sourceLabel: string;
  createdAt: string;
};

export type DraftStatus = "draft" | "approved" | "scheduled" | "published";

export type Draft = {
  id: string;
  trendId?: string;
  title: string;
  caption: string;
  commentPrompt: string;
  hashtags: string[];
  status: DraftStatus;
  scheduledAt?: string;
  createdAt: string;
};

export type PromptItem = {
  id: string;
  title: string;
  prompt: string;
  category: string;
  draftId?: string;
};

export type ConnectionProvider = "freellmapi" | "github-models";

export type Connection = {
  id: string;
  provider: ConnectionProvider;
  label: string;
  endpoint: string;
  model: string;
  // Stored server-side only. Never sent to the client in full.
  apiKey: string;
  createdAt: string;
};

export type ConnectionPublic = Omit<Connection, "apiKey"> & { maskedKey: string };

export type Report = {
  id: string;
  title: string;
  slot: string;
  body: string;
  createdAt: string;
};

export type SourceStatus = {
  source: string;
  ok: boolean;
  /** "ok" | "failed" | "not-configured" (e.g. YouTube API key not set) */
  status: "ok" | "failed" | "not-configured";
  items: number;
  error?: string;
};

export type PostInsight = {
  /** ISO date of the post, e.g. "2026-12-18" */
  date: string;
  weekday: number; // 0 = Sunday
  hourIST: number; // 0-23, hour the post went live in IST
  reach: number;
  views: number;
  interactions: number;
};

export type TimingWindow = {
  label: string;
  startHourIST: number;
  endHourIST: number;
  /** Suggested post time, 30-60 min before the peak inside the window. */
  postAtIST: string;
  rank: number;
};

export type GapScores = {
  trend: number;
  confusion: number;
  adultRelevance: number;
  combined: number;
};

export type ResearchRun = {
  id: string;
  at: string;
  trendsFound: number;
  note: string;
  /** Per-source fetch status for this run. */
  sources?: SourceStatus[];
  /** How many genuinely new trends this run added. */
  newTrends?: number;
};

export type Settings = {
  handle: string;
  alias: string;
  postsPerDay: number;
  approvalFirst: boolean;
  commentKeyword: string;
};

export type Db = {
  trends: Trend[];
  drafts: Draft[];
  prompts: PromptItem[];
  connections: Connection[];
  reports: Report[];
  researchRuns: ResearchRun[];
  settings: Settings;
  /** Own-post Instagram insights, fed by a future Instagram connection.
   *  Empty until then — never fabricated. The timing engine falls back to
   *  generic India windows while this is empty. */
  postInsights?: PostInsight[];
};

export function maskKey(key: string): string {
  if (!key) return "not set";
  if (key.length <= 4) return "****";
  return "****" + key.slice(-4);
}

export function toPublicConnection(c: Connection): ConnectionPublic {
  const { apiKey: _apiKey, ...rest } = c;
  return { ...rest, maskedKey: maskKey(c.apiKey) };
}
