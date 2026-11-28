// 劇場幫幫｜用 Google 試算表當資料庫（給不用 Notion 的人）
// 資料放在使用者自己的雲端硬碟「劇場幫幫 / 劇場幫幫資料」：分頁「案子、人員、場館、劇團」，第一列是欄位名稱，A 欄是 id。
// 對網頁本體提供和 Notion 版一樣的格式（view 查詢、頁面內文、更新欄位、更新 Call Time 表格）。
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

  // ---------- 找到或建立資料試算表 ----------
  async function ensure(onStep = () => {}) {
    const G = T.google;
    if (T.cfg.gData && await G.fileOk(T.cfg.gData)) { await fixHeaders(T.cfg.gData); return T.cfg.gData; }
    onStep("在你的雲端硬碟找「劇場幫幫資料」…");
    const q = `name = '${DATA_NAME}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`;
    const r = await G.api("https://www.googleapis.com/drive/v3/files?" + new URLSearchParams({ q, fields: "files(id,name,createdTime)", orderBy: "createdTime", pageSize: "5" }));
    if (r.files && r.files[0]) { T.setCfg({ gData: r.files[0].id }); await fixHeaders(r.files[0].id); return r.files[0].id; }
    onStep("建立「劇場幫幫」資料夾…");
    const root = await G.rootFolder();
    onStep("建立「劇場幫幫資料」試算表…");
    const f = await G.api("https://www.googleapis.com/drive/v3/files?fields=id", { method: "POST", body: { name: DATA_NAME, mimeType: "application/vnd.google-apps.spreadsheet", parents: [root] } });
    const id = f.id;
    const meta = await G.api(`${SS(id)}?fields=sheets.properties.sheetId`);
    const first = ((meta.sheets || [])[0] || { properties: { sheetId: 0 } }).properties.sheetId || 0;
    const sid = { cases: first, crew: 101, venue: 102, troupe: 103 };
    const reqs = [{ updateSheetProperties: { properties: { sheetId: first, title: S.cases.tab }, fields: "title" } }];
    ["crew", "venue", "troupe"].forEach((k, i) => reqs.push({ addSheet: { properties: { sheetId: sid[k], title: S[k].tab, index: i + 1 } } }));
    KINDS.forEach(k => reqs.push(
      { updateSheetProperties: { properties: { sheetId: sid[k], gridProperties: { frozenRowCount: 1, frozenColumnCount: 2 } }, fields: "gridProperties.frozenRowCount,gridProperties.frozenColumnCount" } },
      { repeatCell: { range: { sheetId: sid[k], startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColorStyle: { rgbColor: { red: 0.93, green: 0.96, blue: 0.95 } } } }, fields: "userEnteredFormat.textFormat.bold,userEnteredFormat.backgroundColorStyle" } },
      { updateDimensionProperties: { range: { sheetId: sid[k], dimension: "COLUMNS", startIndex: 0, endIndex: 1 }, properties: { hiddenByUser: true }, fields: "hiddenByUser" } }));
    onStep("建立分頁…");
    await G.api(`${SS(id)}:batchUpdate`, { method: "POST", body: { requests: reqs } });
    await G.api(`${SS(id)}/values:batchUpdate`, { method: "POST", body: { valueInputOption: "RAW", data: KINDS.map(k => ({ range: `'${S[k].tab}'!A1`, values: [["id"].concat(S[k].fields.map(f => f[0]))] })) } });
    T.setCfg({ gData: id });
    cache = null;
    onStep("放進常用場館…");
    try { await addBuiltinVenues(true); } catch (e) { console.warn("內建場館沒放成功", e); }
    onStep("建立範例案子…");
    const today = new Date(), d0 = new Date(today); d0.setDate(today.getDate() + 14);
    const d1 = new Date(d0); d1.setDate(d0.getDate() + 4); const dl = new Date(d0); dl.setDate(d0.getDate() - 1);
    const st = T.isoDay(d0), en = T.isoDay(d1), ld = T.isoDay(dl);
    await create("cases", { "案名": "（範例）可以刪掉或改成你的案子", "職位": "負責人", "進場日期": { start: st, end: en }, "裝車時間": { start: ld },
      "人力分配": "全程2、裝拆2", "Crew 狀態": ["全程缺2", "裝拆缺2"] }, { notes: ["抬頭：", "統編："], table: T.callRows(st, en, ld) });
    return id;
  }
  // 舊的資料表少了新欄位 → 自動補在最右邊
  async function fixHeaders(id) {
    const r = await T.google.api(`${SS(id)}/values:batchGet?` + KINDS.map(k => "ranges=" + encodeURIComponent(`'${S[k].tab}'!A1:AZ30`)).join("&"));
    const data = [];
    KINDS.forEach((k, i) => {
      const vals = (r.valueRanges[i] || {}).values || [];
      let hi = vals.findIndex(v => String((v || [])[0] || "").trim() === "id"); if (hi < 0) hi = 0;
      const head = vals[hi] || [];
      const miss = ["id"].concat(S[k].fields.map(f => f[0])).filter(n => !head.includes(n));
      if (miss.length) data.push({ range: `'${S[k].tab}'!${colL(head.length)}${hi + 1}`, values: [miss] });
    });
    if (data.length) await T.google.api(`${SS(id)}/values:batchUpdate`, { method: "POST", body: { valueInputOption: "RAW", data } });
  }

  // ---------- 讀取（快取 15 秒，寫入時同步更新快取） ----------
  let cache = null, loading = null;
  // 沒有要求重新讀取時：先用記憶體，再用手機裡的快照（打開 app 不用等）；寫入一定先讀最新
  function drop() { cache = null; T.snap.drop(k => k === "g:data"); }
  async function load(force) {
    if (!force && cache) return cache;
    if (!force && !cache && !loading) { const sv = T.snap.get("g:data"); if (sv) { cache = build(sv.r, sv.at); cache.snap = true; return cache; } }
    if (loading) { if (!force) return loading; try { await loading; } catch (e) {} if (loading) return loading; }
    loading = (async () => {
      const id = T.cfg.gData; if (!id) throw err("not_configured", "還沒設定資料");
      const r = await T.google.api(`${SS(id)}/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&` + KINDS.map(k => "ranges=" + encodeURIComponent(`'${S[k].tab}'!A1:AZ5000`)).join("&"));
      let rr = r;
      const missing = KINDS.some((k, i) => { const v = (r.valueRanges[i] || {}).values || []; const hd = v.find(x => String((x || [])[0] || "").trim() === "id") || []; return hd.length && S[k].fields.some(f => !hd.includes(f[0])); });
      if (missing) { try { await fixHeaders(id); } catch (e) {} }
      if (await repair(id, r) || missing) rr = await T.google.api(`${SS(id)}/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&` + KINDS.map(k => "ranges=" + encodeURIComponent(`'${S[k].tab}'!A1:AZ5000`)).join("&"));
      T.snap.set("g:data", { at: Date.now(), r: rr });
      cache = build(rr, Date.now());
      // 舊使用者：第一次用到新版時，把內建常用場館補進去（只補沒有的）
      try { if (T.cfg.named && !localStorage.getItem("tdh.venues:" + id)) setTimeout(() => addBuiltinVenues().then(n => { if (n && T.toast) T.toast(`已加入 ${n} 個常用場館`); }).catch(() => {}), 2000); } catch (e) {}
      return cache;
    })().finally(() => { loading = null; });
    return loading;
  }
  // ---------- 自動修復：資料被寫歪（標題不在第 1 列、整列跑到右邊）就整理回來，整理前先備份成新分頁 ----------
  const isId = (x) => /^[0-9a-f]{32}$/.test(String(x || "").trim());
  async function repair(id, r) {
    const fixes = [];
    KINDS.forEach((k, i) => {
      const vals = (r.valueRanges[i] || {}).values || [];
      let hi = -1, hx = 0;
      vals.forEach((row, y) => (row || []).forEach((cell, x) => { if (hi < 0 && String(cell).trim() === "id" && (x === 0 || isId((vals[y] || [])[x - 1]) === false)) { const nx = (row[x + 1] || ""); if (nx === S[k].fields[0][0]) { hi = y; hx = x; } } }));
      if (hi < 0) return;
      const head = vals[hi].slice(hx); let w = head.length; while (w && !head[w - 1]) w--; const H = head.slice(0, w);
      const recs = [], seen = new Set();
      vals.forEach((row, y) => {
        for (let x = 0; x < (row || []).length; x++) {
          if (y === hi && x === hx) { x += w - 1; continue; }
          if (String(row[x]).trim() === "id" && row[x + 1] === S[k].fields[0][0]) { x += w - 1; continue; }   // 多出來的標題
          if (isId(row[x]) && !seen.has(String(row[x]).trim())) { seen.add(String(row[x]).trim()); recs.push(row.slice(x, x + w)); x += w - 1; }
        }
      });
      const ok = hi === 0 && hx === 0 && vals.every((row, y) => y === 0 || !(row || []).length || (isId(row[0]) && !(row || []).slice(w).some(c => String(c).trim() !== "")));
      if (!ok) fixes.push({ k, vals, H, recs });
    });
    if (!fixes.length) return false;
    const stamp = new Date(), tag = `${stamp.getMonth() + 1}${String(stamp.getDate()).padStart(2, "0")}-${String(stamp.getHours()).padStart(2, "0")}${String(stamp.getMinutes()).padStart(2, "0")}`;
    for (const f of fixes) {
      const tab = S[f.k].tab, bk = `備份_${tab}_${tag}`;
      try {
        await T.google.api(`${SS(id)}:batchUpdate`, { method: "POST", body: { requests: [{ addSheet: { properties: { title: bk } } }] } });
        await T.google.api(`${SS(id)}/values:batchUpdate`, { method: "POST", body: { valueInputOption: "RAW", data: [{ range: `'${bk}'!A1`, values: f.vals.map(r0 => (r0 || []).map(c => c === undefined ? "" : c)) }] } });
      } catch (e) { console.warn("備份失敗，先不整理", e); continue; }
      await T.google.api(`${SS(id)}/values:batchClear`, { method: "POST", body: { ranges: [`'${tab}'!A1:AZ5000`] } });
      await T.google.api(`${SS(id)}/values:batchUpdate`, { method: "POST", body: { valueInputOption: "RAW", data: [{ range: `'${tab}'!A1`, values: [f.H].concat(f.recs.map(r0 => f.H.map((_, j) => r0[j] === undefined ? "" : r0[j]))) }] } });
    }
    if (T.toast) T.toast("資料表的排列被打亂了，已經幫你整理好（原本的樣子備份在新分頁）");
    return true;
  }
  const loadW = () => load(!cache || !!cache.snap);
  // 找某一筆：記憶體裡沒有就重新向雲端讀一次再找（剛新增、或別的裝置改過）
  async function recOf(id) {
    let c = await loadW(), rec = c.byId[idOf(id)];
    if (!rec) { c = await load(true); rec = c.byId[idOf(id)]; }
    return rec;
  }
  function build(r, at) {
    {
      const c = { at, byId: {} };
      KINDS.forEach((k, i) => {
        const vals = (r.valueRanges[i] || {}).values || [];
        // 標題列：A 欄是「id」的那一列（通常是第 1 列；被人動過也找得到）
        let hi = vals.findIndex(v => String((v || [])[0] || "").trim() === "id"); if (hi < 0) hi = 0;
        const head = vals[hi] || [];
        const rows = [];
        for (let j = hi + 1; j < vals.length; j++) {
          const v = vals[j], rid = String(v[0] || "").trim();
          if (!rid) continue;
          const o = {}; head.forEach((h, x) => { if (h && h !== "id") o[h] = v[x] === undefined ? "" : v[x]; });
          const rec = { id: rid, kind: k, row: j + 1, v: o };
          rows.push(rec); c.byId[rid] = rec;
        }
        c[k] = { head, rows, hrow: hi + 1, next: Math.max(vals.length, hi + 1) + 1 };
      });
      return c;
    }
  }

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
      rows = rows.filter(r => { const v = raw(r); return !v["封存"] && (!v["職位"] || T.LEAD.includes(v["職位"])) && v["進場日期"]; });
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
  async function writeFields(rec, vals) {
    const c = cache || await load(), tab = S[rec.kind].tab, head = c[rec.kind].head;
    const data = [];
    for (const [name, v] of Object.entries(vals)) {
      const col = head.indexOf(name); if (col < 0) continue;
      const cell = cellOf(rec.kind, name, v);
      rec.v[name] = cell;
      data.push({ range: `'${tab}'!${colL(col)}${rec.row}`, values: [[cell]] });
    }
    if (data.length) await T.google.api(`${SS(T.cfg.gData)}/values:batchUpdate`, { method: "POST", body: { valueInputOption: "RAW", data } });
    T.snap.drop(k => k === "g:data");
  }
  async function updateProps(pageId, props) {
    const rec = await recOf(pageId);
    if (!rec) throw err("not_found", "找不到這筆資料");
    const vals = {};
    for (const [k, v] of Object.entries(props)) vals[T.BACK[k] || k] = v;
    await writeFields(rec, vals);
    return { ok: true };
  }
  async function create(kind, props, content) {
    const c = await load(true), tab = S[kind].tab, head = c[kind].head;
    const id = T.hex32(), row = head.map(h => h === "id" ? id : h === "內容" && content ? JSON.stringify(content) : props[h] !== undefined ? cellOf(kind, h, props[h]) : "");
    // 直接寫到最後一列的下一列（不用 append：append 有時會把資料寫到右邊的欄位或標題上面）
    const n = c[kind].next;
    await T.google.api(`${SS(T.cfg.gData)}/values/${encodeURIComponent(`'${tab}'!A${n}`)}?valueInputOption=RAW`, { method: "PUT", body: { range: `'${tab}'!A${n}`, majorDimension: "ROWS", values: [row] } });
    c[kind].next = n + 1;
    const rec = { id, kind, row: n, v: Object.fromEntries(head.map((h, i) => [h, row[i]])) };
    c[kind].rows.push(rec); c.byId[id] = rec; T.snap.drop(k => k === "g:data");
    return id;
  }
  async function remove(kind, id) {
    const c = await load(true), rec = c.byId[idOf(id)]; if (!rec) return;
    // 刪之前再確認那一列真的是這筆，不會刪到別列或標題
    const chk = await T.google.api(`${SS(T.cfg.gData)}/values/${encodeURIComponent(`'${S[kind].tab}'!A${rec.row}`)}`);
    if (rec.row <= c[kind].hrow || String((((chk.values || [])[0]) || [])[0] || "").trim() !== rec.id) throw err("changed", "資料表剛被改過，請下拉重新整理後再刪一次");
    const meta = await T.google.api(`${SS(T.cfg.gData)}?fields=sheets.properties`);
    const sh = (meta.sheets || []).find(s => s.properties.title === S[kind].tab);
    await T.google.api(`${SS(T.cfg.gData)}:batchUpdate`, { method: "POST", body: { requests: [{ deleteDimension: { range: { sheetId: sh.properties.sheetId, dimension: "ROWS", startIndex: rec.row - 1, endIndex: rec.row } } }] } });
    drop();
  }

  // ---------- 個人設定也存在資料表的「設定」分頁：換手機、刪了主畫面圖示，登入同一個 Google 帳號就回來 ----------
  const PREF_KEYS = ["tdName", "role", "team", "lead", "use", "theme"];
  async function prefsGet() {
    try {
      const meta = await T.google.api(`${SS(T.cfg.gData)}?fields=sheets.properties.title`);
      if (!(meta.sheets || []).some(x => x.properties.title === "設定")) return null;
      const r = await T.google.api(`${SS(T.cfg.gData)}/values/${encodeURIComponent("'設定'!A1:B40")}`); const o = {}; (r.values || []).forEach(([k, v]) => { if (PREF_KEYS.includes(k)) o[k] = v || ""; }); return o; }
    catch (e) { return null; }
  }
  async function prefsSet(o) {
    const id = T.cfg.gData; if (!id) return;
    const rows = [["設定（劇場幫幫自動寫入，可以不用管）", ""]].concat(PREF_KEYS.map(k => [k, o[k] ?? ""]));
    const put = () => T.google.api(`${SS(id)}/values/${encodeURIComponent("'設定'!A1")}?valueInputOption=RAW`, { method: "PUT", body: { range: "'設定'!A1", majorDimension: "ROWS", values: rows } });
    const meta = await T.google.api(`${SS(id)}?fields=sheets.properties.title`);
    if (!(meta.sheets || []).some(x => x.properties.title === "設定")) { try { await T.google.api(`${SS(id)}:batchUpdate`, { method: "POST", body: { requests: [{ addSheet: { properties: { title: "設定" } } }] } }); } catch (e) {} }
    await put();
  }
  // ---------- 內建常用場館：沒有的才補上（一次寫入），每份資料表只做一次 ----------
  async function addBuiltinVenues(force) {
    const id = T.cfg.gData, key = "tdh.venues:" + id;
    if (!id || (!force && localStorage.getItem(key))) return 0;
    const c = await load(true), have = new Set(c.venue.rows.map(r => String(r.v["場館名稱"] || "").trim()));
    const add = (T.BUILTIN_VENUES || []).filter(([n]) => !have.has(n));
    if (add.length) {
      const head = c.venue.head, n0 = c.venue.next;
      const rows = add.map(([n, a]) => head.map(h => h === "id" ? T.hex32() : h === "場館名稱" ? n : h === "地區" ? a : ""));
      await T.google.api(`${SS(id)}/values/${encodeURIComponent(`'${S.venue.tab}'!A${n0}`)}?valueInputOption=RAW`, { method: "PUT", body: { range: `'${S.venue.tab}'!A${n0}`, majorDimension: "ROWS", values: rows } });
      drop();
    }
    try { localStorage.setItem(key, "1"); } catch (e) {}
    return add.length;
  }
  T.gstore = {
    prefsGet, prefsSet, addBuiltinVenues,
    ensure, load, queryView, fetchText, updateContent, updateProps, create, remove,
    async list(kind, fresh) { const c = await load(!!fresh); return c[kind].rows.map(raw); },
    async update(kind, id, vals) { const rec = await recOf(id); if (!rec) throw err("not_found", "找不到這筆資料"); await writeFields(rec, vals); },
    async getContent(id) { const c = await load(); const rec = c.byId[idOf(id)]; return rec ? contentOf(rec) : { notes: [], table: [] }; },
    url: () => T.cfg.gData ? `https://docs.google.com/spreadsheets/d/${T.cfg.gData}/edit` : "",
    invalidate() { drop(); },
  };
})();
