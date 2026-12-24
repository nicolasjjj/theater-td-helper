// 劇場幫幫｜Cloudflare Worker
// /api/data*    → 劇場幫幫雲端資料庫（Cloudflare D1）。用 Google 登入辨識身分，每個人只讀寫得到自己的資料。
// /api/google/* → Google 登入換取權杖（用戶端密碼只存在 Cloudflare 的 Secret，不會出現在網頁裡）
// /api/v1/*     → 轉送到 Notion 官方 API（只剩「從 Notion 搬資料過來」會用到）
// /api/forms    → 表單範本：只存製作表單的題目和代號（給一鍵填表用），不含任何人的填答或個資
// /api/form     → 讀 Google 表單的題目（只讀公開的題目，不會經手任何填寫內容）
// /api/feedback → 回報問題、許願：文字＋截圖／螢幕錄影（存在 D1）；收件匣只有 ADMINS（和冠佑）看得到
// /api/receipt  → 拍發票／收據，用 AI 讀出日期、廠商、金額…（只開放給 RECEIPT_USERS 或 ADMINS 裡的帳號）
// 其他路徑      → 網頁檔案（dist/）
// 短網址：放在社群上的連結，自動加上來源標記（utm），使用分析就分得出大家從哪裡來
const SHORT = { ig: "instagram", th: "threads", fb: "facebook", dc: "discord", line: "line" };
import { ics } from "./ics.js";
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const sk = url.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
    if (SHORT[sk]) {
      const to = new URL("/", url.origin);
      to.searchParams.set("utm_source", SHORT[sk]); to.searchParams.set("utm_medium", "social");
      url.searchParams.forEach((v, k) => to.searchParams.set(k, v));
      return Response.redirect(to.toString(), 302);
    }
    try {
      if (url.pathname === "/api/ics") return await ics(request);
      if (url.pathname.startsWith("/api/data")) return await data(url, request, env);
      if (url.pathname.startsWith("/api/admin/")) return await admin(url, request, env);
      if (url.pathname.startsWith("/api/feedback")) return await feedback(url, request, env);
      if (url.pathname.startsWith("/api/receipt")) return await receipt(url, request, env);
      if (url.pathname === "/api/form") return await formInfo(url);
      if (url.pathname.startsWith("/api/forms")) return await formTpl(url, request, env);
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

// ---------- 支出明細：AI 讀發票／收據（Anthropic API；金鑰只存在 Cloudflare 秘密變數 ANTHROPIC_API_KEY） ----------
const RECEIPT_TYPES = ["電子發票證明聯", "三聯式發票", "收銀機發票", "免用統一發票收據", "電子發票（QR 圖片）", "電子發票（文字表格）"];
async function receipt(url, request, env) {
  const m = /^Bearer (.+)$/.exec(request.headers.get("authorization") || "");
  const who = m && await verify(env, m[1]);
  if (!who) return J({ error: "login" }, 401);
  const allow = String(env.RECEIPT_USERS || env.ADMINS || "").toLowerCase().split(/[,\s]+/).filter(Boolean);
  const ok = allow.includes(String(who.email || "").toLowerCase());
  const path = url.pathname.replace(/\/+$/, "");
  if (path === "/api/receipt/check") return J({ ok, ai: ok && !!env.ANTHROPIC_API_KEY });
  if (!ok) return J({ error: "forbidden" }, 403);
  if (!env.ANTHROPIC_API_KEY) return J({ error: "no_key", detail: "還沒在 Cloudflare 設定 ANTHROPIC_API_KEY" }, 503);
  if (request.method !== "POST") return J({ error: "method" }, 405);
  const raw = await request.text();
  if (raw.length > 8e6) return J({ error: "too_large", detail: "檔案太大了（上限約 5MB）" }, 413);
  let b; try { b = JSON.parse(raw); } catch (e) { return J({ error: "bad_json" }, 400); }
  const mime = String(b.mime || "");
  const isPdf = mime === "application/pdf";
  if (!isPdf && !/^image\/(jpeg|png|webp|gif)$/.test(mime)) return J({ error: "bad_type", detail: "只能讀照片或 PDF" }, 400);
  const hint = b.qr ? `\n已經從 QR code 讀到（以這些為準，不用改）：${JSON.stringify(b.qr).slice(0, 600)}` : "";
  const prompt = `這是台灣的一張發票或收據（劇場工作的支出單據）。請讀出下面的欄位，只回傳一個 JSON 物件，不要其他文字：
{"type": 單據類型，從這幾個選一個：${RECEIPT_TYPES.map(t => `"${t}"`).join("、")},
 "date": 開立日期，西元 YYYY-MM-DD（民國年要加 1911），讀不到給 "",
 "vendor": 賣方店名或公司名（簡短，例如「全聯福利中心」「特力屋」），
 "vendorId": 賣方統一編號 8 碼，沒有給 "",
 "content": 買了什麼，簡短摘要（例如「電工膠帶、束帶」），20 字以內,
 "number": 發票號碼（兩個英文字母＋8 碼數字，例如 AB12345678），收據沒有就給 "",
 "amount": 含稅總金額（數字）,
 "note": 有需要提醒的事（例如字跡不清、金額可能讀錯），沒有給 ""}
判斷類型：紙本有兩個 QR code 的是「電子發票證明聯」；有「三聯式」字樣或買方統編欄、手寫或打字的大張發票是「三聯式發票」；收銀機印的長條、沒有 QR 的是「收銀機發票」；寫著「免用統一發票」或手寫收據是「免用統一發票收據」；手機截圖、只有 QR 圖片的是「電子發票（QR 圖片）」；Email 或 PDF 只有表格文字的是「電子發票（文字表格）」。${hint}`;
  const src = { type: "base64", media_type: mime, data: String(b.data || "") };
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: env.RECEIPT_MODEL || "claude-sonnet-5-5", max_tokens: 600,
      messages: [{ role: "user", content: [isPdf ? { type: "document", source: src } : { type: "image", source: src }, { type: "text", text: prompt }] }] }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) return J({ error: "ai_error", detail: (j.error && j.error.message) || ("AI " + res.status) }, 502);
  const text = (j.content || []).map(x => x.text || "").join("");
  const mm = text.match(/\{[\s\S]*\}/);
  let out = {}; try { out = mm ? JSON.parse(mm[0]) : {}; } catch (e) { return J({ error: "ai_parse", detail: "AI 回傳的格式讀不懂", raw: text.slice(0, 300) }, 502); }
  return J({ ok: true, r: out });
}

// ---------- 讀 Google 表單的題目（給「一鍵填好製作的表單」用；只讀題目，不經手任何個資） ----------
const FORM_TYPES = { 0: "short", 1: "para", 2: "radio", 3: "select", 4: "check", 5: "scale", 7: "grid", 9: "date", 10: "time", 13: "file" };
async function formInfo(url) {
  const u = String(url.searchParams.get("u") || "");
  if (!/^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)/.test(u)) return J({ error: "bad_url", detail: "這不是 Google 表單的連結" }, 400);
  const res = await fetch(u, { redirect: "follow", headers: { "accept-language": "zh-TW,zh;q=0.9", "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" } });
  const final = res.url || u;
  if (/accounts\.google\.com|ServiceLogin/.test(final)) return J({ ok: false, login: true, url: final.replace(/[?#].*$/, ""), detail: "這份表單要先登入 Google 才能看" });
  const html = await res.text();
  const m = html.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*(\[[\s\S]*?\]);\s*<\/script>/);
  if (!m) return J({ ok: false, status: res.status, url: final.replace(/[?#].*$/, ""), detail: /ServiceLogin|accounts\.google/.test(html) ? "這份表單要先登入 Google 才能看" : "讀不到表單題目" , login: /ServiceLogin|accounts\.google\.com\/v3\/signin/.test(html) });
  let d; try { d = JSON.parse(m[1]); } catch (e) { return J({ ok: false, detail: "表單格式讀不懂" }); }
  const items = ((d[1] || [])[1] || []).map(it => {
    const t = it[3], ent = (it[4] || [])[0] || [];
    return { title: it[1] || "", desc: it[2] || "", type: FORM_TYPES[t] || ("t" + t), entry: ent[0] || null, required: !!ent[2], options: (ent[1] || []).map(o => o[0]).filter(x => x !== "" && x !== null), section: t === 8 };
  }).filter(x => x.entry || x.section);
  return J({ ok: true, url: final.replace(/[?#].*$/, "").replace(/\/formResponse$/, "/viewform"), title: (d[1] || [])[8] || d[3] || "", needsLogin: !!(d[1] && d[1][10] && d[1][10][1]), items });
}

// ---------- 表單範本：只有題目，沒有任何人的資料 ----------
async function formTpl(url, request, env) {
  // 捷徑在 Google 表單頁面上直接把題目傳過來（跨網域），要回 CORS 標頭
  const origin = request.headers.get("origin") || "";
  const cors = /^https:\/\/docs\.google\.com$/.test(origin) ? { "access-control-allow-origin": origin, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type" } : {};
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const res = await formTplInner(url, request, env);
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
}
async function formTplInner(url, request, env) {
  if (!env.DB) return J({ error: "no_database" }, 503);
  const m = /^Bearer (.+)$/.exec(request.headers.get("authorization") || "");
  const who = (m && await verify(env, m[1])) || null;
  // 範本內容只有題目：讀、存都不用登入（捷徑在表單頁面上傳過來時沒有登入）
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS forms (id TEXT PRIMARY KEY, v TEXT NOT NULL, uid TEXT, updated INTEGER NOT NULL)").run();
  const id = decodeURIComponent(url.pathname.replace(/^\/api\/forms\/?/, "").replace(/\/+$/, ""));
  if (request.method === "GET") {
    if (!/^[\w-]{20,120}$/.test(id)) return J({ error: "bad_id" }, 400);
    const r = await env.DB.prepare("SELECT v, updated FROM forms WHERE id = ?1").bind(id).first();
    if (!r) return J({ ok: false, error: "not_found" }, 404);
    let t = {}; try { t = JSON.parse(r.v); } catch (e) {}
    return J({ ok: true, t, updated: r.updated });
  }
  if (request.method !== "POST") return J({ error: "method" }, 405);
  const raw = await request.text();
  if (raw.length > 300000) return J({ error: "too_large" }, 413);
  let b; try { b = JSON.parse(raw); } catch (e) { return J({ error: "bad_json" }, 400); }
  const t = b.t || {};
  if (!/^[\w-]{20,120}$/.test(String(t.i || ""))) return J({ error: "bad_id" }, 400);
  // 只留題目、類型、代號、選項、是否必填
  const clean = { i: t.i, t: String(t.t || "").slice(0, 200), q: (Array.isArray(t.q) ? t.q : []).slice(0, 200).map(x => [String(x[0] || "").slice(0, 300), String(x[1] || "").slice(0, 10), Number(x[2]) || 0, (Array.isArray(x[3]) ? x[3] : []).slice(0, 60).map(o => String(o).slice(0, 120)), x[4] ? 1 : 0]).filter(x => x[2]) };
  await env.DB.prepare("INSERT INTO forms(id,v,uid,updated) VALUES(?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET v=?2, uid=?3, updated=?4").bind(clean.i, JSON.stringify(clean), (who && who.sub) || "", Date.now()).run();
  return J({ ok: true, t: clean });
}

// ---------- 回報問題・許願新功能（2026-12-03） ----------
// 檔案切成小塊存（D1 一列最多約 2MB）：先建一筆回報拿到 id，再一塊一塊上傳；收件匣讀的時候再接回來
const OWNER_EMAILS = ["j7897063@gmail.com"];
let fbReady = null;
function fbInit(env) {
  if (!fbReady) fbReady = env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, email TEXT, name TEXT, created INTEGER, text TEXT, meta TEXT, files TEXT, done INTEGER DEFAULT 0, seen INTEGER DEFAULT 0)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS feedback_files (fid INTEGER NOT NULL, idx INTEGER NOT NULL, part INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (fid, idx, part))"),
  ]).catch(e => { fbReady = null; throw e; });
  return fbReady;
}
async function feedback(url, request, env) {
  if (!env.DB) return J({ error: "no_database" }, 503);
  const m = /^Bearer (.+)$/.exec(request.headers.get("authorization") || "");
  const who = m && await verify(env, m[1]);
  if (!who) return J({ error: "login" }, 401);
  await init(env); await fbInit(env);
  const email = String(who.email || "").toLowerCase();
  const admins = String(env.ADMINS || "").toLowerCase().split(/[,\s]+/).filter(Boolean).concat(OWNER_EMAILS);
  const isAdmin = admins.includes(email);
  const path = url.pathname.replace(/\/+$/, "");
  if (path === "/api/feedback/check") {
    let unread = 0; if (isAdmin) { const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM feedback WHERE seen = 0").first(); unread = (r && r.n) || 0; }
    return J({ admin: isAdmin, unread });
  }
  if (path === "/api/feedback/list") {
    if (!isAdmin) return J({ error: "forbidden" }, 403);
    const r = await env.DB.prepare("SELECT id, email, name, created, text, meta, files, done, seen FROM feedback ORDER BY id DESC LIMIT 200").all();
    return J({ items: (r.results || []).map(x => ({ ...x, meta: safeJ(x.meta), files: safeJ(x.files) || [] })) });
  }
  if (path === "/api/feedback/file" && request.method === "GET") {
    if (!isAdmin) return J({ error: "forbidden" }, 403);
    const id = +url.searchParams.get("id"), idx = +url.searchParams.get("idx");
    const row = await env.DB.prepare("SELECT files FROM feedback WHERE id = ?1").bind(id).first();
    const meta = ((row && safeJ(row.files)) || [])[idx] || {};
    const parts = await env.DB.prepare("SELECT data FROM feedback_files WHERE fid = ?1 AND idx = ?2 ORDER BY part").bind(id, idx).all();
    const chunks = (parts.results || []).map(p => Uint8Array.from(atob(p.data), c => c.charCodeAt(0)));
    return new Response(new Blob(chunks), { headers: { "content-type": meta.mime || "application/octet-stream", "cache-control": "private, max-age=3600" } });
  }
  if (request.method !== "POST") return J({ error: "method" }, 405);
  const raw = await request.text();
  if (raw.length > 3e6) return J({ error: "too_large" }, 413);
  let b; try { b = JSON.parse(raw); } catch (e) { return J({ error: "bad_json" }, 400); }
  if (path === "/api/feedback") {
    const text = String(b.text || "").slice(0, 8000);
    const files = (Array.isArray(b.files) ? b.files : []).slice(0, 10).map(f => ({ name: String(f.name || "").slice(0, 120), mime: String(f.mime || "").slice(0, 80), size: +f.size || 0, parts: Math.min(200, +f.parts || 0) }));
    if (!text.trim() && !files.length) return J({ error: "empty" }, 400);
    const u = await env.DB.prepare("SELECT name FROM users WHERE uid = ?1").bind(who.sub).first();
    const r = await env.DB.prepare("INSERT INTO feedback(uid,email,name,created,text,meta,files) VALUES(?1,?2,?3,?4,?5,?6,?7)").bind(who.sub, who.email || "", String(b.name || (u && u.name) || "").slice(0, 80), Date.now(), text, JSON.stringify(b.meta || {}).slice(0, 4000), JSON.stringify(files)).run();
    return J({ ok: true, id: r.meta && r.meta.last_row_id });
  }
  if (path === "/api/feedback/part") {
    const id = +b.id, idx = +b.idx, part = +b.part;
    const row = await env.DB.prepare("SELECT uid FROM feedback WHERE id = ?1").bind(id).first();
    if (!row || row.uid !== who.sub) return J({ error: "forbidden" }, 403);
    await env.DB.prepare("INSERT INTO feedback_files(fid,idx,part,data) VALUES(?1,?2,?3,?4) ON CONFLICT(fid,idx,part) DO UPDATE SET data=?4").bind(id, idx, part, String(b.data || "")).run();
    return J({ ok: true });
  }
  if (path === "/api/feedback/mark") {
    if (!isAdmin) return J({ error: "forbidden" }, 403);
    const sets = []; if ("done" in b) sets.push(env.DB.prepare("UPDATE feedback SET done = ?2 WHERE id = ?1").bind(+b.id, b.done ? 1 : 0));
    if (b.seenAll) sets.push(env.DB.prepare("UPDATE feedback SET seen = 1 WHERE seen = 0"));
    if (sets.length) await env.DB.batch(sets);
    return J({ ok: true });
  }
  return J({ error: "not_found" }, 404);
}
function safeJ(s) { try { return JSON.parse(s); } catch (e) { return null; } }
