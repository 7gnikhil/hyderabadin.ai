import type { Connection } from "./types";
import { assertSafeEndpoint } from "./endpoint-guard";
import { redactSecrets } from "./security";

// OpenAI-compatible client. Works for FreeLLMAPI and GitHub Models:
// both speak /v1/chat/completions with a Bearer <redacted>
export async function chatCompletions(
  conn: Connection,
  messages: { role: string; content: string }[],
  modelOverride?: string
): Promise<string> {
  // SSRF guard: the stored endpoint is user-supplied, so it is checked
  // against the allowlist (and DNS) on every use, not just at save time.
  await assertSafeEndpoint(conn.endpoint);
  const endpoint = conn.endpoint.replace(/\/$/, "");
  const res = await fetch(`${endpoint}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${conn.apiKey}`,
    },
    body: JSON.stringify({
      model: modelOverride || conn.model,
      messages,
      temperature: 0.7,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `LLM request failed (${res.status}): ${redactSecrets(text.slice(0, 300), [conn.apiKey])}`,
    );
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new Error("LLM returned no text.");
  return content;
}

export async function testConnection(conn: Connection): Promise<{ ok: boolean; detail: string }> {
  // SSRF guard — see chatCompletions above.
  await assertSafeEndpoint(conn.endpoint);
  const endpoint = conn.endpoint.replace(/\/$/, "");
  // /v1/models is a cheap, read-only check that the key + endpoint work.
  const res = await fetch(`${endpoint}/models`, {
    headers: { Authorization: `Bearer ${conn.apiKey}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return { ok: false, detail: `HTTP ${res.status}: ${redactSecrets(text.slice(0, 200), [conn.apiKey])}` };
  }
  const data = await res.json().catch(() => ({}));
  const count = Array.isArray(data?.data) ? data.data.length : 0;
  return { ok: true, detail: count ? `Connected. ${count} models listed.` : "Connected." };
}
