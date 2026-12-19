export interface Env {
  ASSETS: Fetcher;
  PANEL_URL: string;
  SERVER_ID: string;
  PTERODACTYL_API_KEY: string;
  ADMIN_PASSWORD: string;
  SESSION_SECRET: string;
}

const COOKIE = "__Host-wildmc_session";
const SESSION_SECONDS = 8 * 60 * 60;

function json(data: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}
function safeEqual(a: string, b: string) {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) diff |= (left[i] || 0) ^ (right[i] || 0);
  return diff === 0;
}
function b64url(bytes: Uint8Array) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string) {
  const raw = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
async function sign(value: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value))));
}
async function issueSession(env: Env) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })));
  return payload + "." + await sign(payload, env.SESSION_SECRET);
}
async function validSession(request: Request, env: Env) {
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.split(";").map(v => v.trim()).find(v => v.startsWith(COOKIE + "="));
  if (!match) return false;
  const token = match.slice(COOKIE.length + 1);
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeEqual(signature, await sign(payload, env.SESSION_SECRET))) return false;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    return Number(data.exp) > Math.floor(Date.now() / 1000);
  } catch { return false; }
}
function cookie(value: string, maxAge: number) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
function sameOrigin(request: Request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}
async function ptero(env: Env, path: string, method = "GET", body?: unknown) {
  const base = env.PANEL_URL.replace(/\/+$/, "");
  const response = await fetch(base + path, {
    method,
    headers: {
      Authorization: "Bearer " + env.PTERODACTYL_API_KEY,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error("TitanNode API returned HTTP " + response.status);
  return raw ? JSON.parse(raw) : {};
}
function bytesToGb(value: unknown) {
  const n = Number(value || 0);
  return Math.round((n / 1073741824) * 10) / 10;
}
async function handleApi(request: Request, env: Env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "allow": "GET,POST,OPTIONS" } });

  if (path === "/api/login" && request.method === "POST") {
    if (!sameOrigin(request)) return json({ error: "Invalid origin." }, 403);
    const body = await request.json().catch(() => ({})) as { password?: string };
    if (!body.password || !safeEqual(body.password, env.ADMIN_PASSWORD)) return json({ error: "Incorrect password." }, 401);
    const token = await issueSession(env);
    return json({ ok: true }, 200, { "set-cookie": cookie(token, SESSION_SECONDS) });
  }
  if (path === "/api/logout" && request.method === "POST") {
    return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  }
  if (path === "/api/session" && request.method === "GET") {
    return json({ authenticated: await validSession(request, env) });
  }
  if (!await validSession(request, env)) return json({ error: "Authentication required." }, 401);
  if (!sameOrigin(request)) return json({ error: "Invalid origin." }, 403);

  try {
    const id = encodeURIComponent(env.SERVER_ID);
    if (path === "/api/servers/summary" && request.method === "GET") {
      const [server, resource] = await Promise.all([
        ptero(env, "/api/client/servers/" + id),
        ptero(env, "/api/client/servers/" + id + "/resources"),
      ]);
      const a = server.attributes || {};
      const r = resource.attributes || {};
      const limits = a.limits || {};
      const allocation = a.relationships?.allocations?.data?.find((x: any) => x.attributes?.is_default)?.attributes
        || a.relationships?.allocations?.data?.[0]?.attributes || {};
      return json({
        identifier: env.SERVER_ID,
        name: a.name || "WILDMC",
        node: a.node || "TitanNode",
        status: r.current_state || "offline",
        ip: [allocation.ip_alias || allocation.ip, allocation.port].filter(Boolean).join(":") || "Address unavailable",
        players: null,
        playerLimit: null,
        cpu: Math.round(Number(r.resources?.cpu_absolute || 0)),
        memory: bytesToGb(r.resources?.memory_bytes),
        memoryLimit: Number(limits.memory || 0) / 1024,
        disk: bytesToGb(r.resources?.disk_bytes),
        diskLimit: Number(limits.disk || 0) / 1024,
        uptime: "Live",
      });
    }
    if (path === "/api/servers/power" && request.method === "POST") {
      const body = await request.json().catch(() => ({})) as { signal?: string };
      if (!["start", "stop", "restart"].includes(body.signal || "")) return json({ error: "Invalid power action." }, 400);
      await ptero(env, "/api/client/servers/" + id + "/power", "POST", { signal: body.signal });
      return json({ ok: true });
    }
    if (path === "/api/console-ticket" && request.method === "GET") {
      const result = await ptero(env, "/api/client/servers/" + id + "/websocket");
      return json(result.data?.attributes || {});
    }
    if (path === "/api/files" && request.method === "GET") {
      const directory = url.searchParams.get("directory") || "/";
      const result = await ptero(env, "/api/client/servers/" + id + "/files/list?directory=" + encodeURIComponent(directory));
      return json(result.data || []);
    }
    if (path === "/api/backups" && request.method === "GET") {
      const result = await ptero(env, "/api/client/servers/" + id + "/backups");
      return json(result.data || []);
    }
    if (path === "/api/backups" && request.method === "POST") {
      const body = await request.json().catch(() => ({})) as { name?: string };
      const result = await ptero(env, "/api/client/servers/" + id + "/backups", "POST", { name: body.name || "WILDMC backup" });
      return json(result.attributes || result, 201);
    }
    return json({ error: "API route not found." }, 404);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected panel error." }, 502);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return handleApi(request, env);
    return env.ASSETS.fetch(request);
  },
};
