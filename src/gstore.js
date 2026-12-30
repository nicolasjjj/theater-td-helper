// 劇場幫幫｜雲端資料（存在劇場幫幫的 Cloudflare D1 資料庫，用 Google 登入辨識身分）
// 每一筆資料：{ id, kind, v: { 欄位名稱: 值 } }，值的格式和以前的 Google 試算表一樣（日期 "起~迄"、關聯 "id,id"、多選 "a、b"、內文 JSON）。
// 對網頁本體提供和 Notion 版一樣的格式（view 查詢、頁面內文、更新欄位、更新 Call Time 表格）。
// 舊的 Notion／Google 試算表資料：importFrom() 一次搬進來。
(() => {
  const T = window.__tdh, S = T.SCHEMA;
  const KINDS = ["cases", "crew", "venue", "troupe"];
  const DATA_NAME = "劇場幫幫資料";
  const SS = (id) => `https://sheets.googleapis.com/v4/spreadsheets/${id}`;
  const err = (code, message) => Object.assign(new Error(message), { code });
  const U = (id) => "app://" + id;
  const idOf = (u) => { const m = String(u || "").replace(/-/g, "").match(/[0-9a-f]{32}/i); return m ? m[0].toLowerCase() : ""; };
  const typeOf = (kind, name) => { const f = S[kind].fields.find(x => x[0] === name); return f ? f[1] : null; };
  const colL = (n) => { let s = ""; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

  // ---------- 準備雲端資料：第一次用會放進常用場館；舊資料可以從 Notion 或 Google 試算表搬過來 ----------
  async function ensure(onStep = () => {}) {
    onStep("連線到劇場幫幫雲端…");
    await T.google.session();
    const c = await load(true);
    T.setCfg({ cloudReady: true });
    return c;
  }
  const isEmpty = (c) => KINDS.every(k => !c[k].rows.length);
  async function seedNew(onStep = () => {}) {
    onStep("放進常用場館…");
    try { await addBuiltinVenues(true); } catch (e) { console.warn("內建場館沒放成功", e); }
  }

  // ---------- 讀取：一次讀回自己全部的資料（寫入時同步更新記憶體） ----------
  let cache = null, loading = null;
  const SNAPK = "c:data";
  function drop() { cache = null; T.snap.drop(k => k === SNAPK); }
  async function load(force) {
    if (!force && cache) return cache;
    if (!force && !cache && !loading) { const sv = T.snap.get(SNAPK); if (sv) { cache = build(sv.r, sv.at); cache.snap = true; return cache; } }
    if (loading) { if (!force) return loading; try { await loading; } catch (e) {} if (loading) return loading; }
    loading = (async () => {
      const r = await T.google.cloud("");
      T.snap.set(SNAPK, { at: Date.now(), r });
      cache = build(r, Date.now());
      // 舊使用者：第一次用到新版時，把內建常用場館補進去（只補沒有的）
      try { if (T.cfg.named && !localStorage.getItem("tdh.venues:c:" + T.cfg.cloud)) setTimeout(() => addBuiltinVenues().then(n => { if (n && T.toast) T.toast(`已加入 ${n} 個常用場館`); }).catch(() => {}), 2000); } catch (e) {}
      try { if (T.cfg.named && !localStorage.getItem("tdh.vdedup:" + T.cfg.cloud)) setTimeout(() => dedupeVenues().then(n => { if (n && T.toast) T.toast(`已合併 ${n} 個重複的場館`); }).catch(() => {}), 6000); } catch (e) {}
      return cache;
    })().finally(() => { loading = null; });
    return loading;
  }
  const loadW = () => load(!cache || !!cache.snap);
  async function recOf(id) {
    let c = await loadW(), rec = c.byId[idOf(id)];
    if (!rec) { c = await load(true); rec = c.byId[idOf(id)]; }
    return rec;
  }
  function build(r, at) {
    const c = { at, byId: {}, prefs: r.prefs || null };
    KINDS.forEach(k => { c[k] = { rows: [] }; });
    (r.records || []).forEach(x => {
      if (!c[x.kind]) return;
      const rec = { id: x.id, kind: x.kind, v: x.v || {} };
      c[x.kind].rows.push(rec); c.byId[x.id] = rec;
    });
    return c;
  }
  const ops = async (list) => { for (let i = 0; i < list.length; i += 200) await T.google.cloud("/ops", { ops: list.slice(i, i + 200) }); };

  // ---------- 一列資料 → 網頁本體看得懂的格式（和 Notion 版相同） ----------
  const splitIds = (s) => String(s || "").split(/[,\s]+/).map(x => x.trim()).filter(Boolean);
  const splitList = (s) => { const t = String(s || "").trim(); if (!t) return []; if (t.startsWith("[")) { try { return JSON.parse(t); } catch (e) {} } return t.split(/\s*[、,]\s*/).filter(Boolean); };
  const dateParts = (s) => { const t = String(s || "").trim(); if (!t) return [null, null]; const m = t.split(/\s*[~～]\s*/); return [m[0] || null, m[1] || null]; };
  function flat(rec) {
    const o = { url: U(rec.id) };
    for (const [name, type] of S[rec.kind].fields) {
      const k = T.ALIAS[name] || name, v = rec.v[name];
      if (type === "content") continue;
      if (type === "number") o[k] = v === "" || v === undefined || isNaN(+v) ? null : +v;
      else if (type === "multi") o[k] = JSON.stringify(splitList(v));
      else if (type.startsWith("rel:")) o[k] = JSON.stringify(splitIds(v).map(U));
      else if (type === "date") { const [a, b] = dateParts(v); o[`date:${k}:start`] = a; o[`date:${k}:end`] = b; }
      else if (type === "checkbox") o[k] = v === true || String(v).toUpperCase() === "TRUE" ? "__YES__" : "__NO__";
      else if (type === "select") o[k] = k === "職位" && T.LEAD.includes(v) ? "TD" : (v === "" ? null : String(v));
      else o[k] = v === undefined ? "" : String(v);
    }
    return o;
  }
  // 給管理畫面：每個欄位的原始值（日期 {start,end}、關聯 id 陣列、多選陣列）
  function raw(rec) {
    const o = { id: rec.id };
    for (const [name, type] of S[rec.kind].fields) {
      const v = rec.v[name];
      if (type === "content") continue;
      if (type === "number") o[name] = v === "" || v === undefined || isNaN(+v) ? null : +v;
      else if (type === "multi") o[name] = splitList(v);
      else if (type.startsWith("rel:")) o[name] = splitIds(v);
      else if (type === "date") { const [a, b] = dateParts(v); o[name] = a ? { start: a, end: b } : null; }
      else if (type === "checkbox") o[name] = v === true || String(v).toUpperCase() === "TRUE";
      else o[name] = v === undefined ? "" : String(v);
    }
    return o;
  }

  const isoDay = T.isoDay;
  async function queryView(view) {
    const key = String(view).replace("view://", "").toUpperCase();
    const kind = { TD: "cases", NEED: "cases", DONE: "cases", CREW: "crew", TROUPE: "troupe", VENUE: "venue" }[key];
    if (!kind) throw err("tool_error", "unknown view " + view);
    const c = await load();
    let rows = c[kind].rows.slice();
    if (kind === "cases") {
      const today = isoDay(new Date()), wa = new Date(); wa.setDate(wa.getDate() - 7); const weekAgo = isoDay(wa);
      // Call 人（NEED）只列我帶人的案子；打卡、結案連我當 Crew 的案子也列
      rows = rows.filter(r => { const v = raw(r); return !v["封存"] && (key !== "NEED" || !v["職位"] || T.LEAD.includes(v["職位"])) && v["進場日期"]; });
      if (key === "DONE") rows = rows.filter(r => raw(r)["進場日期"].start <= today).sort((a, b) => raw(b)["進場日期"].start.localeCompare(raw(a)["進場日期"].start));
      else rows = rows.filter(r => raw(r)["進場日期"].start >= weekAgo).sort((a, b) => raw(a)["進場日期"].start.localeCompare(raw(b)["進場日期"].start));
      if (key === "NEED") rows = rows.filter(r => !raw(r)["Crew 狀態"].includes("全部完成"));
    } else {
      const t = S[kind].fields[0][0];
      rows.sort((a, b) => String(a.v[t]).localeCompare(String(b.v[t]), "zh-Hant"));
    }
    return { results: rows.map(flat), has_more: false, next_cursor: null };
  }

  // ---------- 內文：備註文字＋Call Time 表格 ----------
  const escH = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const unescH = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const contentOf = (rec) => { try { const j = JSON.parse(rec.v["內容"] || "{}"); return { notes: j.notes || [], table: j.table || [] }; } catch (e) { return { notes: [], table: [] }; } };
  async function fetchText(id) {
    const c = await load(), rec = c.byId[idOf(id)];
    if (!rec) throw err("not_found", "找不到這個案子");
    const ct = contentOf(rec);
    const lines = ct.notes.map(n => `<p>${escH(n).replace(/\n/g, "<br>")}</p>`);
    if (ct.table.length) {
      lines.push(`<p><b>${window.TEAM ? window.TEAM() : "舞台組"}人員 Call Time</b></p>`, "<table>");
      ct.table.forEach((r, i) => { lines.push(`<tr data-b="ROW${i}">`); r.forEach((cell, j) => lines.push(`<td>\n${j === 0 ? "<b>" + escH(cell) + "</b>" : escH(cell).replace(/\n/g, "<br>")}\n</td>`)); lines.push("</tr>"); });
      lines.push("</table>");
    }
    return lines.join("\n");
  }
  async function updateContent(pageId, updates) {
    const c = await load(true), rec = c.byId[idOf(pageId)];
    if (!rec) throw err("not_found", "找不到這個案子");
    const ct = contentOf(rec), warnings = [];
    for (const u of updates || []) {
      const i = +((String(u.old_str).match(/data-b="ROW(\d+)"/) || [])[1]);
      if (isNaN(i) || !ct.table[i]) { warnings.push("row not found"); continue; }
      ct.table[i] = [...String(u.new_str).matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => unescH(m[1].replace(/^\s*\n|\n\s*$/g, "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")).trim());
    }
    await writeFields(rec, { "內容": JSON.stringify(ct) });
    return { warnings };
  }

  // ---------- 寫入 ----------
  function cellOf(kind, name, v) {
    const type = typeOf(kind, name) || "text";
    if (v === null || v === undefined) return "";
    if (type === "number") return v === "" || isNaN(+v) ? "" : +v;
    if (type === "multi") { const a = Array.isArray(v) ? v : (() => { try { return JSON.parse(v); } catch (e) { return [v]; } })(); return a.join("、"); }
    if (type.startsWith("rel:")) { const a = Array.isArray(v) ? v : typeof v === "string" && v.startsWith("[") ? JSON.parse(v) : [v]; return a.map(idOf).filter(Boolean).join(","); }
    if (type === "date") return typeof v === "string" ? v : v.start ? v.start + (v.end && v.end !== v.start ? "~" + v.end : "") : "";
    if (type === "checkbox") return v === true || v === "__YES__";
    if (type === "content") return typeof v === "string" ? v : JSON.stringify(v);
    return String(v);
  }
  // ---------- Crew 改名（2026-12-30）：Call Time 表格、打卡、備註等是用「名字」記的，改名時一起換 ----------
  function renameIn(v, a, b) {   // v＝一個案子的欄位；回傳要改的欄位
    const out = {}, json = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
    const swap = (x) => String(x || "").trim() === a ? b : x;
    const cell = (s) => {   // 一格裡的多個名字（、,，換行、/ 或空白隔開）
      let hit = false;
      const parts = String(s || "").split(/([、,，\n\/]+)/).map((p, i) => {
        if (i % 2) return p;
        if (p.trim() === a) { hit = true; return b; }
        if (/\s/.test(a)) return p;
        return p.split(/(\s+)/).map(q => q === a ? (hit = true, b) : q).join("");
      });
      if (!hit) return s;
      const seen = new Set(); let res = "", sep = "";
      parts.forEach((p, i) => { if (i % 2) { sep = p; return; } const k = p.trim(); if (k === b && seen.has(k)) return; if (k) seen.add(k); res += (res ? sep : "") + p; });
      return res;
    };
    const table = (rows) => rows.map(r => r.map((x, i) => i ? cell(x) : x));
    const put = (f, s) => { if (s !== String(v[f] || "")) out[f] = s; };
    const ct = json(v["內容"]);
    if (ct && Array.isArray(ct.table)) { const t = table(ct.table); if (JSON.stringify(t) !== JSON.stringify(ct.table)) out["內容"] = JSON.stringify(Object.assign({}, ct, { table: t })); }
    const bk = json(v["Call Time 備份"]);   // 還原備份時也要是新名字
    if (Array.isArray(bk)) { const n = bk.map(x => Object.assign({}, x, { rows: table(x.rows || []) })); if (JSON.stringify(n) !== JSON.stringify(bk)) out["Call Time 備份"] = JSON.stringify(n); }
    ["Crew 備註", "Crew 時段"].forEach(f => {
      const m = json(v[f]); if (!m || !Object.prototype.hasOwnProperty.call(m, a)) return;
      if (!Object.prototype.hasOwnProperty.call(m, b)) m[b] = m[a];
      delete m[a]; out[f] = JSON.stringify(m);
    });
    const att = json(v["我的出席"]);
    if (att) {
      const n = Object.assign({}, att);
      if (n.sub) n.sub = swap(n.sub);
      if (n.subs) n.subs = Object.fromEntries(Object.entries(n.subs).map(([k, x]) => [k, swap(x)]));
      if (JSON.stringify(n) !== JSON.stringify(att)) out["我的出席"] = JSON.stringify(n);
    }
    ["負責人姓名", "找我的人"].forEach(f => put(f, String(swap(v[f] || ""))));
    // 打卡：例外人員「名字 …」、時段費「$名字 金額」、前置「&名字 內容」
    put("打卡", String(v["打卡"] || "").split(/(<br\s*\/?>|\n)/).map((line, i) => {
      if (i % 2) return line;
      const m = line.match(/^(\s*(?:\\*\$|&)?)(\S+)([\s\S]*)$/);
      return m && m[2] === a ? m[1] + b + m[3] : line;
    }).join(""));
    return out;
  }
  async function renameCrew(a, b) {
    const c = await load(true), list = [];
    c.cases.rows.forEach(rec => { const patch = renameIn(rec.v, a, b); if (Object.keys(patch).length) list.push({ rec, patch }); });
    if (list.length) await ops(list.map(x => ({ op: "put", kind: "cases", id: x.rec.id, v: x.patch })));
    list.forEach(x => { Object.assign(x.rec.v, x.patch); if (T.cal && x.patch["我的出席"] !== undefined) T.cal.changed(x.rec.id); });
    T.snap.drop(k => k === SNAPK);
    return list.length;
  }
  async function writeFields(rec, vals) {
    const oldName = rec.kind === "crew" ? String(rec.v["姓名"] || "").trim() : "", newName = String(vals["姓名"] || "").trim();
    let rename = !!(oldName && newName && oldName !== newName);
    if (rename) {
      const others = (await load()).crew.rows.filter(r => r.id !== rec.id).map(r => String(r.v["姓名"] || "").trim());
      if (others.includes(newName)) throw err("duplicate", `名單裡已經有「${newName}」了`);
      if (others.includes(oldName)) rename = false;   // 同名的還有別人：分不出表格上是誰，只改這一筆
    }
    const patch = {};
    for (const [name, v] of Object.entries(vals)) {
      if (!typeOf(rec.kind, name)) continue;
      const cell = cellOf(rec.kind, name, v);
      rec.v[name] = cell; patch[name] = cell;
    }
    if (Object.keys(patch).length) await ops([{ op: "put", kind: rec.kind, id: rec.id, v: patch }]);
    T.snap.drop(k => k === SNAPK);
    if (rename) {
      try { await renameCrew(oldName, newName); }
      catch (e) {   // 案子沒改成功：名字改回去，再存一次就會整個重做
        rec.v["姓名"] = oldName; await ops([{ op: "put", kind: "crew", id: rec.id, v: { "姓名": oldName } }]); T.snap.drop(k => k === SNAPK); throw e;
      }
      document.dispatchEvent(new CustomEvent("tdh:crew-renamed"));
    }
    if (rec.kind === "cases" && T.cal && ["案名", "進場日期", "裝車時間", "裝車時刻", "裝車地點", "進場地點", "劇團", "人力分配", "我的出席", "職位", "略過日期"].some(f => f in patch)) T.cal.changed(rec.id);
  }
  async function updateProps(pageId, props) {
    const rec = await recOf(pageId);
    if (!rec) throw err("not_found", "找不到這筆資料");
    const vals = {};
    for (const [k, v] of Object.entries(props)) vals[T.BACK[k] || k] = v;
    await writeFields(rec, vals);
    return { ok: true };
  }
  const fullRow = (kind, props, content) => {
    const v = {};
    for (const [name] of S[kind].fields) v[name] = name === "內容" ? (content ? JSON.stringify(content) : "") : props[name] !== undefined ? cellOf(kind, name, props[name]) : "";
    return v;
  };
  async function create(kind, props, content) {
    const c = await loadW(), id = T.hex32(), v = fullRow(kind, props, content);
    await ops([{ op: "set", kind, id, v }]);
    const rec = { id, kind, v };
    c[kind].rows.push(rec); c.byId[id] = rec; T.snap.drop(k => k === SNAPK);
    if (kind === "cases" && T.cal) T.cal.changed(id);
    return id;
  }
  // 複製案子（2026-12-26）：帶走案子資訊和 Call Time 表格，不帶打卡、結案、支出、問人紀錄、繳交清單、備份
  const NO_COPY = ["打卡", "前置", "前置段數", "支出", "時段表資料夾", "時段表試算表", "問人紀錄", "資料繳交", "Call Time 備份", "封存"];
  async function duplicate(srcId) {
    await load(true);
    const src = await recOf(srcId);
    if (!src || src.kind !== "cases") throw err("not_found", "找不到這個案子");
    const c = await loadW(), id = T.hex32(), v = Object.assign({}, src.v);
    NO_COPY.forEach(k => { if (k in v) v[k] = ""; });
    v["案名"] = `${String(v["案名"] || "").trim() || "（未命名）"} 的副本`;
    await ops([{ op: "set", kind: "cases", id, v }]);
    const rec = { id, kind: "cases", v };
    c.cases.rows.push(rec); c.byId[id] = rec; T.snap.drop(k => k === SNAPK);
    if (T.cal) T.cal.changed(id);
    return id;
  }
  async function remove(kind, id) {
    const h = idOf(id); if (!h) return;
    await ops([{ op: "del", id: h }]);
    if (cache && cache.byId[h]) { const rec = cache.byId[h]; delete cache.byId[h]; cache[rec.kind].rows = cache[rec.kind].rows.filter(r => r !== rec); }
    T.snap.drop(k => k === SNAPK);
    if (kind === "cases" && T.cal) T.cal.changed(h);
  }

  // ---------- 個人設定也存在雲端：換手機、刪了主畫面圖示，登入同一個 Google 帳號就回來 ----------
  const PREF_KEYS = ["tdName", "role", "team", "lead", "use", "theme", "calId", "calOn", "svy"];   // svy：問卷問過了（2026-12-18，跟著帳號走，換裝置不再問）
  async function prefsGet() {
    try { const c = await load(true); const p = c.prefs; if (!p) return null; const o = {}; PREF_KEYS.forEach(k => { if (p[k] !== undefined) o[k] = p[k] || ""; }); return o; }
    catch (e) { return null; }
  }
  async function prefsSet(o) {
    if (!T.cfg.gSession && !T.cfg.gRefresh) return;
    const p = Object.fromEntries(PREF_KEYS.map(k => [k, o[k] ?? ""]));
    if (!p.svy && cache && cache.prefs && cache.prefs.svy) p.svy = cache.prefs.svy;   // 這台還不知道問過了：不要把雲端的紀錄洗掉
    await T.google.cloud("/prefs", { prefs: p });
    if (cache) cache.prefs = Object.assign({}, cache.prefs, p);
  }
  // 2026-12-18：問卷「問過了」存在帳號裡。只改這一格，其他設定照雲端原本的（這台的設定可能比較舊）
  async function surveyGet() { const c = await loadW(); return (c.prefs && c.prefs.svy) || ""; }
  async function surveySet(v) {
    const c = await loadW();
    if (!c.prefs) return prefsSet(Object.assign({}, T.cfg, { svy: v }));
    const p = Object.assign({}, c.prefs, { svy: v });
    await T.google.cloud("/prefs", { prefs: p }); c.prefs = p;
  }
  // ---------- 內建常用場館：沒有的才補上，每個帳號只做一次 ----------
  // 2026-12-03：第一次設定和背景補場館同時跑會各補一次 → 場館重複；同時間只跑一個
  let builtinBusy = null;
  function addBuiltinVenues(force) { if (!builtinBusy) builtinBusy = addBuiltinVenues0(force).finally(() => { builtinBusy = null; }); return builtinBusy; }
  // 已經重複的場館：同名的合成一筆（案子改指到留下的那筆），每台裝置每個帳號做一次
  async function dedupeVenues() {
    const key = "tdh.vdedup:" + T.cfg.cloud; if (localStorage.getItem(key)) return 0;
    if (builtinBusy) await builtinBusy;
    const c = await load(true), byName = {}, uses = {};
    c.cases.rows.forEach(r => splitIds(r.v["進場地點"]).forEach(x => { uses[x] = (uses[x] || 0) + 1; }));
    c.venue.rows.forEach(r => { const n = String(r.v["場館名稱"] || "").trim(); if (n) (byName[n] = byName[n] || []).push(r); });
    const op = [];
    Object.values(byName).filter(g => g.length > 1).forEach(g => {
      g.sort((a, b) => (uses[b.id] || 0) - (uses[a.id] || 0) || (String(b.v["地址"] || "").length - String(a.v["地址"] || "").length));
      const keep = g[0], gone = new Set(g.slice(1).map(r => r.id));
      c.cases.rows.forEach(r => { const ids = splitIds(r.v["進場地點"]); if (ids.some(x => gone.has(x))) op.push({ op: "put", kind: "cases", id: r.id, v: { "進場地點": [...new Set(ids.map(x => gone.has(x) ? keep.id : x))].join(",") } }); });
      gone.forEach(id => op.push({ op: "del", id }));
    });
    if (op.length) { await ops(op); drop(); }
    try { localStorage.setItem(key, "1"); } catch (e) {}
    return op.filter(o => o.op === "del").length;
  }
  async function addBuiltinVenues0(force) {
    const key = "tdh.venues:c:" + T.cfg.cloud;
    if (!force && localStorage.getItem(key)) return 0;
    const c = await load(true), have = new Set(c.venue.rows.map(r => String(r.v["場館名稱"] || "").trim()));
    const add = (T.BUILTIN_VENUES || []).filter(([n]) => !have.has(n));
    if (add.length) { await ops(add.map(([n, a]) => ({ op: "set", kind: "venue", id: T.hex32(), v: fullRow("venue", { "場館名稱": n, "地區": a }) }))); drop(); }
    try { localStorage.setItem(key, "1"); } catch (e) {}
    return add.length;
  }

  // ---------- 搬家：把舊的 Notion 或 Google 試算表資料搬進雲端（id 不變，關聯照樣連得起來） ----------
  async function readSheet(id) {
    const r = await T.google.api(`${SS(id)}/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&` + KINDS.map(k => "ranges=" + encodeURIComponent(`'${S[k].tab}'!A1:AZ5000`)).join("&"));
    const out = [];
    KINDS.forEach((k, i) => {
      const vals = (r.valueRanges[i] || {}).values || [];
      let hi = vals.findIndex(v => String((v || [])[0] || "").trim() === "id"); if (hi < 0) return;
      const head = vals[hi];
      for (let j = hi + 1; j < vals.length; j++) {
        const row = vals[j] || [], rid = String(row[0] || "").trim();
        if (!/^[0-9a-f]{32}$/.test(rid)) continue;
        const v = {}; head.forEach((h, x) => { if (h && h !== "id" && typeOf(k, h)) v[h] = row[x] === undefined ? "" : row[x]; });
        out.push({ kind: k, id: rid, v: Object.assign(fullRow(k, {}), v) });
      }
    });
    return out;
  }
  async function readNotion(onStep) {
    const out = [];
    for (const k of KINDS) {
      onStep(`讀取 Notion：${S[k].label}…`);
      const rows = await T.nstore.list(k, true);
      for (const r of rows) {
        const props = Object.assign({}, r); delete props.id;
        let content = null;
        if (k === "cases") { onStep(`讀取 Notion：${props["案名"] || "案子"} 的 Call Time…`); try { content = await T.nstore.getContent(r.id); } catch (e) { content = null; } }
        out.push({ kind: k, id: r.id, v: fullRow(k, props, content) });
      }
    }
    return out;
  }
  const TFLD = { crew: "姓名", venue: "場館名稱", troupe: "劇團名稱" };
  async function importFrom(src, onStep = () => {}) {
    const recs = src === "notion" ? await readNotion(onStep) : await readSheet(T.cfg.gData);
    onStep(`搬進雲端（${recs.length} 筆）…`);
    // 雲端已經有同名的場館／劇團／Crew（例如內建的常用場館），而且沒有案子用到它 → 用搬過來的那筆取代，不會變成兩筆
    const c = await load(true), del = [];
    const used = new Set(); c.cases.rows.forEach(r => ["劇團", "進場地點", "問過的人", "摳的人"].forEach(f => splitIds(r.v[f]).forEach(x => used.add(x))));
    recs.forEach(x => { if (x.kind !== "cases") x.v[TFLD[x.kind]] = String(x.v[TFLD[x.kind]] ?? "").trim(); });
    const incoming = new Set(recs.map(x => x.id));
    for (const x of recs) {
      if (x.kind === "cases") continue;
      const nm = x.v[TFLD[x.kind]];
      c[x.kind].rows.forEach(r => { if (r.id !== x.id && !incoming.has(r.id) && !used.has(r.id) && String(r.v[TFLD[x.kind]] || "").trim() === nm && nm) del.push({ op: "del", id: r.id }); });
    }
    await ops(recs.map(x => ({ op: "set", kind: x.kind, id: x.id, v: x.v })).concat(del));
    drop();
    return recs.length;
  }
  // ---------- 每個案子的 Crew 備註：{ 名字: 筆記 }（例如「先留時間，扣打還沒確定」） ----------
  const memoOf = (rec) => { try { return JSON.parse((rec && rec.v["Crew 備註"]) || "{}") || {}; } catch (e) { return {}; } };
  async function getMemo(caseId) { return memoOf(await recOf(caseId)); }
  async function setMemo(caseId, name, text) {
    const rec = await recOf(caseId); if (!rec || !name) return;
    const m = memoOf(rec); text = String(text || "").trim();
    if ((m[name] || "") === text) return;
    if (text) m[name] = text; else delete m[name];
    await writeFields(rec, { "Crew 備註": Object.keys(m).length ? JSON.stringify(m) : "" });
  }
  T.gstore = {
    getMemo, setMemo, renameIn,
    prefsGet, prefsSet, surveyGet, surveySet, addBuiltinVenues, importFrom, seedNew, isEmpty,
    ensure, load, queryView, fetchText, updateContent, updateProps, create, duplicate, remove,
    async list(kind, fresh) { const c = await load(!!fresh); return c[kind].rows.map(raw); },
    async update(kind, id, vals) { const rec = await recOf(id); if (!rec) throw err("not_found", "找不到這筆資料"); await writeFields(rec, vals); },
    async getContent(id) { const c = await load(); const rec = c.byId[idOf(id)]; return rec ? contentOf(rec) : { notes: [], table: [] }; },
    url: () => "",
    invalidate() { drop(); },
  };
})();
