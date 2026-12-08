import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.goog",
  "169.254.169.254",
  "instance-data",
  "0.0.0.0",
  "::1",
  "::",
]);

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
  if (a === 192 && b === 168) return true; // RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIpv6(raw: string): boolean {
  const lower = raw.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    lower === "::1" ||
    lower === "::" ||
    lower.startsWith("fe80:") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("ff")
  ) {
    return true;
  }
  const mapped = lower.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped?.[1]) return isPrivateIpv4(mapped[1]);
  return false;
}

export function isBlockedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, "");
  const kind = net.isIP(clean);
  if (kind === 4) return isPrivateIpv4(clean);
  if (kind === 6) return isPrivateIpv6(clean);
  return false;
}

export function normalizeAndValidatePublicUrl(rawInput: string): URL {
  const trimmed = rawInput.trim().replace(/^["'<(\s]+|["'>)\s]+$/g, "");
  if (!trimmed || trimmed.length > 2048) {
    throw new Error("Please enter a valid public store or product URL.");
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error("Invalid URL format. Example: https://yourstore.com/products/hero-item");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only HTTP and HTTPS URLs are permitted.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URLs containing embedded credentials are blocked.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    !host.includes(".") ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost") ||
    host.endsWith(".arpa")
  ) {
    throw new Error("Private, local, or internal hostnames are blocked.");
  }
  if (isBlockedIp(host)) {
    throw new Error("Private or loopback IP addresses are blocked.");
  }
  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    throw new Error("Only standard ports 80 and 443 are permitted.");
  }
  return parsed;
}

export async function assertPublicHostnameDns(hostname: string): Promise<void> {
  const clean = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (net.isIP(clean)) {
    if (isBlockedIp(clean)) {
      throw new Error("Private or loopback IP addresses are blocked.");
    }
    return;
  }
  let records: Array<{ address: string }>;
  try {
    records = await dns.lookup(clean, { all: true, verbatim: true });
  } catch {
    throw new Error(`DNS_ERROR: Could not find domain "${clean}". Double-check the URL spelling and try again.`);
  }
  if (!records || records.length === 0) {
    throw new Error(`DNS_ERROR: Could not resolve domain "${clean}".`);
  }
  for (const r of records) {
    if (isBlockedIp(r.address)) {
      throw new Error("Private or internal IP targets are blocked.");
    }
  }
}

async function readLimitedText(res: Response, maxBytes: number): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    const take = Math.min(value.byteLength, maxBytes - total);
    chunks.push(value.subarray(0, take));
    total += take;
    if (total >= maxBytes) {
      try {
        await reader.cancel();
      } catch {
        // ignore cancel errors
      }
      break;
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

export async function safeFetchPublicHtml(
  rawUrl: string,
  options: { timeoutMs?: number; maxBytes?: number; maxRedirects?: number } = {},
): Promise<{ finalUrl: string; status: number; html: string; contentType: string }> {
  const timeoutMs = options.timeoutMs ?? 12_000;
  const maxBytes = options.maxBytes ?? 1_600_000;
  const maxRedirects = options.maxRedirects ?? 6;

  let current = normalizeAndValidatePublicUrl(rawUrl);

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    await assertPublicHostnameDns(current.hostname);
    let res: Response;
    try {
      res = await fetch(current.toString(), {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9,pt-BR;q=0.8,es;q=0.7",
          "Cache-Control": "no-cache",
          "Upgrade-Insecure-Requests": "1",
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (/abort|timeout/i.test(msg)) {
        throw new Error(`TIMEOUT: ${current.hostname} took too long to respond (${Math.round(timeoutMs / 1000)}s). Try again or use Manual Product Entry.`);
      }
      throw new Error(`FETCH_ERROR: Could not connect to ${current.hostname}. Make sure the site is publicly online over HTTPS.`);
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) break;
      current = normalizeAndValidatePublicUrl(new URL(loc, current).toString());
      continue;
    }

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    const html = await readLimitedText(res, maxBytes);
    return { finalUrl: current.toString(), status: res.status, html, contentType };
  }

  throw new Error("Too many redirects while reading that URL.");
}

export async function safeFetchPublicJson<T = unknown>(
  rawUrl: string,
  options: { timeoutMs?: number; maxBytes?: number; maxRedirects?: number } = {},
): Promise<{ finalUrl: string; status: number; data: T | null }> {
  const timeoutMs = options.timeoutMs ?? 6_500;
  const maxBytes = options.maxBytes ?? 600_000;
  const maxRedirects = options.maxRedirects ?? 4;

  let current = normalizeAndValidatePublicUrl(rawUrl);

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    await assertPublicHostnameDns(current.hostname);
    const res = await fetch(current.toString(), {
      method: "GET",
      redirect: "manual",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "application/json,text/plain,*/*",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return { finalUrl: current.toString(), status: res.status, data: null };
      current = normalizeAndValidatePublicUrl(new URL(loc, current).toString());
      continue;
    }

    if (!res.ok) {
      return { finalUrl: current.toString(), status: res.status, data: null };
    }
    const text = await readLimitedText(res, maxBytes);
    const trimmed = text.trim();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
      return { finalUrl: current.toString(), status: res.status, data: null };
    }
    try {
      return { finalUrl: current.toString(), status: res.status, data: JSON.parse(trimmed) as T };
    } catch {
      return { finalUrl: current.toString(), status: res.status, data: null };
    }
  }
  return { finalUrl: current.toString(), status: 310, data: null };
}
