// Knowledge-gap scorer for TrendPix.
// Scores each trend candidate on three axes (each 0-100, stored on the
// result) and combines them into one 0-100 score:
//   trend score       — source popularity / rank (and real views when given)
//   confusion score   — the title asks how/why/what-is, i.e. people don't
//                       understand it yet
//   adult relevance   — finance, schemes, tax, health, AI tools, work
// Top of the list = trending AND confusing AND useful to Indian adults.
// Never invents views or numbers: views only count when the source gave them.

import type { GapScores, Scores, Trend } from "./types";
import type { TrendCandidate } from "./trend-sources";

const CONFUSION_WORDS = [
  "how", "why", "what is", "what are", "kaise", "kya", "kyun", "ela", "enti",
  "emi", "explain", "explained", "meaning", "artham", "matlab", "samjho",
  "beginner", "basics", "full guide", "step by step", "for beginners",
  "scam", "fraud", "safe or not", "real or fake",
];

const ADULT_KEYWORDS: { words: string[]; category: string }[] = [
  { words: ["sip", "mutual fund", "tax", "income tax", "gst", "loan", "emi", "credit card", "fd", "fixed deposit", "stock", "share market", "sensex", "nifty", "investment", "invest", "savings", "pf", "pension", "insurance"], category: "Finance" },
  { words: ["yojana", "scheme", "sarkari", "ration card", "aadhaar", "pan card", "passport", "pm ", "government scheme", "subsidy"], category: "Schemes" },
  { words: ["upi", "payment", "bank", "account", "kyc", "atm"], category: "Finance" },
  { words: ["health", "diabetes", "blood pressure", "doctor", "medicine", "hospital", "ayushman"], category: "Health" },
  { words: ["ai tool", "chatgpt", "gemini", "ai photo", "ai video", "ai editing", "prompt"], category: "AI Tools" },
  { words: ["job", "interview", "salary", "work from home", "resume", "career", "visa", "abroad"], category: "Work" },
  { words: ["phone", "mobile", "5g", "app", "whatsapp", "instagram", "youtube"], category: "Tech" },
];

const ENTERTAINMENT_WORDS = ["trailer", "movie", "song", "cricket", "match", "big boss", "reality show"];

function normTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9\u0c00-\u0c7f\u0900-\u097f ]/g, "").replace(/\s+/g, " ").trim();
}

export function dedupeKey(title: string): string {
  return normTitle(title);
}

export function scoreCandidate(
  item: TrendCandidate,
  rank: number, // 0 = top of its source
  sourceSize: number,
): { gap: GapScores; category: string } {
  const title = item.title.toLowerCase();

  // Trend score: rank within the source (top = ~90), plus a real-views bonus
  // only when the source actually reported views.
  const rankScore = Math.max(30, 95 - (sourceSize > 0 ? (rank / sourceSize) * 65 : rank * 5));
  let trend = rankScore;
  if (typeof item.views === "number" && item.views > 0) {
    const viewsBonus = Math.min(10, Math.log10(item.views + 1) * 1.5);
    trend = Math.min(100, trend + viewsBonus);
  }

  // Confusion score: question / explainer phrasing.
  const confusionHits = CONFUSION_WORDS.filter((w) => title.includes(w)).length;
  const confusion = Math.min(100, 25 + confusionHits * 25);

  // Adult relevance: keyword matches across finance/schemes/health/AI/work.
  let category = "General";
  let adultHits = 0;
  for (const group of ADULT_KEYWORDS) {
    const hit = group.words.some((w) => title.includes(w));
    if (hit) {
      adultHits++;
      if (category === "General") category = group.category;
    }
  }
  const entertainment = ENTERTAINMENT_WORDS.some((w) => title.includes(w));
  let adult = Math.min(100, 20 + adultHits * 30);
  if (entertainment && adultHits === 0) adult = Math.min(adult, 25);

  const combined = Math.round(trend * 0.4 + confusion * 0.35 + adult * 0.25);

  return {
    gap: { trend: Math.round(trend), confusion, adultRelevance: adult, combined },
    category,
  };
}

export function candidateToTrend(
  item: TrendCandidate,
  source: string,
  sourceLabel: string,
  gap: GapScores,
  category: string,
  id: string,
  createdAt: string,
): Trend {
  const platform: Trend["platform"] =
    source.startsWith("youtube") ? "YouTube" : "All";
  const scores: Scores = {
    popularity: gap.trend,
    growth: gap.trend,
    tutorialDemand: gap.confusion,
    indiaRelevance: gap.adultRelevance,
    // Neutral 50/60: the sources give no ease-of-making or saturation data,
    // so these are not claimed as measured.
    ease: 60,
    saturation: 50,
  };
  return {
    id,
    title: item.title,
    score: gap.combined,
    scores,
    platform,
    category,
    summary:
      `Trending on ${sourceLabel} (gap score ${gap.combined}: ` +
      `trend ${gap.trend}, confusion ${gap.confusion}, adult relevance ${gap.adultRelevance}). ` +
      `A simple explainer video for Indian adults in Telugu / Hindi / English.`,
    sourceUrl: item.url,
    sourceLabel,
    createdAt,
  };
}
