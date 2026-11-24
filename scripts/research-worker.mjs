// Background worker for Render (see render.yaml).
// Calls GET /api/research on the web service once an hour.
// Usage:  npm run worker          — run now, then every hour
//         node scripts/research-worker.mjs --once   — run once and exit
//
// APP_URL: base URL of the web service, e.g. https://trendpix-ai.onrender.com
//   Render sets it from the web service (host only, no scheme — handled below).
//   Locally it defaults to http://localhost:3000.
// RESEARCH_INTERVAL_MS: milliseconds between runs (default 3600000 = 1 hour).

function baseUrl() {
  const raw = (process.env.APP_URL || "http://localhost:3000").trim();
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw.replace(/\/$/, "");
  return `https://${raw.replace(/\/$/, "")}`;
}

async function runOnce() {
  const url = `${baseUrl()}/api/research`;
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  console.log(
    `[${new Date().toISOString()}] research ${res.status} ${url} — reportCreated=${data.reportCreated ?? "?"}`
  );
  if (!res.ok) throw new Error(`research failed: HTTP ${res.status}`);
}

const once = process.argv.includes("--once");
const intervalMs = Number(process.env.RESEARCH_INTERVAL_MS || "3600000") || 3600000;

try {
  await runOnce();
} catch (err) {
  console.error(err);
  if (once) process.exit(1);
}
if (!once) {
  console.log(`Research worker running — next run in ${intervalMs / 60000} min.`);
  setInterval(() => runOnce().catch((err) => console.error(err)), intervalMs);
}
