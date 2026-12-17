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

  // 案子 → 活動：裝車一個；進場照「我在的日子」連續的分成一段一段（表格裡拿掉自己的那幾天不會放進日曆）
  function eventsOf(r, names) {
    const d = r["進場日期"] || {}, l = (r["裝車時間"] || {}).start || "";
    if (!d.start) return [];
    const s = d.start, e = d.end || d.start, cid = String(r.id).replace(/-/g, ""), att = T.attOf(r), crew = r["職位"] === "Crew";
    const ttl = r["案名"] || "（未命名）";   // 標題只放案名＠地點；劇團、職位寫在說明裡
    const base = (lines) => lines.concat(names.troupe ? [`劇團：${names.troupe}`] : [], crew ? ["職位：Crew"] : [], names.venue ? [`場館：${names.venue}`] : [], r["人力分配"] ? [`人力：${r["人力分配"]}`] : [], ["", "（劇場幫幫自動同步；在日曆上拖動日期，App 裡也會跟著改）"]).join("\n");
    const out = [];
    const lt = /^\d{1,2}:\d{2}$/.test(String(r["裝車時刻"] || "")) ? String(r["裝車時刻"]).padStart(5, "0") : "";
    const hh = (t, h) => { const [x1, x2] = t.split(":").map(Number), m = x1 * 60 + x2 + h * 60; return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
    // 裝車：例「洋基之子裝車@五股亦樂工廠」，沒填地點寫「@待確認」
    if (l && !att.off.includes("裝車")) out.push({
      id: cid + "l0", summary: ttl + "裝車@" + (r["裝車地點"] || "待確認"),
      location: r["裝車地點"] || "", description: base([`裝車 ${md(l)}${lt ? " " + lt : ""}${r["裝車地點"] ? "・" + r["裝車地點"] : ""}`, `進場 ${md(s)}${e !== s ? "–" + md(e) : ""}`]),
      // 有填幾點：有時間的活動（預設一小時）；沒填：整天
      ...(lt ? { start: { dateTime: `${l}T${lt}:00`, timeZone: "Asia/Taipei" }, end: { dateTime: `${hh(lt, 1) < lt ? plus(l, 1) : l}T${hh(lt, 1)}:00`, timeZone: "Asia/Taipei" } } : { start: { date: l }, end: { date: plus(l, 1) } }),
      status: "confirmed", transparency: "transparent",
      extendedProperties: { private: { tdh: "1", cid, k: "load", l, t: lt } },
    });
    // 進場：我在的日子連成一段一段
    const blocks = []; let cur = null; const skipD = new Set(T.offOf ? T.offOf(r) : []);
    for (let x = s, g = 0; x <= e && g < 120; x = plus(x, 1), g++) {
      const k = T.ctKey(`${md(x)} (`);
      if (att.off.includes(k) || skipD.has(x)) { cur = null; continue; }   // 2026-12-03：你不在的日子、自訂不用去的日子都不放進日曆
      if (cur) cur.e = x; else blocks.push(cur = { s: x, e: x });
    }
    const whole = blocks.length === 1 && blocks[0].s === s && blocks[0].e === e;
    blocks.forEach((bk, i) => out.push({
      id: cid + "m" + i, summary: ttl + (names.venue ? "@" + names.venue : ""), location: names.venue || "",
      description: base([`進場 ${md(s)}${e !== s ? "–" + md(e) : ""}`].concat(whole ? [] : [`我在：${md(bk.s)}${bk.e !== bk.s ? "–" + md(bk.e) : ""}${T.subNames(att).length ? `（其他天 ${T.subNames(att).join("、")} 代班）` : ""}`])),
      start: { date: bk.s }, end: { date: plus(bk.e, 1) }, status: "confirmed", transparency: "transparent",
      extendedProperties: { private: { tdh: "1", cid, k: whole ? "main" : "part", s, e } },
    }));
    return out;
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
  async function pushOne(r, calId, gone) {
    const cid = String(r.id || r).replace(/-/g, ""), url = `${API}/calendars/${encodeURIComponent(calId)}/events`;
    const evs = gone ? [] : eventsOf(r, await namesOf(r)), want = new Set(evs.map(x => x.id));
    for (const ev of evs) {
      try { await T.google.api(`${url}/${ev.id}`, { method: "PUT", body: ev }); }
      catch (e) { if (e.code === "not_found") await T.google.api(url, { method: "POST", body: ev }); else throw e; }
    }
    // 這個案子在日曆上多出來的活動（例如代班的日子、刪掉的裝車、舊版的單一活動）→ 刪掉
    let old = []; try { old = (await T.google.api(`${url}?` + new URLSearchParams({ privateExtendedProperty: "cid=" + cid, maxResults: "50" }))).items || []; } catch (e) {}
    try { const legacy = await T.google.api(`${url}/${cid}`); if (legacy && legacy.id && legacy.status !== "cancelled") old.push(legacy); } catch (e) {}
    for (const ev of old) if (!want.has(ev.id)) { try { await T.google.api(`${url}/${ev.id}`, { method: "DELETE" }); } catch (e) {} }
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
        await pushOne(r || id, T.cfg.calId, !r);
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
    let n = 0; const redo = new Set();
    for (const ev of res.items || []) {
      const p = (ev.extendedProperties || {}).private || {};
      // 裝車可能在日曆上被改成有時間的活動（只看開始時間）
      const dt = (ev.start || {}).dateTime || "", a = (ev.start || {}).date || (dt ? dt.slice(0, 10) : ""), z = (ev.end || {}).date || ((ev.end || {}).dateTime || "").slice(0, 10);
      if (!a || !z || !p.cid) continue;
      const lastE = plus(z, -1);
      try {
        if (p.k === "load") {
          const t = dt ? dt.slice(11, 16) : "";
          if (a === p.l && t === (p.t || "")) continue;
          await applyLoad(p.cid, a, t, a !== p.l); n++;
        } else if (p.k === "main") {
          if (a === p.s && lastE === p.e) continue;
          const all = await T.store().list("cases"), r = all.find(x => x.id === p.cid);
          await applyDates(p.cid, a, lastE < a ? a : lastE, (r && (r["裝車時間"] || {}).start) || "", p.s); n++;
        } else {
          // 有拿掉幾天（代班）的案子：日曆上拖動分不清要怎麼改 → 照 App 的資料放回去
          redo.add(p.cid);
        }
      } catch (x) { console.warn("日曆改回失敗", x); }
    }
    if (redo.size) {
      const all = await T.store().list("cases");
      for (const cid of redo) { const r = all.find(x => x.id === cid); if (r) { const want = eventsOf(r, await namesOf(r)); const ev = (res.items || []).find(x => x.extendedProperties.private.cid === cid && x.extendedProperties.private.k === "part"); const w = want.find(x => ev && x.id === ev.id); if (!w || w.start.date !== ev.start.date || w.end.date !== ev.end.date) { await pushOne(r, T.cfg.calId); if (T.toast) T.toast("有排代班的案子，日期請在 App 裡改"); } } }
    }
    try { localStorage.setItem(key, started); } catch (e) {}
    return n;
  }
  // 整檔被拖到別的日期：第幾天排的人，跟著搬到新的第幾天；裝車、拆台、卸車照舊
  async function applyDates(id, s, e, l, oldS) {
    const st = T.store(); if (!st.getContent) return;
    const was = (await st.list("cases")).find(x => x.id === id) || {}, d0 = was["進場日期"] || {};
    let need = null; try { need = JSON.parse(was["需要人數"] || "null"); } catch (x) {}
    const rowsFor = (a, b) => T.callRows(a, b || a, "", (need || {}).skip, T.offOf(was)).map(q => ({ a: q[0] }));
    const moved = d0.start ? T.needShift(need, rowsFor(d0.start, d0.end), rowsFor(s, e)) : null;
    await st.update("cases", id, Object.assign({ "進場日期": { start: s, end: e > s ? e : null }, "裝車時間": l ? { start: l } : null }, moved ? { "需要人數": JSON.stringify(moved) } : {}));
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
    if (moved && T.needSync) await T.needSync(id);
  }

  async function applyLoad(id, l, t, dayChanged = true) {
    const st = T.store(); if (!st.getContent) return;
    await st.update("cases", id, { "裝車時間": { start: l }, "裝車時刻": t || "" });
    if (!dayChanged) return;   // 只改了幾點：表格不用動
    const ct = await st.getContent(id), d = day(l);
    const table = (ct.table || []).map(q => T.ctKey(q[0]) === "裝車" ? [`${d.getMonth() + 1}/${d.getDate()} (${"日一二三四五六"[d.getDay()]}) 裝車`, q[1]] : q);
    await st.update("cases", id, { "內容": { notes: ct.notes, table } });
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

  T.cal = { on, changed, pushAll, pull, enable, disable, eventsOf };
  // 打開 App：看看日曆上有沒有被拖動過的活動
  // 日曆標題的格式改過：已經在日曆上的活動自動重新同步一次（不用自己按）
  const FMT = "2026-12-01c";
  setTimeout(() => {
    try { if (!on() || localStorage.getItem("tdh.calFmt") === FMT) return; } catch (e) { return; }
    pushAll().then(() => { try { localStorage.setItem("tdh.calFmt", FMT); } catch (e) {} }).catch(() => {});
  }, 6000);
  setTimeout(() => { pull().then(n => { if (n) { if (T.toast) T.toast(`已照日曆更新 ${n} 個案子的日期`); if (T.refreshNow) T.refreshNow(); } }).catch(() => {}); }, 3500);
})();
