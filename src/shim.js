// 劇場幫幫｜獨立版的 Notion 連線層
// 把網頁原本透過 Claude 呼叫的 Notion 工具（notion-query-data-sources / notion-fetch / notion-update-page），
// 改成直接呼叫 Notion 官方 API（經過同網域的 /api 轉接站）。網頁本體的程式完全不用改。
(() => {
  const API = "/api/v1";
  const NV = "2022-06-28";
  const LS = "tdh.settings.v1";
  const DB_NAMES = { cases: "劇場の案子", crew: "劇場のCrew", troupe: "劇場の劇團", venue: "劇場の場館" };

  // ---------- 設定 ----------
  const S = {
    load() { try { return JSON.parse(localStorage.getItem(LS) || "{}"); } catch (e) { return {}; } },
    save(v) { try { localStorage.setItem(LS, JSON.stringify(v)); } catch (e) {} },
  };
  let cfg = S.load();
  if (!cfg.mode && cfg.token) cfg.mode = "notion";   // 舊設定：只有 Notion
  const T = window.__tdh = window.__tdh || {};
  Object.defineProperty(T, "cfg", { get() { return cfg; }, configurable: true });
  T.setCfg = (v) => { cfg = Object.assign({}, cfg, v); S.save(cfg); };
  const isGoogle = () => cfg.mode === "google";
  // ---------- 本機快照：讀過的資料存在手機裡，下次打開直接顯示；往下拉才重新向雲端讀 ----------
  const SNAP = "tdh.snap:";
  const scope = () => isGoogle() ? "c:" + (cfg.cloud || "") : "n:" + Object.values(cfg.db || {}).join(",").replace(/-/g, "").slice(0, 140);
  T.snap = {
    get(k) { try { const v = localStorage.getItem(SNAP + scope() + "|" + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) {
      try { localStorage.setItem(SNAP + scope() + "|" + k, JSON.stringify(v)); localStorage.setItem("tdh.syncAt", String(Date.now())); }
      catch (e) { T.snap.clear(); }   // 空間不夠就整個清掉，下次重新讀
    },
    drop(test) { try { const pre = SNAP + scope() + "|"; for (let i = localStorage.length - 1; i >= 0; i--) { const key = localStorage.key(i); if (key && key.startsWith(pre) && (!test || test(key.slice(pre.length)))) localStorage.removeItem(key); } } catch (e) {} },
    clear() { try { for (let i = localStorage.length - 1; i >= 0; i--) { const key = localStorage.key(i); if (key && key.startsWith(SNAP)) localStorage.removeItem(key); } } catch (e) {} },
    syncAt() { return +(localStorage.getItem("tdh.syncAt") || 0); },
  };

  // ---------- 呼叫 Notion（限速：Notion 每秒約 3 次） ----------
  let chain = Promise.resolve(), last = 0;
  const gap = 340;
  function nfetch(path, opt = {}, token = cfg.token) {
    const run = async () => {
      const wait = Math.max(0, last + gap - Date.now()); if (wait) await new Promise(r => setTimeout(r, wait));
      last = Date.now();
      let res, tries = 0;
      for (;;) {
        res = await fetch(API + path, {
          method: opt.method || "GET",
          headers: Object.assign({ "Authorization": "Bearer " + token, "Notion-Version": NV }, opt.body ? { "Content-Type": "application/json" } : {}),
          body: opt.body ? JSON.stringify(opt.body) : undefined,
        });
        if (res.status === 429 && tries++ < 4) { await new Promise(r => setTimeout(r, 1000 * tries)); continue; }
        break;
      }
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        const e = new Error(j.message || ("Notion " + res.status));
        e.code = res.status === 401 ? "needs_reauth" : res.status === 404 ? "not_found" : "tool_error";
        e.status = res.status; throw e;
      }
      return j;
    };
    const p = chain.then(run, run); chain = p.catch(() => {}); return p;
  }
  window.__tdh.nfetch = nfetch;

  const hex = (u) => { const m = String(u || "").replace(/-/g, "").match(/[0-9a-f]{32}/i); return m ? m[0].toLowerCase() : ""; };
  const dashed = (h) => h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const purl = (id) => "https://www.notion.so/" + hex(id);
  const plain = (rt) => (rt || []).map(t => t.plain_text || (t.text && t.text.content) || "").join("");
  const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  // ---------- 資料庫結構（欄位型別） ----------
  const schemas = {};
  async function schemaOf(dbId) {
    if (!schemas[dbId]) { const sv = T.snap.get("schema:" + dbId); schemas[dbId] = sv ? Promise.resolve(sv) : nfetch(`/databases/${dbId}`).then(d => { const p = d.properties || {}; T.snap.set("schema:" + dbId, p); return p; }); }
    return schemas[dbId];
  }

  // 新建立的資料庫用「負責人」稱呼；網頁內部仍用舊欄位名（TD姓名…），在這裡互相轉換
  const ALIAS = T.ALIAS, LEAD = T.LEAD;
  // ---------- 一列資料 → 原本網頁看得懂的格式 ----------
  function flat(page) {
    const o = { url: purl(page.id) };
    for (const [k0, p] of Object.entries(page.properties || {})) {
      const k = ALIAS[k0] || k0;
      switch (p.type) {
        case "title": case "rich_text": o[k] = plain(p[p.type]); break;
        case "number": o[k] = p.number; break;
        case "select": o[k] = p.select ? (k === "職位" && LEAD.includes(p.select.name) ? "TD" : p.select.name) : null; break;
        case "status": o[k] = p.status ? p.status.name : null; break;
        case "multi_select": o[k] = JSON.stringify((p.multi_select || []).map(x => x.name)); break;
        case "relation": o[k] = JSON.stringify((p.relation || []).map(x => purl(x.id))); break;
        case "url": o[k] = p.url; break;
        case "checkbox": o[k] = p.checkbox ? "__YES__" : "__NO__"; break;
        case "date": o[`date:${k}:start`] = p.date ? p.date.start : null; o[`date:${k}:end`] = p.date ? p.date.end : null; break;
        case "formula": { const f = p.formula || {}; o[k] = f[f.type] ?? null; break; }
        default: break;
      }
    }
    return o;
  }

  // ---------- 原本的「檢視」→ 資料庫查詢 ----------
  async function queryView(view) {
    const key = String(view).replace("view://", "").toUpperCase();
    const db = { TD: "cases", NEED: "cases", DONE: "cases", CREW: "crew", TROUPE: "troupe", VENUE: "venue" }[key];
    if (!db) throw Object.assign(new Error("unknown view " + view), { code: "tool_error" });
    const dbId = cfg.db && cfg.db[db];
    if (!dbId) throw Object.assign(new Error("not configured"), { code: "not_configured" });
    const sch = await schemaOf(dbId);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const weekAgo = new Date(today); weekAgo.setDate(today.getDate() - 7);
    const and = [], sorts = [];
    const has = (n, t) => sch[n] && (!t || sch[n].type === t);
    if (db === "cases") {
      if (has("職位", "select")) {
        const ops = ((sch["職位"].select || {}).options || []).map(o => o.name).filter(n => LEAD.includes(n));
        const f = (ops.length ? ops : ["TD"]).map(n => ({ property: "職位", select: { equals: n } }));
        and.push(f.length === 1 ? f[0] : { or: f });
      }
      if (has("進場日期", "date")) {
        if (key === "DONE") { and.push({ property: "進場日期", date: { on_or_before: isoDay(today) } }); sorts.push({ property: "進場日期", direction: "descending" }); }
        else { and.push({ property: "進場日期", date: { on_or_after: isoDay(weekAgo) } }); sorts.push({ property: "進場日期", direction: "ascending" }); }
      }
      if (key === "NEED" && has("Crew 狀態", "multi_select")) and.push({ property: "Crew 狀態", multi_select: { does_not_contain: "全部完成" } });
      if (has("封存", "checkbox")) and.push({ property: "封存", checkbox: { equals: false } });
    }
    const title = Object.keys(sch).find(k => sch[k].type === "title");
    if (db !== "cases" && title) sorts.push({ property: title, direction: "ascending" });
    const body = { page_size: 100 };
    if (and.length) body.filter = and.length === 1 ? and[0] : { and };
    if (sorts.length) body.sorts = sorts;
    const out = []; let cursor = null, g = 0;
    do {
      const r = await nfetch(`/databases/${dbId}/query`, { method: "POST", body: Object.assign({}, body, cursor ? { start_cursor: cursor } : {}) });
      out.push(...(r.results || []).map(flat));
      cursor = r.has_more ? r.next_cursor : null;
    } while (cursor && g++ < 50);
    return { results: out, has_more: false, next_cursor: null };
  }

  // ---------- 頁面內容 → 文字（表格保留成 <table> 格式） ----------
  const escH = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const rtHtml = (rt) => (rt || []).map(t => { const s = escH(t.plain_text || "").replace(/\n/g, "<br>"); return t.annotations && t.annotations.bold ? `<b>${s}</b>` : s; }).join("");
  async function children(id) {
    const out = []; let cursor = null, g = 0;
    do {
      const r = await nfetch(`/blocks/${id}/children?page_size=100${cursor ? "&start_cursor=" + cursor : ""}`);
      out.push(...(r.results || [])); cursor = r.has_more ? r.next_cursor : null;
    } while (cursor && g++ < 20);
    return out;
  }
  async function blocksText(id, depth = 0) {
    const lines = [];
    for (const b of await children(id)) {
      const v = b[b.type] || {};
      if (b.type === "table") {
        const rows = await children(b.id);
        lines.push("<table>");
        rows.forEach(r => { if (r.type !== "table_row") return; lines.push(`<tr data-b="${r.id}">`); (r.table_row.cells || []).forEach(c => lines.push(`<td>\n${rtHtml(c)}\n</td>`)); lines.push("</tr>"); });
        lines.push("</table>");
        continue;
      }
      if (v.rich_text) lines.push(`<p>${rtHtml(v.rich_text)}</p>`);   // 用標籤包起來，讓「抬頭：」這類欄位只讀到同一行
      if (b.has_children && depth < 4 && b.type !== "child_page" && b.type !== "child_database") lines.push(await blocksText(b.id, depth + 1));
    }
    return lines.join("\n");
  }

  // ---------- 寫入：屬性 ----------
  async function updateProps(pageId, props) {
    const page = await nfetch(`/pages/${dashed(hex(pageId))}`);
    const dbId = page.parent && page.parent.database_id;
    const sch = dbId ? await schemaOf(dbId) : {};
    const out = {};
    const chunks = (s) => { const a = []; s = String(s ?? ""); for (let i = 0; i < s.length; i += 1900) a.push({ type: "text", text: { content: s.slice(i, i + 1900) } }); return a; };
    const back = Object.fromEntries(Object.entries(ALIAS).map(([a, b]) => [b, a]));
    for (const [k0, v] of Object.entries(props)) {
      const k = !sch[k0] && back[k0] && sch[back[k0]] ? back[k0] : k0;
      const t = (sch[k] || page.properties[k] || {}).type;
      const list = Array.isArray(v) ? v : typeof v === "string" && v.startsWith("[") ? (() => { try { return JSON.parse(v); } catch (e) { return [v]; } })() : v == null ? [] : [v];
      switch (t) {
        case "relation": out[k] = { relation: list.map(u => ({ id: dashed(hex(u)) })).filter(x => x.id.length === 36) }; break;
        case "number": out[k] = { number: v === "" || v == null ? null : Number(v) }; break;
        case "rich_text": out[k] = { rich_text: v == null ? [] : chunks(v) }; break;
        case "title": out[k] = { title: chunks(v) }; break;
        case "url": out[k] = { url: v || null }; break;
        case "select": out[k] = { select: v ? { name: String(v) } : null }; break;
        case "multi_select": out[k] = { multi_select: list.map(n => ({ name: String(n) })) }; break;
        case "checkbox": out[k] = { checkbox: v === true || v === "__YES__" }; break;
        case "date": out[k] = { date: v && (v.start || typeof v === "string") ? (typeof v === "string" ? { start: v } : { start: v.start, end: v.end && v.end !== v.start ? v.end : null }) : null }; break;
        default: break;   // 不認得的欄位略過
      }
    }
    if (Object.keys(out).length) await nfetch(`/pages/${page.id}`, { method: "PATCH", body: { properties: out } });
    return { ok: true };
  }

  // ---------- 寫入：Call Time 表格的某幾列 ----------
  const unescH = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  function cellRich(inner) {
    const s = inner.replace(/^\s*\n|\n\s*$/g, "").replace(/<br\s*\/?>/gi, "\n");
    const out = [];
    for (const m of s.matchAll(/<b>([\s\S]*?)<\/b>|([^<]+|<(?!b>)[^>]*>)/g)) {
      if (m[1] !== undefined) { const t = unescH(m[1].replace(/<[^>]+>/g, "")); if (t) out.push({ type: "text", text: { content: t }, annotations: { bold: true } }); }
      else { const t = unescH((m[2] || "").replace(/<[^>]+>/g, "")); if (t) out.push({ type: "text", text: { content: t } }); }
    }
    return out;
  }
  async function updateContent(updates) {
    const warnings = [];
    for (const u of updates || []) {
      const id = (String(u.old_str).match(/data-b="([^"]+)"/) || [])[1];
      if (!id) { warnings.push("row not found"); continue; }
      const cells = [...String(u.new_str).matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => cellRich(m[1]));
      try { await nfetch(`/blocks/${id}`, { method: "PATCH", body: { table_row: { cells } } }); }
      catch (e) { warnings.push(e.message); }
    }
    return { warnings };
  }

  // ---------- 模仿 Claude 的 MCP 介面 ----------
  const cache = new Map();   // key → {at, value}
  const ckey = (tool, input) => tool + "|" + JSON.stringify(input);
  async function run(server, tool, input) {
    if (server !== "Notion") throw Object.assign(new Error("此功能在獨立版不支援：" + server), { code: "server_not_connected" });
    if (isGoogle()) {
      const G = T.gstore;
      if (!cfg.cloudReady) throw Object.assign(new Error("尚未設定"), { code: "not_configured" });
      if (tool === "notion-query-data-sources") return G.queryView(input.data && input.data.view_url);
      if (tool === "notion-fetch") return { text: await G.fetchText(input.id) };
      if (tool === "notion-update-page") {
        if (input.command === "update_properties") return G.updateProps(input.page_id, input.properties || {});
        if (input.command === "update_content") return G.updateContent(input.page_id, input.content_updates);
      }
      throw Object.assign(new Error("unsupported " + tool), { code: "tool_error" });
    }
    if (!cfg.token) throw Object.assign(new Error("尚未設定 Notion 金鑰"), { code: "not_configured" });
    if (tool === "notion-query-data-sources") return queryView(input.data && input.data.view_url);
    if (tool === "notion-fetch") return { text: await blocksText(dashed(hex(input.id))) };
    if (tool === "notion-update-page") {
      if (input.command === "update_properties") return updateProps(input.page_id, input.properties || {});
      if (input.command === "update_content") return updateContent(input.content_updates);
    }
    throw Object.assign(new Error("unsupported " + tool), { code: "tool_error" });
  }
  const wrap = (value, at) => ({ payload: value, content: [{ type: "text", text: JSON.stringify(value) }], cache: { storedAt: at } });
  const watches = new Set();
  const mcp = {
    async callTool(server, tool, input, opts = {}) {
      const k = ckey(tool, input), c = opts && opts.cache, write = tool === "notion-update-page";
      // 列表查詢：沒有要求重新整理就先用記憶體／手機裡的快照；notion-fetch 只有允許快取時才用（寫入前的讀取一定讀最新）
      const canUse = !write && !(c && c.refresh) && (c || tool === "notion-query-data-sources");
      if (canUse) {
        const hit = cache.get(k);
        if (hit) return wrap(hit.value, hit.at);
        if (!isGoogle()) { const sv = T.snap.get("t:" + k); if (sv) { cache.set(k, sv); return wrap(sv.value, sv.at); } }
      }
      const value = await run(server, tool, input);
      if (!write) { const e = { at: Date.now(), value }; cache.set(k, e); if (!isGoogle()) T.snap.set("t:" + k, e); }
      else {
        // 寫入後：列表與這一頁的內容快照作廢
        const pid = String(input.page_id || "").replace(/-/g, "").toLowerCase();
        const stale = (key) => key.startsWith("notion-query-data-sources|") || (pid && key.startsWith("notion-fetch|") && key.replace(/-/g, "").toLowerCase().includes(pid));
        for (const key of [...cache.keys()]) if (stale(key)) cache.delete(key);
        T.snap.drop(key => key.startsWith("t:") && stale(key.slice(2)));
      }
      return wrap(value, Date.now());
    },
    watchTool(server, tool, input, handler, opts) {
      const w = { server, tool, input, handler, opts, live: true };
      const fire = (o) => mcp.callTool(server, tool, input, o)
        .then(result => { if (w.live) handler({ type: "data", result }); })
        .catch(e => { if (w.live) handler({ type: "error", error: { code: e.code || "tool_error", message: e.message } }); });
      w.fire = fire; watches.add(w); fire(opts);
      return () => { w.live = false; watches.delete(w); };
    },
    // 作廢快取，正在看的畫面（watchTool）重新讀一次
    async invalidate(server, tool) {
      for (const k of [...cache.keys()]) if (!tool || k.startsWith(tool + "|")) cache.delete(k);
      T.snap.drop(k => !tool || k.startsWith("t:" + tool + "|") || k.startsWith("list:") || k.startsWith("schema:"));
      for (const d in schemas) delete schemas[d];
      if (T.gstore) T.gstore.invalidate();
      await Promise.all([...watches].filter(w => !tool || w.tool === tool).map(w => w.fire(Object.assign({}, w.opts, { cache: { refresh: true } }))));
    },
  };
  window.claude = { use: async (kind) => (kind === "mcp" ? mcp : null) };

  // ---------- 設定精靈用：找資料庫 ----------
  window.__tdh.findDatabases = async (token) => {
    const found = {}; let cursor = null, g = 0;
    do {
      const r = await nfetch("/search", { method: "POST", body: Object.assign({ filter: { value: "database", property: "object" }, page_size: 100 }, cursor ? { start_cursor: cursor } : {}) }, token);
      for (const d of r.results || []) {
        const name = plain(d.title).trim();
        for (const [k, want] of Object.entries(DB_NAMES)) if (name === want && !found[k]) found[k] = d.id;
      }
      cursor = r.has_more ? r.next_cursor : null;
    } while (cursor && g++ < 10);
    return found;
  };

  // ---------- 設定精靈用：幫新使用者建立四個資料庫＋一個範例案子 ----------
  window.__tdh.listPages = async (token) => {
    const r = await nfetch("/search", { method: "POST", body: { filter: { value: "page", property: "object" }, page_size: 50 } }, token);
    return (r.results || []).filter(p => p.parent && p.parent.type !== "database_id").map(p => {
      const tp = Object.values(p.properties || {}).find(x => x.type === "title");
      return { id: p.id, title: (tp ? plain(tp.title) : "") || "（未命名頁面）" };
    });
  };
  window.__tdh.createDatabases = async (token, parentId, onStep = () => {}) => {
    const T = (s) => [{ type: "text", text: { content: s } }];
    const opts = (names, color = "default") => ({ options: names.map(n => ({ name: n, color })) });
    const mk = async (title, icon, props) => (await nfetch("/databases", { method: "POST", body: { parent: { type: "page_id", page_id: parentId }, icon: { type: "emoji", emoji: icon }, title: T(title), properties: props } }, token)).id;
    onStep("建立「劇場の場館」…");
    const venue = await mk("劇場の場館", "🏛️", { "場館名稱": { title: {} }, "地區": { select: opts(["雙北地區", "桃竹苗地區", "中部地區", "南部地區", "東部地區", "海外地區"]) }, "地址": { rich_text: {} }, "官方網站": { url: {} }, "技術資料與圖面": { url: {} } });
    onStep("建立「劇場の劇團」…");
    const troupe = await mk("劇場の劇團", "🎭", { "劇團名稱": { title: {} }, "抬頭": { rich_text: {} }, "統編": { rich_text: {} }, "寄送地址": { rich_text: {} }, "聯絡人": { rich_text: {} }, "電話": { rich_text: {} } });
    onStep("建立「劇場のCrew」…");
    const crew = await mk("劇場のCrew", "👷", { "姓名": { title: {} }, "時段費": { number: { format: "number" } }, "時段費紀錄": { rich_text: {} }, "居住地區": { select: opts(["台北", "新北", "桃園", "台中", "台南", "高雄", "其他"]) }, "車號": { rich_text: {} }, "電話": { rich_text: {} }, "備註": { rich_text: {} } });
    onStep("建立「劇場の案子」…");
    const st = [["尚未開始", "gray"], ["等待製作確認", "gray"], ["全部完成", "default"]];
    for (let i = 1; i <= 4; i++) st.push([`全程缺${i}`, "blue"]);
    for (let i = 1; i <= 9; i++) st.push([`裝拆缺${i}`, "yellow"]);
    for (let i = 1; i <= 4; i++) st.push([`裝台缺${i}`, "green"]);
    for (let i = 1; i <= 5; i++) st.push([`拆台缺${i}`, "orange"]);
    for (let i = 1; i <= 4; i++) st.push([`裝車缺${i}`, "gray"]);
    for (let i = 1; i <= 3; i++) st.push([`卸車缺${i}`, "purple"]);
    const rel = (db) => ({ relation: { database_id: db, type: "dual_property", dual_property: {} } });
    const cases = await mk("劇場の案子", "🎪", {
      "案名": { title: {} }, "職位": { select: { options: [{ name: "負責人", color: "blue" }, { name: "Crew", color: "yellow" }] } },
      "劇團": rel(troupe), "進場日期": { date: {} }, "進場地點": rel(venue), "裝車時間": { date: {} }, "裝車地點": { rich_text: {} },
      "人力分配": { rich_text: {} }, "Crew 狀態": { multi_select: { options: st.map(([name, color]) => ({ name, color })) } },
      "問過的人": rel(crew), "摳的人": rel(crew), "負責人姓名": { rich_text: {} }, "負責人時段費": { number: { format: "number" } }, "負責人整筆費用": { number: { format: "number" } },
      "Crew時段費": { number: { format: "number" } }, "前置": { rich_text: {} }, "前置段數": { number: { format: "number" } }, "打卡": { rich_text: {} },
      "時段表資料夾": { url: {} }, "巡演": { select: { options: [] } }, "封存": { checkbox: {} },
    });
    // 把另一邊自動產生的關聯欄位改成好懂的名字
    onStep("整理關聯欄位…");
    const cs = (await nfetch(`/databases/${cases}`, {}, token)).properties;
    const renameBack = async (db, prop, name) => {
      const d = cs[prop] && cs[prop].relation && cs[prop].relation.dual_property;
      if (d && d.synced_property_id) await nfetch(`/databases/${db}`, { method: "PATCH", body: { properties: { [d.synced_property_id]: { name } } } }, token).catch(() => {});
    };
    await renameBack(troupe, "劇團", "劇場の案子"); await renameBack(venue, "進場地點", "劇場の案子");
    await renameBack(crew, "問過的人", "問過的案子"); await renameBack(crew, "摳的人", "做過的案子");
    // 範例案子（可以複製這頁當範本）
    onStep("建立範例案子…");
    const today = new Date(), d0 = new Date(today); d0.setDate(today.getDate() + 14);
    const d1 = new Date(d0); d1.setDate(d0.getDate() + 4); const dl = new Date(d0); dl.setDate(d0.getDate() - 1);
    const callout = (s, emoji) => ({ object: "block", type: "callout", callout: { rich_text: [{ type: "text", text: { content: s }, annotations: { bold: true } }], icon: { type: "emoji", emoji }, color: "gray_background" } });
    const row = (a, b) => ({ type: "table_row", table_row: { cells: [[{ type: "text", text: { content: a }, annotations: { bold: true } }], b ? [{ type: "text", text: { content: b } }] : []] } });
    const rows = [row("裝車", "")].concat([1, 2, 3, 4, 5].map(i => row(`Day ${i}`, ""))).concat([row("拆台", ""), row("卸車", "")]);
    await nfetch("/pages", { method: "POST", body: {
      parent: { database_id: cases }, icon: { type: "emoji", emoji: "📋" },
      properties: { "案名": { title: T("（範例）複製這頁當新案子") }, "職位": { select: { name: "負責人" } },
        "進場日期": { date: { start: isoDay(d0), end: isoDay(d1) } }, "裝車時間": { date: { start: isoDay(dl) } },
        "人力分配": { rich_text: T("全程2、裝拆2") }, "Crew 狀態": { multi_select: [{ name: "全程缺2" }, { name: "裝拆缺2" }] } },
      children: [
        { object: "block", type: "column_list", column_list: { children: [
          { object: "block", type: "column", column: { children: [callout("抬頭：\n統編：", "🧾"), callout("採購清單", "🛒"), { object: "block", type: "to_do", to_do: { rich_text: [] } }, callout("工具清單", "🔧"), { object: "block", type: "to_do", to_do: { rich_text: [] } }] } },
          { object: "block", type: "column", column: { children: [callout("地址：\n姓名：\n電話：", "✉️"), callout("舞台組人員 Call Time", "⏰"),
            { object: "block", type: "table", table: { table_width: 2, has_column_header: false, has_row_header: false, children: rows } }] } },
        ] } },
      ] } }, token);
    return { cases, crew, troupe, venue };
  };
  window.__tdh.DB_NAMES = DB_NAMES;

  // ---------- 管理畫面用：Notion 版的 list / create / update ----------
  const SC = T.SCHEMA;
  const dbName = (sch, name) => sch[name] ? name : ALIAS[name] && sch[ALIAS[name]] ? ALIAS[name] : null;
  function rawOf(kind, page, sch) {
    const o = { id: hex(page.id) };
    for (const [name, type] of SC[kind].fields) {
      const n = dbName(sch, name); if (!n || type === "content") continue;
      const p = page.properties[n]; if (!p) continue;
      switch (p.type) {
        case "title": case "rich_text": o[name] = plain(p[p.type]); break;
        case "number": o[name] = p.number; break;
        case "select": o[name] = p.select ? p.select.name : ""; break;
        case "multi_select": o[name] = (p.multi_select || []).map(x => x.name); break;
        case "relation": o[name] = (p.relation || []).map(x => hex(x.id)); break;
        case "date": o[name] = p.date ? { start: p.date.start.slice(0, 10), end: p.date.end ? p.date.end.slice(0, 10) : null } : null; break;
        case "checkbox": o[name] = !!p.checkbox; break;
        case "url": o[name] = p.url || ""; break;
        default: break;
      }
    }
    return o;
  }
  const toDbProps = (sch, vals) => {
    const o = {};
    for (const [k, v] of Object.entries(vals)) {
      const n = dbName(sch, k); if (!n) continue;
      if (n === "職位" && v === "負責人") { const ops = ((sch[n].select || {}).options || []).map(x => x.name); o[n] = ops.includes("負責人") ? "負責人" : ops.includes("TD") ? "TD" : v; }
      else o[n] = v;
    }
    return o;
  };
  async function ensureProp(kind, name) {   // 舊資料庫沒有「封存」這類新欄位 → 自動加上
    const dbId = cfg.db[kind], sch = await schemaOf(dbId);
    if (dbName(sch, name)) return;
    const type = (SC[kind].fields.find(f => f[0] === name) || [])[1];
    const def = type === "checkbox" ? { checkbox: {} } : type === "number" ? { number: { format: "number" } } : type === "url" ? { url: {} } : { rich_text: {} };
    await nfetch(`/databases/${dbId}`, { method: "PATCH", body: { properties: { [name]: def } } });
    delete schemas[dbId]; T.snap.drop(k => k === "schema:" + dbId);
  }
  T.nstore = {
    async fields(kind) { const sch = await schemaOf(cfg.db[kind]); return SC[kind].fields.filter(f => f[1] === "content" || dbName(sch, f[0])).map(f => f[0]); },
    async list(kind, fresh) {
      const dbId = cfg.db[kind];
      if (!fresh) { const sv = T.snap.get("list:" + dbId); if (sv) return sv; }
      const sch = await schemaOf(dbId), out = []; let cursor = null, g = 0;
      do {
        const r = await nfetch(`/databases/${dbId}/query`, { method: "POST", body: Object.assign({ page_size: 100 }, cursor ? { start_cursor: cursor } : {}) });
        out.push(...(r.results || []).map(p => rawOf(kind, p, sch)));
        cursor = r.has_more ? r.next_cursor : null;
      } while (cursor && g++ < 50);
      T.snap.set("list:" + dbId, out);
      return out;
    },
    async update(kind, id, vals) {
      for (const k of ["封存", "問人紀錄", "找人圈", "Crew 時段", "裝車時刻", "需要人數", "略過日期", "職稱"]) if (k in vals && SC[kind].fields.some(f => f[0] === k)) await ensureProp(kind, k);   // 舊資料庫沒有這些新欄位 → 自動加上
      const sch = await schemaOf(cfg.db[kind]);
      return updateProps(id, toDbProps(sch, vals));
    },
    async create(kind, vals, content) {
      const dbId = cfg.db[kind], sch = await schemaOf(dbId);
      const page = await nfetch("/pages", { method: "POST", body: { parent: { database_id: dbId }, properties: {} } });
      const tasks = [updateProps(page.id, toDbProps(sch, vals))];
      if (content) {
        const T2 = (x, b) => [Object.assign({ type: "text", text: { content: x } }, b ? { annotations: { bold: true } } : {})];
        const children = (content.notes || []).map(n => ({ object: "block", type: "paragraph", paragraph: { rich_text: T2(n) } }));
        if ((content.table || []).length) children.push(
          { object: "block", type: "callout", callout: { rich_text: T2(`${window.TEAM ? window.TEAM() : "舞台組"}人員 Call Time`, true), icon: { type: "emoji", emoji: "⏰" }, color: "gray_background" } },
          { object: "block", type: "table", table: { table_width: 2, has_column_header: false, has_row_header: false, children: content.table.map(r => ({ type: "table_row", table_row: { cells: [T2(r[0], true), r[1] ? T2(r[1]) : []] } })) } });
        if (children.length) tasks.push(nfetch(`/blocks/${page.id}/children`, { method: "PATCH", body: { children } }));
      }
      await Promise.all(tasks);
      return hex(page.id);
    },
    async remove(kind, id) { await nfetch(`/pages/${dashed(hex(id))}`, { method: "PATCH", body: { archived: true } }); },
    // 搬家用：頁面內文 → { notes: [段落文字], table: [[左, 右], ...] }
    async getContent(id) {
      const notes = [], table = [];
      const walk = async (bid, depth) => {
        for (const b of await children(bid)) {
          const v = b[b.type] || {};
          if (b.type === "table") { if (!table.length) for (const r of await children(b.id)) if (r.type === "table_row") table.push((r.table_row.cells || []).slice(0, 2).map(c => plain(c))); continue; }
          if (b.type === "callout" && /Call\s*Time/i.test(plain(v.rich_text))) continue;
          if (v.rich_text) notes.push(plain(v.rich_text));
          if (b.has_children && depth < 3 && b.type !== "child_page" && b.type !== "child_database") await walk(b.id, depth + 1);
        }
      };
      await walk(dashed(hex(id)), 0);
      while (notes.length && !notes[notes.length - 1].trim()) notes.pop();
      return { notes, table: table.map(r => [r[0] || "", r[1] || ""]) };
    },
    url: () => "",
  };
  // 寫入後：這一類的列表快照、主畫面的查詢快照作廢
  ["update", "create", "remove"].forEach(fn => {
    const f0 = T.nstore[fn];
    T.nstore[fn] = async function (kind, id) {
      const out = await f0.apply(this, arguments);
      const pid = fn === "create" ? "" : String(id || "").replace(/-/g, "").toLowerCase();
      for (const key of [...cache.keys()]) if (key.startsWith("notion-query-data-sources|") || (pid && key.replace(/-/g, "").toLowerCase().includes(pid))) cache.delete(key);
      T.snap.drop(key => key === "list:" + cfg.db[kind] || key.startsWith("t:notion-query-data-sources|") || (pid && key.startsWith("t:notion-fetch|") && key.replace(/-/g, "").toLowerCase().includes(pid)));
      return out;
    };
  });
  T.store = () => (isGoogle() ? T.gstore : T.nstore);
})();
