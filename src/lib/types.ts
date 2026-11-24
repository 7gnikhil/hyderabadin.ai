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

export type ResearchRun = {
  id: string;
  at: string;
  trendsFound: number;
  note: string;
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
