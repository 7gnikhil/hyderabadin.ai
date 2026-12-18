// Timing engine for TrendPix.
// Best posting time is learned from our own Instagram account's past posts
// (reach/views/interactions by weekday + hour in IST). Until that data
// exists — it needs 4-6 weeks of our own posts to be reliable — the engine
// returns generic India fallback windows from the plan, clearly labelled
// as such. Nothing is fabricated: with no insights, dataSource says so.
// Rule from the plan: post 30-60 minutes before the follower-activity peak.

import type { PostInsight, TimingWindow } from "./types";

export const GENERIC_WINDOWS: Omit<TimingWindow, "rank" | "postAtIST">[] = [
  { label: "Evening 7–10pm IST", startHourIST: 19, endHourIST: 22 },
  { label: "Morning 7–9am IST", startHourIST: 7, endHourIST: 9 },
  { label: "Midday 12–2pm IST", startHourIST: 12, endHourIST: 14 },
];

export type TimingResult = {
  bestWindows: TimingWindow[];
  /** Suggested post time today, e.g. "19:15 IST". */
  postAt: string;
  dataSource: "generic-india-fallback" | "own-post-insights";
  note: string;
  insightsCount: number;
};

function formatHour(h: number): string {
  const hh = ((h % 24) + 24) % 24;
  return `${String(hh).padStart(2, "0")}:00`;
}

function postAtForWindow(w: { startHourIST: number; endHourIST: number }): string {
  // Peak sits roughly mid-window; post 30-60 min before it.
  const peak = Math.floor((w.startHourIST + w.endHourIST) / 2);
  const postHour = peak - 1;
  return `${formatHour(postHour).slice(0, 2)}:15 IST`;
}

export function computeBestTime(insights: PostInsight[]): TimingResult {
  if (!insights || insights.length === 0) {
    const bestWindows: TimingWindow[] = GENERIC_WINDOWS.map((w, i) => ({
      ...w,
      postAtIST: postAtForWindow(w),
      rank: i + 1,
    }));
    return {
      bestWindows,
      postAt: bestWindows[0].postAtIST,
      dataSource: "generic-india-fallback",
      note:
        "Generic India fallback windows — no own-post Instagram data yet. " +
        "Reliable best-time learning needs 4-6 weeks of our own posts " +
        "after the Instagram connection is done. Post 30-60 min before the peak.",
      insightsCount: 0,
    };
  }

  // Aggregate engagement by hour (IST) across all recorded posts.
  const byHour = new Map<number, { engagement: number; posts: number }>();
  for (const p of insights) {
    const e = p.reach + p.views + p.interactions * 10;
    const cur = byHour.get(p.hourIST) ?? { engagement: 0, posts: 0 };
    cur.engagement += e;
    cur.posts += 1;
    byHour.set(p.hourIST, cur);
  }
  const ranked = [...byHour.entries()]
    .map(([hour, v]) => ({ hour, avg: v.engagement / v.posts, posts: v.posts }))
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 3);
  const bestWindows: TimingWindow[] = ranked.map((r, i) => {
    const w = { startHourIST: r.hour, endHourIST: (r.hour + 2) % 24 };
    return {
      label: `Best hour ${formatHour(r.hour)} IST (avg engagement from ${r.posts} post${r.posts === 1 ? "" : "s"})`,
      ...w,
      postAtIST: `${formatHour(r.hour - 1).slice(0, 2)}:15 IST`,
      rank: i + 1,
    };
  });
  return {
    bestWindows,
    postAt: bestWindows[0]?.postAtIST ?? "19:15 IST",
    dataSource: "own-post-insights",
    note:
      `Learned from ${insights.length} own post${insights.length === 1 ? "" : "s"}. ` +
      "Still early — 4-6 weeks of posts makes this reliable.",
    insightsCount: insights.length,
  };
}

// Feedback loop: after a post, skip rate and average watch time say what
// to fix next time. Pure function — no data invented, it only reads what
// the caller passes in (from real Instagram Reels insights).
export function feedbackForPost(input: {
  skipRate?: number; // 0-1, share that swiped away in the first 3 seconds
  avgWatchTimeSec?: number;
  durationSec?: number;
}): string {
  const { skipRate, avgWatchTimeSec, durationSec } = input;
  const notes: string[] = [];
  if (typeof skipRate === "number") {
    if (skipRate > 0.5) {
      notes.push(
        `Early skip rate is high (${Math.round(skipRate * 100)}% left in the first 3 seconds) — the hook failed. Next video: state the payoff in the first 2 seconds.`,
      );
    } else if (skipRate < 0.25) {
      notes.push("Hook is working — early skip rate is low. Keep the same opening style.");
    }
  }
  if (
    typeof avgWatchTimeSec === "number" &&
    typeof durationSec === "number" &&
    durationSec > 0
  ) {
    const ratio = avgWatchTimeSec / durationSec;
    if (ratio < 0.4) {
      notes.push(
        `Average watch time ${avgWatchTimeSec}s of ${durationSec}s is low — shorten the next video or cut the slowest middle section.`,
      );
    } else if (ratio > 0.7) {
      notes.push("Viewers are watching most of the video — length is right, keep it.");
    }
  }
  if (notes.length === 0) {
    return "Not enough Reels insight data to give feedback yet — needs skip rate and average watch time from Instagram.";
  }
  return notes.join(" ");
}
