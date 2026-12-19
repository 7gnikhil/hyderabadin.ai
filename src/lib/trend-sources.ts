// Trend source fetchers for TrendPix.
// Every fetcher is isolated: 8s timeout, 1 retry, and a failure returns
// { ok: false, ... } instead of throwing, so one dead source never stops
// an hourly research run. No API keys are ever logged.
// No view counts are invented: `views` is only set when the source gives one.

export type TrendCandidate = {
  title: string;
  url: string;
  views?: number;
  language?: "Telugu" | "Hindi" | "English" | "unknown";
};

export type SourceResult = {
  source: string;
  ok: boolean;
  status: "ok" | "failed" | "not-configured";
  items: TrendCandidate[];
  error?: string;
};

const TIMEOUT_MS = 8000;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 TrendPix/1.0";

async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** One retry, then a failure result — never throws. */
async function tryFetch(
  source: string,
  fn: () => Promise<TrendCandidate[]>,
): Promise<SourceResult> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const items = await fn();
      return { source, ok: true, status: "ok", items };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (attempt === 1) {
        return { source, ok: false, status: "failed", items: [], error: msg.slice(0, 200) };
      }
      // One retry, then fall through to the second attempt.
    }
  }
  return { source, ok: false, status: "failed", items: [], error: "unknown error" };
}

// ---------------------------------------------------------------------------
// Language detection — simple keyword check, honest about uncertainty.
// ---------------------------------------------------------------------------

const TELUGU_WORDS = [
  "telugu", "andhra", "telangana", "hyderabad", "ela", "enti", "emi", "cheyali",
  "cheppandi", "telugu lo", "anduke", "evaru", "eppudu", "ekkada", "enduku",
];
const HINDI_WORDS = [
  "hindi", "kaise", "kya", "kaisa", "kaun", "kab", "kyun", "bharat", "desi",
  "hindi mein", "samjho", "janiye", "sarkari", "yojana",
];
const ENGLISH_WORDS = [
  "how", "what", "why", "best", "top", "new", "india", "explained", "guide",
  "tips", "review", "today", "latest",
];

export function detectLanguage(title: string): TrendCandidate["language"] {
  const t = ` ${title.toLowerCase()} `;
  if (TELUGU_WORDS.some((w) => t.includes(w))) return "Telugu";
  if (HINDI_WORDS.some((w) => t.includes(w))) return "Hindi";
  if (/[\u0c00-\u0c7f]/.test(title)) return "Telugu"; // Telugu script
  if (/[\u0900-\u097f]/.test(title)) return "Hindi"; // Devanagari
  if (ENGLISH_WORDS.some((w) => t.includes(w))) return "English";
  if (/^[a-z0-9\s'’\-:!?.,()&]+$/i.test(title.trim())) return "English";
  return "unknown";
}

// ---------------------------------------------------------------------------
// 1. YouTube official Data API v3 — the reliable backbone.
//    Only runs when YOUTUBE_API_KEY is set; otherwise "not-configured".
// ---------------------------------------------------------------------------

export async function fetchYouTubeOfficial(): Promise<SourceResult> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) {
    return {
      source: "youtube-official",
      ok: false,
      status: "not-configured",
      items: [],
      error: "not-configured: set YOUTUBE_API_KEY to enable the official YouTube Data API",
    };
  }
  return tryFetch("youtube-official", async () => {
    const url =
      "https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics" +
      "&chart=mostPopular&regionCode=IN&maxResults=25&key=" +
      encodeURIComponent(key);
    const res = await fetchWithTimeout(url);
    if (!res.ok) throw new Error(`YouTube API HTTP ${res.status}`);
    const data = (await res.json()) as {
      items?: { id: string; snippet?: { title?: string }; statistics?: { viewCount?: string } }[];
    };
    return (data.items ?? [])
      .filter((v) => v.snippet?.title)
      .map((v) => ({
        title: v.snippet!.title!,
        url: `https://www.youtube.com/watch?v=${v.id}`,
        views: v.statistics?.viewCount ? Number(v.statistics.viewCount) : undefined,
        language: detectLanguage(v.snippet!.title!),
      }));
  });
}

// ---------------------------------------------------------------------------
// 2. Google Trends India — daily trending searches (unofficial endpoint).
//    Response starts with ")]}'" which must be stripped before JSON.parse.
//    NOTE 18 Dec 2026: this endpoint returned HTTP 404 from this machine
//    (Google appears to have retired/changed it); the fetcher is kept
//    because it may still answer from other IPs, and its failure is
//    isolated — it never stops a run.
// ---------------------------------------------------------------------------

export async function fetchGoogleTrends(): Promise<SourceResult> {
  return tryFetch("google-trends", async () => {
    const url =
      "https://trends.google.com/trends/api/dailytrends?hl=en-IN&geo=IN&ns=15";
    const res = await fetchWithTimeout(url, { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error(`Google Trends HTTP ${res.status}`);
    const text = await res.text();
    const jsonText = text.replace(/^\)\]\}',?\n?/, "");
    const data = JSON.parse(jsonText) as {
      default?: {
        trendingSearchesDays?: {
          trendingSearches?: { title?: { query?: string } }[];
        }[];
      };
    };
    const days = data.default?.trendingSearchesDays ?? [];
    const items: TrendCandidate[] = [];
    for (const day of days) {
      for (const s of day.trendingSearches ?? []) {
        const q = s.title?.query;
        if (!q) continue;
        items.push({
          title: q,
          url: `https://trends.google.com/trends/explore?q=${encodeURIComponent(q)}&geo=IN`,
          language: detectLanguage(q),
        });
      }
    }
    if (items.length === 0) throw new Error("Google Trends returned no trending searches");
    return items;
  });
}

// ---------------------------------------------------------------------------
// 3. Reddit public JSON — what people are asking. No key needed.
// ---------------------------------------------------------------------------

const REDDIT_SUBS = [
  "India",
  "IndianStreetBets",
  "personalfinanceindia",
  "IndiaInvestments",
  "Bollywood",
  "IndianGaming",
];

export async function fetchReddit(): Promise<SourceResult> {
  return tryFetch("reddit", async () => {
    const lists = await Promise.all(
      REDDIT_SUBS.map(async (sub) => {
        const res = await fetchWithTimeout(
          `https://www.reddit.com/r/${sub}/hot.json?limit=8`,
          { headers: { "User-Agent": UA, Accept: "application/json" } },
        );
        if (!res.ok) return [] as TrendCandidate[];
        const data = (await res.json()) as {
          data?: { children?: { data?: { title?: string; permalink?: string; stickied?: boolean } }[] };
        };
        return (data.data?.children ?? [])
          .map((c) => c.data)
          .filter((p) => p?.title && !p.stickied)
          .map((p) => ({
            title: p!.title!,
            url: `https://www.reddit.com${p!.permalink ?? `/r/${sub}`}`,
            language: detectLanguage(p!.title!),
          }));
      }),
    );
    const items = lists.flat();
    if (items.length === 0) throw new Error("Reddit returned no posts from any subreddit");
    return items;
  });
}

// ---------------------------------------------------------------------------
// 4. YouTube unofficial trending via innertube web client.
//    Best-effort fallback only: the page format changes often, so a parse
//    failure is reported as source-down, never a crash.
// ---------------------------------------------------------------------------

export async function fetchYouTubeUnofficial(): Promise<SourceResult> {
  return tryFetch("youtube-unofficial", async () => {
    // Key is YouTube's public web-client key — read from the
    // YOUTUBE_INNERTUBE_KEY env var (Render), never hardcoded, so GitHub
    // secret scanning does not flag the repo. Attempt 1 is skipped when
    // unset; attempts 2-3 (public HTML pages) still run.
    const innerKey = process.env.YOUTUBE_INNERTUBE_KEY;
    if (innerKey) {
      try {
        const res = await fetchWithTimeout(
          "https://www.youtube.com/youtubei/v1/browse?key=" + encodeURIComponent(innerKey),
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "User-Agent": UA },
            body: JSON.stringify({
              context: { client: { clientName: "WEB", clientVersion: "2.20240101.00.00" } },
              browseId: "FEtrending",
            }),
          },
        );
        if (res.ok) {
          const items = extractVideoRenderers((await res.json()) as Record<string, unknown>);
          if (items.length > 0) return items;
        }
      } catch {
        // Fall through to the HTML page attempt.
      }
    }
    // Attempt 2: the public trending page HTML. Note: as of Dec 2026 YouTube
    // serves the trending page as a shell with no video data in the initial
    // HTML, so this usually finds nothing — kept as a cheap attempt.
    try {
      const items = await fetchYouTubeSearchPage("https://www.youtube.com/feed/trending?gl=IN");
      if (items.length > 0) return items;
    } catch {
      // Fall through to the search-page attempt.
    }
    // Attempt 3: the public search-results page for a broad "india" query.
    // This DOES carry video data in ytInitialData (verified 18 Dec 2026).
    // Labelled honestly as search, not trending — it is a proxy for what
    // India is watching, used only because the innertube POST is blocked
    // from some IPs and the trending page is now a shell.
    return await fetchYouTubeSearchPage(
      "https://www.youtube.com/results?search_query=india&gl=IN&hl=en-IN",
    );
  });
}

/** Fetch a YouTube HTML page and extract videoRenderer titles from its
 *  embedded ytInitialData JSON. Throws when the page carries no videos. */
async function fetchYouTubeSearchPage(url: string): Promise<TrendCandidate[]> {
  const page = await fetchWithTimeout(url, {
    headers: { "User-Agent": UA, "Accept-Language": "en-IN,en;q=0.9" },
  });
  if (!page.ok) throw new Error(`YouTube page HTTP ${page.status}`);
  const html = await page.text();
  const marker = "var ytInitialData = ";
  const start = html.indexOf(marker);
  if (start === -1) throw new Error("YouTube page has no ytInitialData");
  let depth = 0;
  let end = -1;
  for (let i = start + marker.length; i < html.length; i++) {
    const ch = html[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  if (end === -1) throw new Error("YouTube ytInitialData JSON not closed");
  const data = JSON.parse(html.slice(start + marker.length, end)) as Record<string, unknown>;
  const items = extractVideoRenderers(data);
  if (items.length === 0) throw new Error("YouTube page parse failed (no videoRenderer entries)");
  return items;
}

/** Walk a YouTube (innertube or ytInitialData) object for videoRenderer entries. */
function extractVideoRenderers(data: Record<string, unknown>): TrendCandidate[] {
  const items: TrendCandidate[] = [];
  const walk = (node: unknown): void => {
    if (!node || typeof node !== "object" || items.length >= 25) return;
    const rec = node as Record<string, unknown>;
    const vr = rec.videoRenderer as
      | { videoId?: string; title?: { runs?: { text?: string }[] } }
      | undefined;
    if (vr?.videoId && vr.title?.runs?.length) {
      const title = vr.title.runs.map((r) => r.text ?? "").join("");
      if (title) {
        items.push({
          title,
          url: `https://www.youtube.com/watch?v=${vr.videoId}`,
          language: detectLanguage(title),
        });
      }
    }
    for (const v of Object.values(rec)) walk(v);
  };
  walk(data);
  return items;
}

// Run every source in parallel; failures are isolated per source.
export async function fetchAllSources(): Promise<SourceResult[]> {
  return Promise.all([
    fetchYouTubeOfficial(),
    fetchGoogleTrends(),
    fetchReddit(),
    fetchYouTubeUnofficial(),
  ]);
}
