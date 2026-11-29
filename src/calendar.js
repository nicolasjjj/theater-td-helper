// 劇場幫幫｜同步到 Google 日曆（iPhone 的 Apple 行事曆加入同一個 Google 帳號就看得到）
// 在你的 Google 日曆建一個專屬的「劇場幫幫」日曆，一個案子一個整天活動：
//   有裝車 → 從裝車那天開始；沒有 → 從進場第一天開始；到進場最後一天。
// App 改了 → 馬上更新日曆；在日曆上拖動活動 → 下次打開 App 時改回案子（Call Time 表格照新日期重排）。
// 權限只用 calendar.app.created：只能動這個 App 自己建的日曆，看不到你其他的日曆。
(() => {
  const T = window.__tdh;
  const API = "https://www.googleapis.com/calendar/v3";
  const on = () => T.cfg.mode === "google" && !!T.cfg.calOn && !!T.cfg.calId && T.google && T.google.hasCal();
  const day = (s) => new Date(s + "T00:00:00");
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const plus = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
  const diff = (a, b) => Math.round((day(a) - day(b)) / 864e5);
  const md = (s) => { const d = day(s); return `${d.getMonth() + 1}/${d.getDate()}`; };

  async function ensureCal() {
    if (T.cfg.calId) {
      try { await T.google.api(`${API}/calendars/${encodeURIComponent(T.cfg.calId)}`); return T.cfg.calId; }
      catch (e) { if (e.code !== "not_found") throw e; }
    }
    const c = await T.google.api(`${API}/calendars`, { method: "POST", body: { summary: "劇場幫幫", description: "劇場幫幫自動建立：每個案子的進場期間（含裝車）。在這裡拖動日期，App 裡的案子也會跟著改。", timeZone: "Asia/Taipei" } });
    T.setCfg({ calId: c.id });
    return c.id;
  }

  // 案子 → 活動內容
  function eventOf(r, names) {
    const d = r["進場日期"] || {}, l = (r["裝車時間"] || {}).start || "";
    if (!d.start) return null;
    const s = d.start, e = d.end || d.start, first = l && l < s ? l : s;
    const ttl = (names.troupe ? names.troupe + "《" + (r["案名"] || "") + "》" : r["案名"] || "（未命名）");
    const lines = [`進場 ${md(s)}${e !== s ? "–" + md(e) : ""}`];
    if (l) lines.unshift(`裝車 ${md(l)}`);
    if (names.venue) lines.push(`場館：${names.venue}`);
    if (r["人力分配"]) lines.push(`人力：${r["人力分配"]}`);
    lines.push("", "（劇場幫幫自動同步；在日曆上拖動日期，App 裡也會跟著改）");
    return {
      id: String(r.id).replace(/-/g, ""),
      summary: ttl, location: names.venue || "", description: lines.join("\n"),
      start: { date: first }, end: { date: plus(e, 1) }, status: "confirmed", transparency: "transparent",
      extendedProperties: { private: { tdh: "1", s, e, l } },
    };
  }
  async function namesOf(r) {
    const st = T.store(), out = {};
    try {
      const [tr, vn] = await Promise.all([st.list("troupe"), st.list("venue")]);
      const t = tr.find(x => x.id === (r["劇團"] || [])[0]); if (t) out.troupe = t["劇團名稱"] || "";
      out.venue = (r["進場地點"] || []).map(id => (vn.find(x => x.id === id) || {})["場館名稱"]).filter(Boolean).join("、");
    } catch (e) {}
    return out;
  }
  async function pushOne(r, calId) {
    const ev = eventOf(r, await namesOf(r)), id = String(r.id).replace(/-/g, "");
    const url = `${API}/calendars/${encodeURIComponent(calId)}/events`;
    if (!ev) { try { await T.google.api(`${url}/${id}`, { method: "DELETE" }); } catch (e) {} return; }
    try { await T.google.api(`${url}/${id}`, { method: "PUT", body: ev }); }
    catch (e) { if (e.code === "not_found") await T.google.api(url, { method: "POST", body: ev }); else throw e; }
  }

  // ---------- App → 日曆 ----------
  const queue = new Set(); let timer = null;
  function changed(caseId) {
    if (!on() || !caseId) return;
    queue.add(String(caseId).replace(/-/g, "")); clearTimeout(timer);
    timer = setTimeout(flush, 1500);
  }
  async function flush() {
    const ids = [...queue]; queue.clear(); if (!ids.length || !on()) return;
    try {
      const all = await T.store().list("cases");
      for (const id of ids) {
        const r = all.find(x => x.id === id);
        if (r) await pushOne(r, T.cfg.calId);
        else { try { await T.google.api(`${API}/calendars/${encodeURIComponent(T.cfg.calId)}/events/${id}`, { method: "DELETE" }); } catch (e) {} }
      }
    } catch (e) { console.warn("日曆同步失敗", e); }
  }
  async function pushAll(onStep = () => {}) {
    const calId = await ensureCal();
    const all = (await T.store().list("cases", true)).filter(r => (r["進場日期"] || {}).start);
    const today = iso(new Date()); let n = 0;
    for (const r of all) {
      if (((r["進場日期"] || {}).end || r["進場日期"].start) < plus(today, -60)) continue;   // 兩個月前結束的就不放了
      onStep(`同步到日曆…（${++n}）`); await pushOne(r, calId);
    }
    return n;
  }

  // ---------- 日曆 → App：拖動過的活動改回案子 ----------
  async function pull() {
    if (!on()) return 0;
    const key = "tdh.calPull:" + T.cfg.cloud, since = (() => { try { return localStorage.getItem(key) || ""; } catch (e) { return ""; } })();
    const started = new Date().toISOString();
    const q = new URLSearchParams({ privateExtendedProperty: "tdh=1", showDeleted: "false", maxResults: "250", singleEvents: "true" });
    if (since) q.set("updatedMin", since);
    let res; try { res = await T.google.api(`${API}/calendars/${encodeURIComponent(T.cfg.calId)}/events?` + q); }
    catch (e) { if (e.code === "not_found") T.setCfg({ calOn: false }); return 0; }
    let n = 0;
    for (const ev of res.items || []) {
      const p = (ev.extendedProperties || {}).private || {}, a = (ev.start || {}).date, z = (ev.end || {}).date;
      if (!a || !z || !p.s) continue;
      const first = p.l && p.l < p.s ? p.l : p.s, lastE = plus(z, -1);
      if (a === first && lastE === p.e) continue;   // 沒動過
      const shift = diff(a, first);
      let s = plus(p.s, shift), l = p.l ? plus(p.l, shift) : "", e = lastE;
      if (e < s) e = s;
      try { await applyDates(ev.id, s, e, l, p.s); n++; } catch (x) { console.warn("日曆改回失敗", x); }
    }
    try { localStorage.setItem(key, started); } catch (e) {}
    return n;
  }
  // 整檔被拖到別的日期：第幾天排的人，跟著搬到新的第幾天；裝車、拆台、卸車照舊
  async function applyDates(id, s, e, l, oldS) {
    const st = T.store(); if (!st.getContent) return;
    await st.update("cases", id, { "進場日期": { start: s, end: e > s ? e : null }, "裝車時間": l ? { start: l } : null });
    const ct = await st.getContent(id), key = T.ctKey, keep = {}, extra = [];
    const y0 = day(oldS).getFullYear();
    (ct.table || []).forEach(q => {
      if (!q[1]) return;
      const k = key(q[0]), m = /^(\d{1,2})\/(\d{1,2})/.exec(k);
      if (m && !/裝車|卸車|拆台/.test(k)) {
        let d = new Date(y0, +m[1] - 1, +m[2]); if (d - day(oldS) < -200 * 864e5) d.setFullYear(y0 + 1);
        const i = Math.round((d - day(oldS)) / 864e5);
        if (i >= 0 && i <= diff(e, s)) keep["#" + i] = q[1]; else extra.push(q);
      } else keep[k] = q[1];
    });
    const rows = T.callRows(s, e, l).map(q => {
      const k = key(q[0]), m = /^(\d{1,2})\/(\d{1,2})/.exec(k);
      const i = m && !/裝車|卸車|拆台/.test(k) ? Math.round((new Date(day(s).getFullYear(), +m[1] - 1, +m[2]) - day(s)) / 864e5) : null;
      return [q[0], (i !== null ? keep["#" + ((i % 366) + 366) % 366] : keep[k]) || ""];
    });
    if (keep["拆台"] && !rows.some(q => key(q[0]) === "拆台")) rows.push(["拆台", keep["拆台"]]);
    extra.forEach(q => rows.push(q));   // 新日期放不下、但排了人的列：留著自己決定
    await st.update("cases", id, { "內容": { notes: ct.notes, table: rows } });
  }

  async function enable(onStep) {
    if (!T.google.hasCal()) { T.google.login("calendar", T.google.CAL_SCOPE); return -1; }
    T.setCfg({ calOn: true });
    const n = await pushAll(onStep);
    try { localStorage.setItem("tdh.calPull:" + T.cfg.cloud, new Date().toISOString()); } catch (e) {}
    if (T.gstore && T.gstore.prefsSet) T.gstore.prefsSet(T.cfg).catch(() => {});
    return n;
  }
  function disable() { T.setCfg({ calOn: false }); if (T.gstore && T.gstore.prefsSet) T.gstore.prefsSet(T.cfg).catch(() => {}); }

  T.cal = { on, changed, pushAll, pull, enable, disable, eventOf };
  // 打開 App：看看日曆上有沒有被拖動過的活動
  setTimeout(() => { pull().then(n => { if (n) { if (T.toast) T.toast(`已照日曆更新 ${n} 個案子的日期`); if (T.refreshNow) T.refreshNow(); } }).catch(() => {}); }, 3500);
})();
