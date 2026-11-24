# TrendPix AI

AI photo/video editing trend dashboard for Instagram **@hyderabad.ai** (also known as **hyderabadin.ai**), for Indian users learning AI photo/video editing, upscaling and prompting.

It finds what people want — raw picture vs AI-generated / upscaled picture, with the prompt — and turns it into ready posts. Followers comment **PROMPT** and get the prompt as a reply.

**Approval-first: nothing posts to Instagram automatically.** Drafts are made, edited and approved here first. Instagram posting still needs the account connected (see below).

## What is inside

- **Trend board** — ranked trends with scores (popularity, growth, tutorial demand, India relevance, ease, saturation), platform filters (Instagram / YouTube / TikTok) and source links. Seeded with real research from 2026-11-24:
  1. Shaadi-season wedding portraits — **83**
  2. Retro saree portrait — 81
  3. Anup Sagar 3D biker DP — 79
  4. 3D figurine portrait — 76
  5. Old-photo restoration — 74
- **Drafts pipeline** — make a draft from any trend; caption, comment-PROMPT text and hashtags are written for you. Edit, approve, schedule, publish (status only — publishing to Instagram is a separate, approved step).
- **Prompt Studio** — view, copy and edit every prompt, including the Ramayana trio:
  - Ranbir Kapoor as Rama — hyper-realistic 8k cinematic portrait, golden royal armour, bow, Ayodhya palace / golden sky
  - Sai Pallavi as Sita — golden saree, flowers in hair, divine glow, Ashoka grove
  - Yash as Ravana — dark royal armour, ten crowns in shadow, fiery Lanka palace, red-gold sky
- **Reports & log, Settings** — page handle `hyderabad.ai`, posts-per-day, approval-first, comment keyword `PROMPT`.
- **External AI** — connect FreeLLMAPI and GitHub Models, save / test / remove, and pull ideas via OpenAI-compatible `/chat/completions` into the trend board and Prompt Studio.
  - FreeLLMAPI: https://github.com/tashfeenahmed/freellmapi — 87 free providers, 1,313 endpoints behind one `/v1` endpoint. Paste its unified `freellmapi-…` key, endpoint default `http://localhost:3001/v1`.
  - GitHub Models: https://models.github.ai/inference — create a fine-grained PAT with Models = Read-only (`models:read`).
  - Keys are stored server-side only in `data/db.json` (gitignored) and are only ever shown masked (last 4 chars).

## How to run locally

Requirements: Node.js 18.17+ and npm.

```bash
npm install
npm run dev
# open http://localhost:3000
```

Production build:

```bash
npm run build
npm start
```

Data is stored in `data/db.json` (created on first run from the seed data). It is gitignored — do not commit it, and never put API keys in the code. Copy `.env.example` to `.env.local` if you need to set endpoints / cron secret.

## Hourly research / daily reports

- `GET /api/research` is the hourly research trigger. It logs a research run every time it is called.
- Reports are written at the **9am, 2pm and 8pm IST** runs (03:30, 08:30 and 14:30 UTC).
- On Render, the background worker in `render.yaml` (`trendpix-ai-research`, `scripts/research-worker.mjs`) calls this endpoint once an hour, and once on start.
- Locally, test it with `npm run worker:once`, or call it directly: `curl http://localhost:3000/api/research`.
- There is also a **Run research now** button in Reports & Settings.

## How to host — Render only

**One host: Render.** This app has API routes, a JSON store and server-side key storage, so it needs a server — GitHub Pages (static hosting) will not run it.

`render.yaml` in this repo is the whole deploy config. It creates two services:

1. **Web service `trendpix-ai`** — the full Next.js app (frontend + API routes + JSON store).
2. **Background worker `trendpix-ai-research`** — calls `GET /api/research` once an hour, so reports are written at 9am, 2pm and 8pm IST.

No secrets are in this repo. Env vars marked `sync: false` in `render.yaml` (for example `FREELLMAPI_URL`) must be set in the Render dashboard, not committed. External AI keys are not env vars at all — enter them in the app's External AI tab; they are stored server-side in `data/db.json`.

Exact steps:

1. Push this folder to GitHub, e.g. `7gnikhil/hyderabadin.ai`.
2. Go to https://dashboard.render.com → **New → Blueprint** → pick that repo. Render reads `render.yaml` and shows the two services above.
3. Click **Apply**. Render builds and deploys both services. The web service is at `https://trendpix-ai.onrender.com` (change the name / add a custom domain in Render if you want `hyderabadin.ai`).
4. In the Render dashboard, set any env vars you need (`FREELLMAPI_URL` only if you have a public FreeLLMAPI URL — `http://localhost:3001/v1` will not work from Render).
5. Open the app, go to the **External AI** tab and add your GitHub Models PAT (Models = Read-only) and/or your FreeLLMAPI unified key.
6. Check the worker logs in Render: you should see a research run every hour, and a report written at the 9am, 2pm and 8pm IST runs.

Caveats to know before you deploy:

- **Free plan sleeps:** on Render's free plan the web service spins down after inactivity, so the first load can be slow. The worker calling it hourly helps keep it warm, but it is not guaranteed.
- **Persistence needs a paid plan:** `render.yaml` includes a 1 GB persistent disk for `data/db.json` (drafts, prompts, connections, reports). Disks need a paid Render plan. On the free plan, remove the `disk:` block from `render.yaml` — the app still works, but `data/db.json` resets on redeploy / restart and the app re-seeds from `src/lib/seed.ts`, so saved drafts and connections will be lost.

### FreeLLMAPI localhost caveat

FreeLLMAPI at `http://localhost:3001/v1` runs on your own PC. A hosted TrendPix cannot reach your localhost. To use it from a hosted dashboard, expose FreeLLMAPI with a tunnel / public URL and enter that URL as the endpoint, or use GitHub Models (a public endpoint) instead.

## Instagram

This repo does **not** post to Instagram by itself. To publish, connect the @hyderabad.ai account via Meta Accounts Center / the Instagram connector, then approve drafts here and publish them through that connected account. The comment-PROMPT flow (followers comment, get the prompt in reply) needs Instagram-native keyword automation or an approved reply flow — it is not fully automatic from this dashboard alone.

## Stack

Next.js 14 (App Router) + React 18 + TypeScript. No database — a JSON file store (`src/lib/store.ts`, seeded in `src/lib/seed.ts`). No secrets in the code.
