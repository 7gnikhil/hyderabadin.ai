// SSRF guard for the external-AI endpoints (FreeLLMAPI / GitHub Models).
//
// The stored connection endpoint is a user-supplied URL that the server
// fetches with the stored API key in the Authorization header. Without a
// guard, anyone who can save a connection could point the server at an
// internal address (localhost services, the 169.254.169.254 cloud metadata
// endpoint) and read the response back through the test/pull error text.
//
// Rules:
// 1. Only these hosts are ever fetched: models.github.ai, plus the host of
//    the FREELLMAPI_URL env var when the user configured one. Everything
//    else is rejected at save time and at fetch time.
// 2. No embedded credentials in the URL, http(s) only, and only the
//    expected port for that host.
// 3. The hostname is resolved with DNS and every resolved address must be
//    a public IP — this stops DNS-rebinding to a private address.
//    (Localhost FreeLLMAPI cannot work from the hosted Render service
//    anyway — it runs on the user's own PC — so nothing legitimate is lost.)
// Fail closed: any doubt rejects the endpoint.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

function configuredFreellmapi(): { host: string; port: number } | null {
  const raw = process.env.FREELLMAPI_URL;
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return {
      host: u.hostname.toLowerCase(),
      port: u.port ? Number(u.port) : u.protocol === "https:" ? 443 : 80,
    };
  } catch {
    return null;
  }
}

function allowedHosts(): Map<string, number> {
  const map = new Map<string, number>();
  map.set("models.github.ai", 443);
  const free = configuredFreellmapi();
  if (free) map.set(free.host, free.port);
  return map;
}

function ipv4ToParts(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return nums;
}

function isPublicIp(ip: string): boolean {
  // Unwrap IPv4-mapped IPv6 (::ffff:1.2.3.4).
  if (ip.startsWith("::ffff:")) ip = ip.slice("::ffff:".length);
  if (isIP(ip) === 6) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return false;
    if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) return false; // fe80::/10 link-local
    if (lower.startsWith("fc") || lower.startsWith("fd")) return false; // fc00::/7 unique-local
    if (lower.startsWith("ff")) return false; // multicast
    return true;
  }
  if (isIP(ip) !== 4) return false;
  const p = ipv4ToParts(ip);
  if (!p) return false;
  const [a, b] = p;
  if (a === 0) return false; // 0.0.0.0/8
  if (a === 10) return false; // 10/8
  if (a === 100 && b >= 64 && b <= 127) return false; // 100.64/10 CGNAT
  if (a === 127) return false; // 127/8 loopback
  if (a === 169 && b === 254) return false; // 169.254/16 link-local (cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return false; // 172.16/12
  if (a === 192 && b === 0) return false; // 192.0.0.0/24 (incl. 192.0.2.0/24 TEST-NET)
  if (a === 192 && b === 168) return false; // 192.168/16
  if (a === 198 && (b === 18 || b === 19)) return false; // 198.18/15 benchmarking
  if (a === 198 && b === 51 && p[2] === 100) return false; // 198.51.100/24 TEST-NET-2
  if (a === 203 && b === 0 && p[2] === 113) return false; // 203.0.113/24 TEST-NET-3
  if (a >= 224) return false; // 224/4 multicast + 240/4 reserved
  return true;
}

export async function assertSafeEndpoint(raw: string): Promise<void> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Endpoint must be a valid http(s) URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Endpoint must use http or https.");
  }
  if (url.username || url.password) {
    throw new Error("Endpoints with embedded credentials are not allowed.");
  }
  const host = url.hostname.toLowerCase();
  const allowed = allowedHosts();
  const expectedPort = allowed.get(host);
  if (expectedPort === undefined) {
    throw new Error(
      `Endpoint host '${host}' is not allowed. Only models.github.ai and your configured FreeLLMAPI host may be used.`,
    );
  }
  const port = url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80;
  if (port !== expectedPort) {
    throw new Error(`Port ${port} is not allowed for host '${host}'.`);
  }
  let addresses: string[];
  try {
    addresses = (await lookup(host, { all: true })).map((a) => a.address);
  } catch {
    throw new Error(`Could not resolve endpoint host '${host}'.`);
  }
  if (addresses.length === 0) throw new Error(`Could not resolve endpoint host '${host}'.`);
  for (const addr of addresses) {
    if (!isPublicIp(addr)) {
      throw new Error(`Endpoint host '${host}' resolves to a non-public address.`);
    }
  }
}
