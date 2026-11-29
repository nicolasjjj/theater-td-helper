// 劇場幫幫｜Cloudflare Worker
// /api/data*    → 劇場幫幫雲端資料庫（Cloudflare D1）。用 Google 登入辨識身分，每個人只讀寫得到自己的資料。
// /api/google/* → Google 登入換取權杖（用戶端密碼只存在 Cloudflare 的 Secret，不會出現在網頁裡）
// /api/v1/*     → 轉送到 Notion 官方 API（只剩「從 Notion 搬資料過來」會用到）
// 其他路徑      → 網頁檔案（dist/）
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/data")) return await data(url, request, env);
      if (url.pathname.startsWith("/api/admin/")) return await admin(url, request, env);
      if (url.pathname.startsWith("/api/google/")) return await google(url, request, env);
      if (url.pathname.startsWith("/api/v1/")) return await notion(url, request);
    } catch (e) {
      return J({ error: "server_error", detail: String(e && e.message || e).slice(0, 300) }, 500);
    }
    return env.ASSETS.fetch(request);
  },
};

const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

// ---------- Notion 轉接（搬家用） ----------
async function notion(url, request) {
  const target = "https://api.notion.com" + url.pathname.slice(4) + url.search;
  const headers = new Headers();
  for (const h of ["authorization", "notion-version", "content-type"]) { const v = request.headers.get(h); if (v) headers.set(h, v); }
  const init = { method: request.method, headers };
  if (!["GET", "HEAD"].includes(request.method)) init.body = await request.text();
  const res = await fetch(target, init);
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") || "application/json", "cache-control": "no-store" } });
}

// ---------- 登入憑證：Worker 自己簽發（用 Google 用戶端密碼衍生的金鑰簽章），30 天有效 ----------
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const ub64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const enc = new TextEncoder();
let keyP = null;
function hmacKey(env) {
  if (!keyP) keyP = crypto.subtle.importKey("raw", enc.encode("tdh-session:" + (env.SESSION_KEY || env.GOOGLE_CLIENT_SECRET || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return keyP;
}
async function sign(env, payload) {
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(body));
  return body + "." + b64u(sig);
}
async function verify(env, tok) {
  const [body, sig] = String(tok || "").split(".");
  if (!body || !sig) return null;
  let ok = false;
  try { ok = await crypto.subtle.verify("HMAC", await hmacKey(env), ub64u(sig), enc.encode(body)); } catch (e) { return null; }
  if (!ok) return null;
  try { const p = JSON.parse(new TextDecoder().decode(ub64u(body))); return p.exp > Date.now() && p.sub ? p : null; } catch (e) { return null; }
}
const SESSION_DAYS = 30;

// ---------- Google 登入 ----------
async function google(url, request, env) {
  const id = env.GOOGLE_CLIENT_ID, secret = env.GOOGLE_CLIENT_SECRET;
  if (url.pathname === "/api/google/config") return J({ clientId: id || "", ready: !!(id && secret), cloud: !!env.DB });
  if (request.method !== "POST") return J({ error: "method" }, 405);
  if (!id || !secret) return J({ error: "not_configured" }, 503);
  const body = await request.json().catch(() => ({}));
  const form = new URLSearchParams({ client_id: id, client_secret: secret });
  if (url.pathname === "/api/google/token") {
    const ru = String(body.redirect_uri || "");
    if (new URL(ru).origin !== url.origin) return J({ error: "bad_redirect" }, 400);
    form.set("grant_type", "authorization_code"); form.set("code", String(body.code || "")); form.set("redirect_uri", ru);
  } else if (url.pathname === "/api/google/refresh") {
    form.set("grant_type", "refresh_token"); form.set("refresh_token", String(body.refresh_token || ""));
  } else return J({ error: "not_found" }, 404);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return J({ error: j.error || "token_failed", detail: j.error_description || "" }, r.status === 400 ? 401 : 502);
  // 身分：id_token 直接來自 Google 的權杖端點（伺服器對伺服器），可以信任；沒有的話問 Google 使用者資訊
  let p = {};
  if (j.id_token) { try { p = JSON.parse(new TextDecoder().decode(ub64u(j.id_token.split(".")[1]))); } catch (e) {} }
  if (!p.sub && j.access_token) {
    const u = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: "Bearer " + j.access_token } });
    if (u.ok) p = await u.json().catch(() => ({}));
  }
  const out = { access_token: j.access_token, expires_in: j.expires_in, refresh_token: j.refresh_token || "", email: p.email || "", name: p.name || "", picture: p.picture || "", scope: j.scope || "" };
  if (p.sub) {
    const exp = Date.now() + SESSION_DAYS * 864e5;
    out.session = await sign(env, { sub: String(p.sub), email: p.email || "", exp });
    out.session_exp = exp;
    out.uid = String(p.sub);
    if (env.DB) { try { await init(env); await env.DB.prepare("INSERT INTO users(uid,email,name,created,seen) VALUES(?1,?2,?3,?4,?4) ON CONFLICT(uid) DO UPDATE SET email=?2,name=?3,seen=?4").bind(out.uid, out.email, out.name, Date.now()).run(); } catch (e) {} }
  }
  return J(out);
}

// ---------- 雲端資料庫 ----------
let ready = null;
function init(env) {
  if (!ready) ready = env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS records (uid TEXT NOT NULL, id TEXT NOT NULL, kind TEXT NOT NULL, v TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (uid, id))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS prefs (uid TEXT PRIMARY KEY, v TEXT NOT NULL, updated INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS users (uid TEXT PRIMARY KEY, email TEXT, name TEXT, created INTEGER, seen INTEGER)"),
  ]).then(async () => {
    // 後來加的欄位：開啟次數、裝置（已經有就略過）
    for (const c of ["opens INTEGER DEFAULT 0", "dev TEXT"]) { try { await env.DB.prepare("ALTER TABLE users ADD COLUMN " + c).run(); } catch (e) {} }
  }).catch(e => { ready = null; throw e; });
  return ready;
}
const KINDS = ["cases", "crew", "venue", "troupe"];
const isId = (s) => /^[0-9a-f]{32}$/.test(String(s || ""));
const MAX_REC = 200000, MAX_OPS = 500;

async function data(url, request, env) {
  if (!env.DB) return J({ error: "no_database", detail: "雲端資料庫還沒接上" }, 503);
  const m = /^Bearer (.+)$/.exec(request.headers.get("authorization") || "");
  const who = m && await verify(env, m[1]);
  if (!who) return J({ error: "login" }, 401);
  const uid = who.sub;
  await init(env);
  const path = url.pathname.replace(/\/+$/, "");

  if (path === "/api/data" && request.method === "GET") {
    // 記錄「最後使用時間」：每次打開 App 都會讀一次資料
    try { await env.DB.prepare("INSERT INTO users(uid,email,created,seen,opens,dev) VALUES(?1,?2,?3,?3,1,?4) ON CONFLICT(uid) DO UPDATE SET seen=?3, opens=COALESCE(users.opens,0)+1, dev=?4").bind(uid, who.email || "", Date.now(), devOf(request)).run(); } catch (e) {}
    const [recs, pf] = await env.DB.batch([
      env.DB.prepare("SELECT id, kind, v FROM records WHERE uid = ?1").bind(uid),
      env.DB.prepare("SELECT v FROM prefs WHERE uid = ?1").bind(uid),
    ]);
    const records = (recs.results || []).map(r => { let v = {}; try { v = JSON.parse(r.v); } catch (e) {} return { id: r.id, kind: r.kind, v }; });
    let prefs = null; try { prefs = pf.results && pf.results[0] ? JSON.parse(pf.results[0].v) : null; } catch (e) {}
    return J({ records, prefs, at: Date.now() });
  }
  if (request.method !== "POST") return J({ error: "method" }, 405);
  const raw = await request.text();
  if (raw.length > 4e6) return J({ error: "too_large" }, 413);
  let body; try { body = JSON.parse(raw); } catch (e) { return J({ error: "bad_json" }, 400); }

  if (path === "/api/data/prefs") {
    const v = JSON.stringify(body.prefs || {}).slice(0, 20000);
    await env.DB.prepare("INSERT INTO prefs(uid,v,updated) VALUES(?1,?2,?3) ON CONFLICT(uid) DO UPDATE SET v=?2, updated=?3").bind(uid, v, Date.now()).run();
    return J({ ok: true });
  }
  if (path === "/api/data/ops") {
    // ops: [{op:"put", kind, id, v:{欄位:值}}]（只更新給的欄位）、{op:"set", ...}（整筆取代）、{op:"del", id}
    const ops = Array.isArray(body.ops) ? body.ops : [];
    if (ops.length > MAX_OPS) return J({ error: "too_many" }, 413);
    const now = Date.now(), st = [];
    for (const o of ops) {
      if (!isId(o.id)) return J({ error: "bad_id" }, 400);
      if (o.op === "del") { st.push(env.DB.prepare("DELETE FROM records WHERE uid = ?1 AND id = ?2").bind(uid, o.id)); continue; }
      if (!KINDS.includes(o.kind) || !o.v || typeof o.v !== "object" || Array.isArray(o.v)) return J({ error: "bad_op" }, 400);
      const v = JSON.stringify(o.v);
      if (v.length > MAX_REC) return J({ error: "record_too_large" }, 413);
      if (o.op === "set") st.push(env.DB.prepare("INSERT INTO records(uid,id,kind,v,updated) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(uid,id) DO UPDATE SET kind=?3, v=?4, updated=?5").bind(uid, o.id, o.kind, v, now));
      else if (o.op === "put") st.push(env.DB.prepare("INSERT INTO records(uid,id,kind,v,updated) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(uid,id) DO UPDATE SET v=json_patch(records.v, ?4), updated=?5").bind(uid, o.id, o.kind, v, now));
      else return J({ error: "bad_op" }, 400);
    }
    if (st.length) await env.DB.batch(st);
    return J({ ok: true, n: st.length });
  }
  return J({ error: "not_found" }, 404);
}

function devOf(request) {
  const ua = request.headers.get("user-agent") || "";
  return /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "其他";
}

// ---------- 管理者儀表板：只有 Cloudflare 秘密變數 ADMINS 裡列出的帳號能看 ----------
async function admin(url, request, env) {
  if (!env.DB) return J({ error: "no_database" }, 503);
  const m = /^Bearer (.+)$/.exec(request.headers.get("authorization") || "");
  const who = m && await verify(env, m[1]);
  if (!who) return J({ error: "login" }, 401);
  const admins = String(env.ADMINS || "").toLowerCase().split(/[,\s]+/).filter(Boolean);
  if (!admins.length) return J({ error: "no_admins" }, 403);
  if (!admins.includes(String(who.email || "").toLowerCase())) return J({ error: "forbidden" }, 403);
  await init(env);
  if (url.pathname.replace(/\/+$/, "") !== "/api/admin/stats") return J({ error: "not_found" }, 404);
  const [us, pf, rc] = await env.DB.batch([
    env.DB.prepare("SELECT uid, email, name, created, seen, opens, dev FROM users"),
    env.DB.prepare("SELECT uid, v, updated FROM prefs"),
    env.DB.prepare("SELECT uid, kind, COUNT(*) AS n, SUM(CASE WHEN v LIKE '%【測試】%' THEN 1 ELSE 0 END) AS t, MAX(updated) AS last FROM records GROUP BY uid, kind"),
  ]);
  const map = {};
  const get = (uid) => map[uid] || (map[uid] = { uid, counts: {}, test: 0, lastEdit: 0 });
  for (const u of us.results || []) Object.assign(get(u.uid), { email: u.email || "", gname: u.name || "", created: u.created || 0, seen: u.seen || 0, opens: u.opens || 0, dev: u.dev || "" });
  for (const p of pf.results || []) {
    let v = {}; try { v = JSON.parse(p.v); } catch (e) {}
    Object.assign(get(p.uid), { tdName: v.tdName || "", role: v.role || "", team: v.team || "", use: v.use || "", calOn: !!v.calOn, prefsAt: p.updated || 0 });
  }
  for (const r of rc.results || []) {
    const o = get(r.uid); o.counts[r.kind] = (r.n || 0) - (r.t || 0); o.test += r.t || 0; o.lastEdit = Math.max(o.lastEdit, r.last || 0);
  }
  const users = Object.values(map).map(o => Object.assign(o, { last: Math.max(o.seen || 0, o.lastEdit || 0, o.prefsAt || 0) }));
  return J({ users, at: Date.now() });
}
