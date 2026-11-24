import type { Db, Draft, PromptItem, Trend } from "./types";

// Seeded from real research on 2026-11-24 for Indian users.
// Scores are 0-100. Saturation is also 0-100 (higher = more crowded).
export const seedTrends: Trend[] = [
  {
    id: "trend-shaadi-wedding",
    title: "Shaadi-season wedding portraits",
    score: 83,
    scores: { popularity: 92, growth: 84, tutorialDemand: 88, indiaRelevance: 97, ease: 76, saturation: 58 },
    platform: "Instagram",
    category: "Portrait",
    summary: "Cinematic wedding portraits, golden-hour couple shots and AI-retouched shaadi looks. High demand for before/after edits and the exact prompt.",
    sourceUrl: "https://www.instagram.com/explore/search/keyword/?q=wedding%20portrait%20ai",
    sourceLabel: "Instagram search: wedding portrait AI",
    createdAt: "2026-11-24T09:00:00+05:30",
  },
  {
    id: "trend-retro-saree",
    title: "Retro saree portrait",
    score: 81,
    scores: { popularity: 88, growth: 79, tutorialDemand: 82, indiaRelevance: 95, ease: 74, saturation: 61 },
    platform: "Instagram",
    category: "Portrait",
    summary: "1980s-style retro saree portraits, film grain, warm tones. Identity-preserving prompts for ChatGPT / Gemini / Nano Banana.",
    sourceUrl: "https://www.youtube.com/results?search_query=retro+saree+ai+photo+editing",
    sourceLabel: "YouTube: retro saree AI photo editing",
    createdAt: "2026-11-24T09:00:00+05:30",
  },
  {
    id: "trend-anup-sagar-biker",
    title: "Anup Sagar 3D biker DP",
    score: 79,
    scores: { popularity: 90, growth: 86, tutorialDemand: 84, indiaRelevance: 93, ease: 62, saturation: 66 },
    platform: "Instagram",
    category: "3D DP",
    summary: "Viral Indian 3D biker DP: Royal Enfield / superbike, name on the leather jacket. Made with ChatGPT / Bing / Copilot image prompts.",
    sourceUrl: "https://www.instagram.com/explore/search/keyword/?q=3d%20biker%20dp",
    sourceLabel: "Instagram search: 3D biker DP",
    createdAt: "2026-11-24T09:00:00+05:30",
  },
  {
    id: "trend-3d-figurine",
    title: "3D figurine portrait",
    score: 76,
    scores: { popularity: 84, growth: 78, tutorialDemand: 80, indiaRelevance: 82, ease: 68, saturation: 64 },
    platform: "TikTok",
    category: "3D",
    summary: "Turn a photo into a collectible 3D figurine / action figure. Strong tutorial demand: people want the exact prompt, not just the result.",
    sourceUrl: "https://www.youtube.com/results?search_query=3d+figurine+ai+photo+prompt",
    sourceLabel: "YouTube: 3D figurine AI photo prompt",
    createdAt: "2026-11-24T09:00:00+05:30",
  },
  {
    id: "trend-old-photo-restore",
    title: "Old-photo restoration",
    score: 74,
    scores: { popularity: 80, growth: 72, tutorialDemand: 86, indiaRelevance: 88, ease: 70, saturation: 52 },
    platform: "YouTube",
    category: "Restore / Upscale",
    summary: "Restore and upscale old family photos, colourise black-and-white portraits. A practical, high-trust tutorial format for Indian users.",
    sourceUrl: "https://www.youtube.com/results?search_query=old+photo+restoration+ai+upscale",
    sourceLabel: "YouTube: old photo restoration AI upscale",
    createdAt: "2026-11-24T09:00:00+05:30",
  },
];

export const seedDrafts: Draft[] = [
  {
    id: "draft-ranbir-rama",
    trendId: "trend-retro-saree",
    title: "Ranbir Kapoor as Rama",
    caption: "Raw vs AI ✨ Ranbir Kapoor as Rama — from Ramayana. Comment PROMPT and I will DM you the exact prompt. AI-generated, style only — use your own photo, not a celeb face.",
    commentPrompt: "Hyper-realistic 8k cinematic portrait, golden royal armour, bow in hand, Ayodhya palace and golden sky behind, warm divine light, keep the face the same, film-grade colour.",
    hashtags: ["#Ramayana", "#RanbirKapoor", "#AIPhotoEditing", "#HyderabadAI", "#ChatGPTPrompt"],
    status: "draft",
    createdAt: "2026-11-24T10:00:00+05:30",
  },
  {
    id: "draft-sai-sita",
    trendId: "trend-retro-saree",
    title: "Sai Pallavi as Sita",
    caption: "Raw vs AI ✨ Sai Pallavi as Sita, in the Ashoka grove. Comment PROMPT and I will DM you the exact prompt. AI-generated, style only — use your own photo.",
    commentPrompt: "Hyper-realistic 8k cinematic portrait, golden saree, flowers in hair, divine glow, Ashoka grove with soft morning light, gentle and graceful, keep the face the same.",
    hashtags: ["#SaiPallavi", "#Ramayana", "#AIPhotoEditing", "#HyderabadAI"],
    status: "draft",
    createdAt: "2026-11-24T10:00:00+05:30",
  },
  {
    id: "draft-yash-ravana",
    trendId: "trend-anup-sagar-biker",
    title: "Yash as Ravana",
    caption: "Raw vs AI ✨ Yash as Ravana — dark, royal, powerful. Comment PROMPT and I will DM you the exact prompt. AI-generated, style only — use your own photo.",
    commentPrompt: "Hyper-realistic 8k cinematic portrait, dark royal armour, ten crowns in shadow behind, fiery Lanka palace, red-gold sky, dramatic rim light, keep the face the same.",
    hashtags: ["#Yash", "#Ravana", "#Ramayana", "#AIPhotoEditing", "#HyderabadAI"],
    status: "draft",
    createdAt: "2026-11-24T10:00:00+05:30",
  },
];

export const seedPrompts: PromptItem[] = [
  {
    id: "prompt-ranbir-rama",
    title: "Ranbir Kapoor as Rama",
    category: "Ramayana",
    draftId: "draft-ranbir-rama",
    prompt: "Hyper-realistic 8k cinematic portrait, golden royal armour, bow in hand, Ayodhya palace and golden sky behind, warm divine light, keep the face the same, film-grade colour.",
  },
  {
    id: "prompt-sai-sita",
    title: "Sai Pallavi as Sita",
    category: "Ramayana",
    draftId: "draft-sai-sita",
    prompt: "Hyper-realistic 8k cinematic portrait, golden saree, flowers in hair, divine glow, Ashoka grove with soft morning light, gentle and graceful, keep the face the same.",
  },
  {
    id: "prompt-yash-ravana",
    title: "Yash as Ravana",
    category: "Ramayana",
    draftId: "draft-yash-ravana",
    prompt: "Hyper-realistic 8k cinematic portrait, dark royal armour, ten crowns in shadow behind, fiery Lanka palace, red-gold sky, dramatic rim light, keep the face the same.",
  },
  {
    id: "prompt-biker-dp",
    title: "Anup Sagar 3D biker DP",
    category: "3D DP",
    prompt: "Cinematic 3D portrait of a young man in a matte-black leather jacket with his name on it, sitting on a Royal Enfield, neon street light, wet asphalt, Charminar in the background, ultra-detailed, keep the face the same.",
  },
  {
    id: "prompt-wedding",
    title: "Shaadi-season wedding portrait",
    category: "Portrait",
    prompt: "Cinematic wedding portrait, golden-hour light, traditional Indian wedding outfit, soft bokeh, warm film tones, ultra-detailed, keep the face the same.",
  },
];

export function seedDb(): Db {
  return {
    trends: seedTrends,
    drafts: seedDrafts,
    prompts: seedPrompts,
    connections: [],
    reports: [
      {
        id: "report-2026-11-24-am",
        title: "Morning trend report — 9am IST",
        slot: "9am IST",
        body: "Top trend: Shaadi-season wedding portraits (83). Retro saree (81) and Anup Sagar 3D biker DP (79) close behind. Post the Ramayana trio first — Rama, Sita, Ravana — while Ramayana is still trending.",
        createdAt: "2026-11-24T09:00:00+05:30",
      },
    ],
    researchRuns: [
      { id: "run-2026-11-24-09", at: "2026-11-24T09:00:00+05:30", trendsFound: 5, note: "Seeded from research on 2026-11-24." },
    ],
    settings: {
      handle: "hyderabad.ai",
      alias: "hyderabadin.ai",
      postsPerDay: 1,
      approvalFirst: true,
      commentKeyword: "PROMPT",
    },
  };
}
