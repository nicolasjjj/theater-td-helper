// 劇場幫幫｜使用分析（PostHog）
// 目的：知道大家用到哪裡、停在哪裡，每週產出報告來優化。
// 隱私：不送姓名、電話、Email、案名、劇團名、金額；錄影時所有文字和輸入框都遮住；使用者 ID 先雜湊。
// 關掉自己的追蹤：網址加 ?ph=off（這個瀏覽器之後都不記錄），?ph=on 恢復。
// 標記成「自己人」：網址加 ?ph=me 打開一次。標記跟著 Google 帳號走，電腦、平板、手機（含主畫面 App）登入同一個帳號都會被排除在統計外。
(() => {
  const T = window.__tdh = window.__tdh || {};
  T.track = () => {};
  const KEY = "phc_uLFet9EXiLVMqBkXULN5NvuwjzRopdzp3aMuRaWwd5Vt", HOST = "https://us.i.posthog.com";
  let off = !/theater-helper/.test(location.hostname);   // 本機測試、預覽都不記錄
  try {
    const m = location.search.match(/[?&]ph=(on|off)\b/);
    if (m) localStorage.setItem("tdh.ph", m[1]);
    if (localStorage.getItem("tdh.ph") === "off") off = true;
  } catch (e) {}
  if (off) return;

  // ---------- PostHog 官方載入方式：先放一個暫存物件，指令排隊，等 array.js 載入後送出 ----------
  !function (t, e) {
    if (e.__SV || (window.posthog && window.posthog.__loaded)) return;
    window.posthog = e; e._i = [];
    e.init = function (i, s, a) {
      function g(t, e) { const o = e.split("."); if (o.length === 2) { t = t[o[0]]; e = o[1]; } t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; }
      const p = t.createElement("script"); p.type = "text/javascript"; p.crossOrigin = "anonymous"; p.async = true;
      p.src = s.api_host.replace(".i.posthog.com", "-assets.i.posthog.com") + "/static/array.js";
      t.head.appendChild(p);
      let u = e; if (a !== undefined) u = e[a] = []; else a = "posthog";
      u.people = u.people || [];
      u.toString = function (t) { let e = "posthog"; if (a !== "posthog") e += "." + a; if (!t) e += " (stub)"; return e; };
      u.people.toString = function () { return u.toString(1) + ".people (stub)"; };
      "init capture register register_once unregister identify setPersonProperties reset get_distinct_id alias set_config startSessionRecording stopSessionRecording captureException opt_in_capturing opt_out_capturing has_opted_out_capturing onFeatureFlags getFeatureFlag isFeatureEnabled reloadFeatureFlags onSurveysLoaded getSurveys getActiveMatchingSurveys renderSurvey createPersonProfile debug"
        .split(" ").forEach(n => g(u, n));
      e._i.push([i, s, a]);
    };
    e.__SV = 1;
  }(document, window.posthog || []);

  // 注意：array.js 載入後會把 window.posthog 換成正式物件，所以每次都要重新讀 window.posthog，不能先存起來
  const ph = new Proxy({}, { get: (_, k) => (...a) => { const P = window.posthog; return P && typeof P[k] === "function" ? P[k](...a) : undefined; } });
  ph.init(KEY, {
    api_host: HOST,
    person_profiles: "always",
    capture_pageview: true,
    capture_pageleave: true,
    autocapture: true,
    mask_all_text: true,                 // 自動記錄的點擊：不收畫面上的文字（名單、電話）
    mask_all_element_attributes: true,
    capture_exceptions: true,            // 程式錯誤
    session_recording: { maskAllInputs: true, maskTextSelector: "*" },   // 錄影：所有文字、輸入框都遮住，只看操作
  });

  T.track = (ev, props, opts) => { try { ph.capture(ev, props || {}, opts); } catch (e) {} };   // opts：例如 { transport: "sendBeacon" }（關 App 時也送得出去）
  // 比這支程式早執行的地方（例如內建瀏覽器提示頁）先把事件排在 T._phq，這裡一起送出
  try { (T._phq || []).forEach(([ev, p]) => T.track(ev, p)); } catch (e) {}
  T._phq = { push: ([ev, p]) => T.track(ev, p) };

  // ---------- 每個事件都帶的資訊：職稱、組別、資料存哪、介面版本、是否從主畫面打開 ----------
  const pwa = () => { try { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch (e) { return false; } };
  const ctx = () => {
    const c = T.cfg || {};
    return {
      app_version: window.TDH_VERSION || "", ui: T.ui ? T.ui() : "", storage: c.mode || "none",
      role: String(c.role || "").trim() || "未設定", team: String(c.team || "").trim() || "未設定",
      is_pwa: pwa(), signed_in: !!(c.gRefresh || c.token), setup_done: !!c.named,
    };
  };
  const sync = () => {
    const p = ctx();
    ph.register(p);
    ph.setPersonProperties({ role: p.role, team: p.team, storage: p.storage, ui: p.ui, is_pwa: p.is_pwa });
  };
  // 使用者 ID：劇場幫幫雲端的帳號編號，雜湊後才送（換手機也能認出是同一個人）
  let idd = "";
  const ident = async () => {
    const raw = (T.cfg || {}).cloud || ""; if (!raw || raw === idd) return; idd = raw;
    try {
      const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tdh:" + raw));
      ph.identify("u_" + Array.from(new Uint8Array(b)).slice(0, 12).map(x => x.toString(16).padStart(2, "0")).join(""));
      sync();
    } catch (e) {}
  };
  try {
    if (/[?&]ph=me\b/.test(location.search)) localStorage.setItem("tdh.ph.me", "1");
    if (localStorage.getItem("tdh.ph.me")) { ph.register({ internal: true }); ph.setPersonProperties({ internal: true }); }
  } catch (e) {}
  sync(); ident();
  try { if (!(T.cfg || {}).named && !localStorage.getItem("tdh.ph.setup")) { localStorage.setItem("tdh.ph.setup", "1"); T.track("setup_started"); } } catch (e) {}

  // ---------- 設定改變：完成第一次設定、登入、登出 ----------
  const WATCH = ["role", "team", "mode", "named", "gRefresh", "cloud", "token"];
  const setCfg0 = T.setCfg;
  if (setCfg0) T.setCfg = (v) => {
    const a = Object.assign({}, T.cfg);
    setCfg0(v);
    try {
      const b = T.cfg || {};
      if (!WATCH.some(k => v && k in v && a[k] !== b[k])) return;
      sync(); ident();
      if (!a.named && b.named) T.track("setup_completed", { storage: b.mode || "", role: String(b.role || "").trim(), team: String(b.team || "").trim(), who: b.who || "" });
      if (!a.gRefresh && b.gRefresh) T.track("login_completed", { provider: "google" });
      if (a.gRefresh && !b.gRefresh) T.track("logged_out");
    } catch (e) {}
  };

  // ---------- 2026-12-07：設定畫面開著時出錯，多記「在哪個畫面、剛按了什麼」 ----------
  // iPhone 只給「Script error.」看不到內容；至少知道是不是發生在第一次設定、按了哪一顆按鈕之後
  let lastTap = "";
  document.addEventListener("click", (e) => { try { if (e.target.closest && e.target.closest("[data-tdh-haptic]")) return;   /* 震動用的假點擊，不算「剛按了什麼」 */ const b = e.target.closest && e.target.closest("button,a,[id]"); lastTap = b ? (b.id || (b.dataset && (b.dataset.who || b.dataset.go)) || b.tagName.toLowerCase()) : ""; } catch (x) {} }, true);
  let errN = 0;
  window.addEventListener("error", (e) => {
    try {
      const ov = document.querySelector(".tdh-ov"); if (!ov || ++errN > 5) return;
      T.track("setup_error", {
        where: (T.cfg || {}).named ? "settings" : "setup", step: "page", last_tap: String(lastTap).slice(0, 30),
        message: String(e.message || "").slice(0, 80), file: e.filename ? String(e.filename).split(/[?#]/)[0].slice(0, 80) : "", line: e.lineno || 0, col: e.colno || 0,
      });
    } catch (x) {}
  }, true);

  // ---------- 資料寫入：建案子、案子資料完整、打卡、排班、封存 ----------
  const TAG = "【測試】";
  const has = (v) => v != null && (typeof v === "object" ? (Array.isArray(v) ? v.length > 0 : Object.values(v).some(has)) : String(v).trim() !== "");
  const pick = (o, n) => (o[n] !== undefined ? o[n] : o[(T.ALIAS || {})[n]]);
  const caseInfo = (o) => {
    const f = {
      has_name: has(pick(o, "案名")), has_dates: has(pick(o, "進場日期")), has_venue: has(pick(o, "進場地點")),
      has_troupe: has(pick(o, "劇團")), has_staffing: has(pick(o, "人力分配")),
      has_rate: has(pick(o, "負責人時段費")) || has(pick(o, "負責人整筆費用")) || has(pick(o, "Crew時段費")),
    };
    f.filled_count = Object.values(f).filter(Boolean).length;
    f.is_complete = f.has_name && f.has_dates && f.has_venue;   // 基本資料完整：案名＋進場日期＋場館
    return f;
  };
  const isSample = (o) => String(pick(o || {}, "案名") || pick(o || {}, "姓名") || pick(o || {}, "劇團名稱") || "").startsWith(TAG);
  const doneKey = (id) => "tdh.ph.done:" + String(id).replace(/-/g, "").slice(0, 32);
  const checkDone = async (st, id) => {
    try {
      if (!st.load) return;
      const c = await st.load(); const rec = c && c.byId && c.byId[String(id).replace(/-/g, "").slice(0, 32).toLowerCase()];
      if (!rec || rec.kind !== "cases" || isSample(rec.v)) return;
      const info = caseInfo(rec.v);
      if (!info.is_complete || localStorage.getItem(doneKey(rec.id))) return;
      localStorage.setItem(doneKey(rec.id), "1");
      T.track("case_completed", info);
    } catch (e) {}
  };
  // 這筆案子是不是【測試】資料（打卡、排班要分開算，不然試玩會被當成真的在用）
  const sampleOf = async (st, id) => {
    try { if (!st.load || !id) return false; const c = await st.load(); const rec = c && c.byId && c.byId[String(id).replace(/-/g, "").slice(0, 32).toLowerCase()]; return !!(rec && isSample(rec.v)); } catch (e) { return false; }
  };
  const changed = async (st, id, vals) => {
    if (!vals) return;
    const k = Object.keys(vals);
    if (k.includes("打卡")) T.track("punch_recorded", { is_sample: await sampleOf(st, id) });
    if (k.includes("封存") && vals["封存"]) T.track("case_archived");
    if (k.includes("我的出席")) T.track("attendance_updated");
    checkDone(st, id);
  };
  const wrapStore = (st) => {
    if (!st || st.__ph) return; st.__ph = true;
    const create = st.create, update = st.update, updateProps = st.updateProps, updateContent = st.updateContent, remove = st.remove;
    if (create) st.create = async function (kind, props, content) {
      const id = await create.apply(this, arguments);
      try {
        if (isSample(props)) { if (kind === "cases") T.track("sample_data_created"); }
        else if (kind === "cases") { T.track("case_created", caseInfo(props || {})); checkDone(st, id); }
        else if (kind === "crew") T.track("crew_added");
        else T.track("record_created", { kind });
      } catch (e) {}
      return id;
    };
    if (update) st.update = async function (kind, id, vals) { const r = await update.apply(this, arguments); try { if (kind === "cases") changed(st, id, vals); } catch (e) {} return r; };
    if (updateProps) st.updateProps = async function (id, props) { const r = await updateProps.apply(this, arguments); try { const v = {}; Object.keys(props || {}).forEach(k => { v[(T.BACK || {})[k] || k] = props[k]; }); changed(st, id, v); } catch (e) {} return r; };
    if (updateContent) st.updateContent = async function (pageId) { const r = await updateContent.apply(this, arguments); T.track("calltime_updated", { is_sample: typeof pageId === "string" ? await sampleOf(st, pageId) : false }); return r; };
    if (remove) st.remove = async function (kind) { const r = await remove.apply(this, arguments); T.track("record_deleted", { kind }); return r; };
  };
  wrapStore(T.gstore); wrapStore(T.nstore);

  // ---------- 按鈕 ----------
  const selCount = () => document.querySelectorAll("#findView .card.sel").length || document.querySelectorAll(".card.sel").length;
  const CLICK = [
    ["#tsMake", () => ["timesheet_clicked", { format: "gsheet" }]],
    ["#tsXlsx", () => ["timesheet_clicked", { format: "excel" }]],
    ["#mpCopy", () => ["call_message_copied", { cards_count: selCount() }]],
    ["#mineCopy", () => ["my_detail_copied", {}]],
    ["#mineShot, #shotCrew, #shotTax", (el) => ["screenshot_taken", { from: el.id }]],
    ["#drComm, #tdhComm", (el) => ["feedback_clicked", { from: el.id }]],
    ["#drDonate", () => ["donate_clicked", {}]],
    ["#drSync, #tdhCalNow", () => ["calendar_sync_clicked", {}]],
    ["#tdhCalOn", () => ["calendar_enabled", {}]],
    ["#tdhCalOff", () => ["calendar_disabled", {}]],
    ["#findView .tab[data-f]", (el) => ["filter_used", { filter: el.dataset.f }]],
  ];
  document.addEventListener("click", (e) => {
    const t = e.target; if (!t || !t.closest) return;
    for (const [sel, fn] of CLICK) { const el = t.closest(sel); if (el) { const [n, p] = fn(el); T.track(n, p); return; } }
  }, true);

  // ---------- 2026-12-18：結案看了哪個分頁（很多人打開結案，很少人做時段表：分辨是戲還沒演完、沒看到時段表分頁，還是時段費沒填） ----------
  const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const closeTab = async (tab, how) => {
    const p = { tab, how, case_stage: "unknown" };   // how：enter 進結案時停在這頁、tap 自己點的
    try {
      const sel = document.getElementById("caseSel"), st = T.store && T.store(), id = sel && sel.value;
      const hex = (x) => String(x).replace(/-/g, "").slice(0, 32).toLowerCase();
      const rec = id && st && st.list ? (await st.list("cases")).find(r => hex(r.id) === hex(id)) : null;   // list：日期已經整理成 { start, end }
      if (rec) {
        const d = rec["進場日期"] || {}, s = String(d.start || "").slice(0, 10), e = String(d.end || d.start || "").slice(0, 10), t = isoToday();
        if (s) p.case_stage = t < s ? "before" : t > e ? "ended" : "during";
        p.has_rate = caseInfo(rec).has_rate; p.is_sample = isSample(rec);   // 只記有沒有填，不記金額
      }
    } catch (e) {}
    T.track("close_tab_opened", p);
  };
  document.addEventListener("click", (e) => {
    const b = e.isTrusted && e.target && e.target.closest && e.target.closest("#punchView .ptabs button[data-t]");
    if (b && curV === "close") closeTab(b.dataset.t, "tap");
  }, true);
  let curV = "", closeT = 0;
  document.addEventListener("tdh:view", (e) => {
    curV = String(e.detail || ""); clearTimeout(closeT); if (curV !== "close") return;
    let n = 0; const wait = () => {   // 等案子讀好、分頁畫出來
      const on = document.querySelector("#punchView .ptabs button.on"), mine = document.querySelector("#punchView .mine-card");
      if (on && on.dataset.t !== "punch" || mine) return closeTab(on ? on.dataset.t : "mine", "enter");
      if (++n < 20) closeT = setTimeout(wait, 400);
    };
    closeT = setTimeout(wait, 400);
  });

  // ---------- 切換畫面 ----------
  document.addEventListener("tdh:view", (e) => T.track("view_opened", { view: String(e.detail || "") }));
  const openSettings = T.openSettings;
  if (openSettings) T.openSettings = function () { T.track("settings_opened"); return openSettings.apply(this, arguments); };

  // ---------- 提示訊息：時段表建好了、出錯了 ----------
  const onToast = (txt) => {
    txt = String(txt || "").trim(); if (!txt) return;
    if (/試算表建立好了/.test(txt)) T.track("timesheet_generated", { format: "gsheet" });
    else if (/Excel 已下載/.test(txt)) T.track("timesheet_generated", { format: "excel" });
    else if (/失敗|錯誤|出了問題|過期|讀不到|沒有成功|無法/.test(txt)) T.track("error_shown", { message: txt.slice(0, 80) });
  };
  const watchToasts = () => {
    try {
      new MutationObserver((ms) => {
        for (const m of ms) {
          if (m.target && m.target.id === "toast") { onToast(m.target.textContent); continue; }
          m.addedNodes && m.addedNodes.forEach(n => { if (n.classList && n.classList.contains("tdh-toast")) onToast(n.textContent); });
        }
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  };
  if (document.body) watchToasts(); else document.addEventListener("DOMContentLoaded", watchToasts);
})();
