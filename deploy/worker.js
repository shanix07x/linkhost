/**
 * LinkHost TG Cloud — Cloudflare Worker Backend
 * =====================================================================
 * SETUP (Cloudflare Dashboard -> Worker -> Settings):
 *   1. KV Namespace Binding : SITES_KV
 *   2. Secret               : BOT_TOKEN   (from @BotFather)
 *   3. Variable / Secret    : CHAT_ID     (e.g. -1005962222415)
 *   4. Variable             : ALLOWED_ORIGIN (your Vercel URL, e.g. https://my-site.vercel.app)
 *
 * TELEGRAM API ENDPOINTS:
 *   Upload   : https://api.telegram.org/bot${BOT_TOKEN}/sendDocument
 *   Get File : https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${fileId}
 *   Download : https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}
 * =====================================================================
 */

const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "login",
  "signup",
  "dashboard",
  "assets",
]);

const MAX_CHUNK_BYTES = 18 * 1024 * 1024; // 18 MB max per chunk
const MAX_CHUNKS_PER_SITE = 100;
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PBKDF2_ITERATIONS = 100000;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const isPublic = path === "/" || path === "/check" || path === "/site";
    const cors = isPublic ? publicCors() : authCors(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      // Health check
      if (path === "/" && request.method === "GET") {
        return json({ ok: true, service: "LinkHost TG Cloud" }, 200, cors);
      }

      // Public routes
      if (path === "/check" && request.method === "GET") {
        return await checkSlug(url, env, cors);
      }
      if (path === "/site" && request.method === "GET") {
        return await serveSite(url, env, cors);
      }

      // Auth routes
      if (path === "/signup" && request.method === "POST") {
        return await signup(request, env, cors);
      }
      if (path === "/login" && request.method === "POST") {
        return await login(request, env, cors);
      }
      if (path === "/logout" && request.method === "POST") {
        return await logout(request, env, cors);
      }
      if (path === "/me" && request.method === "GET") {
        return await getCurrentUser(request, env, cors);
      }

      // Protected hosting routes
      if (path === "/upload-chunk" && request.method === "POST") {
        return await uploadChunk(request, env, cors);
      }
      if (path === "/deploy" && request.method === "POST") {
        return await deploySite(request, env, cors);
      }
      if (path === "/update" && request.method === "POST") {
        return await updateSite(request, env, cors);
      }
      if (path === "/delete" && (request.method === "POST" || request.method === "DELETE")) {
        return await deleteSite(request, env, cors);
      }

      return json({ ok: false, error: "Route not found." }, 404, cors);
    } catch (err) {
      return json(
        { ok: false, error: err?.message || "Server error." },
        500,
        cors
      );
    }
  },
};

/* ---------------- CORS & JSON Helpers ---------------- */

function publicCors() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Expose-Headers": "X-LinkHost-Type, X-LinkHost-Updated, X-LinkHost-Size",
  };
}

function authCors(request, env) {
  const rawOrigin = request.headers.get("Origin") || "";
  const origin = rawOrigin.trim().toLowerCase().replace(/\/+$/, "");
  const allowedList = String(env.ALLOWED_ORIGIN || "")
    .split(",")
    .map((s) => s.trim().toLowerCase().replace(/\/+$/, ""))
    .filter(Boolean);

  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
  };

  if (rawOrigin && allowedList.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = rawOrigin;
  }
  return headers;
}

function json(data, status = 200, cors = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...cors,
    },
  });
}

/* ---------------- Validation ---------------- */

const cleanUser = (raw) => String(raw || "").trim().toLowerCase();
const cleanSlug = (raw) => String(raw || "").trim().toLowerCase();
const validUser = (u) => /^[a-z0-9_]{3,32}$/.test(u);

function validateSlug(slug) {
  if (!slug || slug.length < 2 || slug.length > 50) {
    return { valid: false, message: "Name must be 2-50 characters." };
  }
  if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(slug)) {
    return { valid: false, message: "Use lowercase letters, numbers, and hyphens only." };
  }
  if (RESERVED_SLUGS.has(slug)) {
    return { valid: false, message: "Name not available" };
  }
  return { valid: true };
}

function validFileIds(fileIds) {
  return (
    Array.isArray(fileIds) &&
    fileIds.length > 0 &&
    fileIds.length <= MAX_CHUNKS_PER_SITE &&
    fileIds.every((id) => typeof id === "string" && id.trim().length > 5 && id.length < 256)
  );
}

/* ---------------- Crypto & Sessions ---------------- */

const toHex = (bytes) =>
  Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");

const fromHex = (hex) => {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hashPassword(password, saltHex, iterations = PBKDF2_ITERATIONS) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: fromHex(saltHex), iterations, hash: "SHA-256" },
    key,
    256
  );
  return toHex(new Uint8Array(bits));
}

async function sha256(str) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return toHex(new Uint8Array(digest));
}

async function issueSession(username, env) {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const token = toHex(bytes);
  const key = `session:${await sha256(token)}`;
  await env.SITES_KV.put(key, JSON.stringify({ username }), {
    expirationTtl: SESSION_TTL_SECONDS,
  });
  return token;
}

async function requireAuth(request, env) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  if (token.length < 32) return null;

  const tokenHash = await sha256(token);
  const session = await env.SITES_KV.get(`session:${tokenHash}`, "json");
  if (!session?.username) return null;

  const user = await env.SITES_KV.get(`user:${session.username}`, "json");
  if (!user) return null;

  return { username: session.username, user, tokenHash };
}

/* ---------------- Telegram Bot API ---------------- */

function getTelegramConfig(env) {
  if (!env.BOT_TOKEN || !env.CHAT_ID) {
    throw new Error("Configure BOT_TOKEN and CHAT_ID in Cloudflare Worker settings.");
  }
  return { botToken: env.BOT_TOKEN, chatId: env.CHAT_ID };
}

async function sendToTelegram(buffer, filename, env) {
  const { botToken, chatId } = getTelegramConfig(env);
  const safeName = String(filename || "site.bin").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);

  const form = new FormData();
  form.append("chat_id", chatId);
  form.append("document", new Blob([buffer], { type: "application/octet-stream" }), safeName);

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendDocument`, {
    method: "POST",
    body: form,
  });
  const data = await res.json();

  if (!res.ok || !data?.ok || !data?.result?.document?.file_id) {
    throw new Error(data?.description || "Telegram upload failed.");
  }
  return data.result.document.file_id;
}

async function fetchFromTelegram(fileId, env) {
  const { botToken } = getTelegramConfig(env);

  const infoRes = await fetch(
    `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`
  );
  const info = await infoRes.json();
  if (!infoRes.ok || !info?.ok || !info?.result?.file_path) {
    throw new Error("Could not find file on Telegram storage.");
  }

  const fileRes = await fetch(
    `https://api.telegram.org/file/bot${botToken}/${info.result.file_path}`
  );
  if (!fileRes.ok) {
    throw new Error("Could not download file chunk from Telegram.");
  }
  return new Uint8Array(await fileRes.arrayBuffer());
}

/* ---------------- Route Handlers ---------------- */

async function listSites(slugs, env) {
  const out = [];
  for (const slug of Array.isArray(slugs) ? slugs : []) {
    const meta = await env.SITES_KV.get(`site:${slug}`, "json");
    if (meta) {
      out.push({
        slug,
        type: meta.type,
        chunks: meta.fileIds?.length || 1,
        totalSize: meta.totalSize || 0,
        updatedAt: meta.updatedAt,
      });
    }
  }
  return out;
}

async function signup(request, env, cors) {
  const body = await request.json().catch(() => null);
  const username = cleanUser(body?.username);
  const password = String(body?.password || "");

  if (!validUser(username)) {
    return json({ ok: false, error: "Username must be 3-32 letters, numbers, or underscores." }, 400, cors);
  }
  if (password.length < 4) {
    return json({ ok: false, error: "Password must be at least 4 characters." }, 400, cors);
  }
  if (await env.SITES_KV.get(`user:${username}`)) {
    return json({ ok: false, error: "Username is already taken." }, 409, cors);
  }

  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const salt = toHex(saltBytes);
  const passwordHash = await hashPassword(password, salt);

  await env.SITES_KV.put(
    `user:${username}`,
    JSON.stringify({ passwordHash, salt, iterations: PBKDF2_ITERATIONS, sites: [], createdAt: new Date().toISOString() })
  );

  const token = await issueSession(username, env);
  return json({ ok: true, username, token, sites: [] }, 201, cors);
}

async function login(request, env, cors) {
  const body = await request.json().catch(() => null);
  const username = cleanUser(body?.username);
  const password = String(body?.password || "");

  const user = await env.SITES_KV.get(`user:${username}`, "json");
  if (!user) return json({ ok: false, error: "Invalid username or password." }, 401, cors);

  const hash = await hashPassword(password, user.salt, user.iterations || PBKDF2_ITERATIONS);
  if (!safeEqual(hash, user.passwordHash)) {
    return json({ ok: false, error: "Invalid username or password." }, 401, cors);
  }

  const token = await issueSession(username, env);
  const sites = await listSites(user.sites, env);
  return json({ ok: true, username, token, sites }, 200, cors);
}

async function logout(request, env, cors) {
  const auth = await requireAuth(request, env);
  if (auth) await env.SITES_KV.delete(`session:${auth.tokenHash}`);
  return json({ ok: true }, 200, cors);
}

async function getCurrentUser(request, env, cors) {
  const auth = await requireAuth(request, env);
  if (!auth) return json({ ok: false, error: "Unauthorized." }, 401, cors);
  const sites = await listSites(auth.user.sites, env);
  return json({ ok: true, username: auth.username, sites }, 200, cors);
}

async function checkSlug(url, env, cors) {
  const slug = cleanSlug(url.searchParams.get("name"));
  const check = validateSlug(slug);
  if (!check.valid) return json({ available: false, message: check.message }, 200, cors);

  const exists = await env.SITES_KV.get(`site:${slug}`);
  return exists
    ? json({ available: false, message: "Name not available" }, 200, cors)
    : json({ available: true, message: "Name is available" }, 200, cors);
}

async function uploadChunk(request, env, cors) {
  const auth = await requireAuth(request, env);
  if (!auth) return json({ ok: false, error: "Please sign in first." }, 401, cors);

  let buffer;
  let filename = "chunk.bin";
  const contentType = request.headers.get("Content-Type") || "";

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") {
      return json({ ok: false, error: "No file uploaded." }, 400, cors);
    }
    filename = String(form.get("filename") || file.name || "chunk.bin");
    buffer = await file.arrayBuffer();
  } else {
    filename = request.headers.get("X-Chunk-Name") || "chunk.bin";
    buffer = await request.arrayBuffer();
  }

  if (!buffer?.byteLength) return json({ ok: false, error: "Chunk is empty." }, 400, cors);
  if (buffer.byteLength > MAX_CHUNK_BYTES) {
    return json({ ok: false, error: "Chunk exceeds 18 MB limit." }, 413, cors);
  }

  const fileId = await sendToTelegram(buffer, filename, env);
  return json({ ok: true, fileId, size: buffer.byteLength }, 200, cors);
}

async function deploySite(request, env, cors) {
  const auth = await requireAuth(request, env);
  if (!auth) return json({ ok: false, error: "Please sign in first." }, 401, cors);

  const body = await request.json().catch(() => null);
  const slug = cleanSlug(body?.slug);
  const type = body?.type === "zip" ? "zip" : body?.type === "html" ? "html" : null;
  const totalSize = Math.max(0, Number(body?.totalSize || 0) || 0);

  const check = validateSlug(slug);
  if (!check.valid) return json({ ok: false, error: check.message }, 400, cors);
  if (!type || !validFileIds(body?.fileIds)) {
    return json({ ok: false, error: "Invalid site files." }, 400, cors);
  }
  if (await env.SITES_KV.get(`site:${slug}`)) {
    return json({ ok: false, error: "Name not available" }, 409, cors);
  }

  const now = new Date().toISOString();
  await env.SITES_KV.put(
    `site:${slug}`,
    JSON.stringify({ fileIds: body.fileIds, type, owner: auth.username, totalSize, createdAt: now, updatedAt: now })
  );

  const nextSites = Array.isArray(auth.user.sites) ? [...auth.user.sites] : [];
  if (!nextSites.includes(slug)) nextSites.unshift(slug);
  auth.user.sites = nextSites;
  await env.SITES_KV.put(`user:${auth.username}`, JSON.stringify(auth.user));

  return json({ ok: true, slug, sites: await listSites(nextSites, env) }, 201, cors);
}

async function updateSite(request, env, cors) {
  const auth = await requireAuth(request, env);
  if (!auth) return json({ ok: false, error: "Please sign in first." }, 401, cors);

  const body = await request.json().catch(() => null);
  const slug = cleanSlug(body?.slug);
  const type = body?.type === "zip" ? "zip" : body?.type === "html" ? "html" : null;
  const totalSize = Math.max(0, Number(body?.totalSize || 0) || 0);

  const existing = await env.SITES_KV.get(`site:${slug}`, "json");
  if (!existing) return json({ ok: false, error: "Site not found." }, 404, cors);
  if (existing.owner !== auth.username) return json({ ok: false, error: "Forbidden." }, 403, cors);
  if (!type || !validFileIds(body?.fileIds)) {
    return json({ ok: false, error: "Invalid site files." }, 400, cors);
  }

  await env.SITES_KV.put(
    `site:${slug}`,
    JSON.stringify({ ...existing, fileIds: body.fileIds, type, totalSize, updatedAt: new Date().toISOString() })
  );

  return json({ ok: true, slug, sites: await listSites(auth.user.sites, env) }, 200, cors);
}

async function deleteSite(request, env, cors) {
  const auth = await requireAuth(request, env);
  if (!auth) return json({ ok: false, error: "Please sign in first." }, 401, cors);

  const body = await request.json().catch(() => null);
  const slug = cleanSlug(body?.slug);
  const existing = await env.SITES_KV.get(`site:${slug}`, "json");

  if (!existing) return json({ ok: false, error: "Site not found." }, 404, cors);
  if (existing.owner !== auth.username) return json({ ok: false, error: "Forbidden." }, 403, cors);

  await env.SITES_KV.delete(`site:${slug}`);
  const remaining = (auth.user.sites || []).filter((s) => s !== slug);
  auth.user.sites = remaining;
  await env.SITES_KV.put(`user:${auth.username}`, JSON.stringify(auth.user));

  return json({ ok: true, slug, sites: await listSites(remaining, env) }, 200, cors);
}

async function serveSite(url, env, cors) {
  const slug = cleanSlug(url.searchParams.get("name"));
  if (!slug) return json({ ok: false, error: "Missing site name." }, 400, cors);

  const meta = await env.SITES_KV.get(`site:${slug}`, "json");
  if (!meta?.fileIds?.length) return json({ ok: false, error: "Site not found." }, 404, cors);

  const chunks = [];
  let total = 0;
  for (const fileId of meta.fileIds) {
    const part = await fetchFromTelegram(fileId, env);
    chunks.push(part);
    total += part.byteLength;
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const part of chunks) {
    combined.set(part, offset);
    offset += part.byteLength;
  }

  const isZip = meta.type === "zip";
  return new Response(combined, {
    status: 200,
    headers: {
      "Content-Type": isZip ? "application/zip" : "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
      "X-LinkHost-Type": isZip ? "zip" : "html",
      "X-LinkHost-Updated": meta.updatedAt || "",
      "X-LinkHost-Size": String(total),
      ...cors,
    },
  });
}
