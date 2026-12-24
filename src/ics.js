// 劇場幫幫｜讀 Apple（iCloud）公開行事曆的 .ics：給「我的案子 → 行事曆」一起判斷空週
(() => {
  const T = window.__tdh = window.__tdh || {};
  const p2 = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
  const utc = (s) => new Date(s + "T00:00:00Z");
  const add = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const between = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
  const dow = (s) => (utc(s).getUTCDay() + 6) % 7;   // 週一=0
  const WD = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
  const unesc = (s) => s.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1");
  // 時間 → {date, min, allDay}；Z 結尾換成手機時區，其他照字面（台北時間）
  function when(v) {
    const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?/.exec(v); if (!m) return null;
    const [, y, mo, d, h, mi, , z] = m;
    if (h === undefined) return { date: `${y}-${mo}-${d}`, min: 0, allDay: true };
    if (z) { const x = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi)); return { date: `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`, min: x.getHours() * 60 + x.getMinutes(), allDay: false }; }
    return { date: `${y}-${mo}-${d}`, min: +h * 60 + +mi, allDay: false };
  }
  function read(text) {
    const out = []; let ev = null, depth = 0;
    for (const line of String(text).replace(/\r?\n[ \t]/g, "").split(/\r?\n/)) {
      if (line === "BEGIN:VEVENT") { ev = { ex: [] }; depth = 0; continue; }
      if (!ev) continue;
      if (line.startsWith("BEGIN:")) { depth++; continue; }
      if (line === "END:VEVENT") { if (ev.start) out.push(ev); ev = null; continue; }
      if (line.startsWith("END:")) { depth--; continue; }
      if (depth) continue;
      const i = line.indexOf(":"); if (i < 0) continue;
      const k = line.slice(0, i).split(";")[0], v = line.slice(i + 1);
      if (k === "SUMMARY") ev.title = unesc(v);
      else if (k === "UID") ev.uid = v;
      else if (k === "LOCATION") ev.loc = unesc(v);
      else if (k === "STATUS") ev.status = v;
      else if (k === "DTSTART") ev.start = when(v);
      else if (k === "DTEND") ev.end = when(v);
      else if (k === "DURATION") ev.dur = v;
      else if (k === "RRULE") ev.rule = Object.fromEntries(v.split(";").map(x => x.split("=")));
      else if (k === "EXDATE") v.split(",").forEach(x => { const w = when(x); if (w) ev.ex.push(w.date); });
      else if (k === "RECURRENCE-ID") ev.rid = (when(v) || {}).date;
    }
    return out;
  }
  function monthDays(y, m, rule, startDay) {   // m: 0-11
    const n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), at = (d) => `${y}-${p2(m + 1)}-${p2(d)}`;
    if (rule.BYDAY) return rule.BYDAY.split(",").flatMap(t => {
      const r = /^([+-]?\d+)?([A-Z]{2})$/.exec(t); if (!r) return [];
      const all = []; for (let d = 1; d <= n; d++) if (WD[dow(at(d))] === r[2]) all.push(at(d));
      if (!r[1]) return all;
      const i = +r[1], x = all[i > 0 ? i - 1 : all.length + i]; return x ? [x] : [];
    }).sort();
    const list = rule.BYMONTHDAY ? rule.BYMONTHDAY.split(",").map(Number).map(d => d < 0 ? n + 1 + d : d) : [startDay];
    return list.filter(d => d >= 1 && d <= n).map(at);
  }
  // 重複行程展開成每一次的開始日
  function starts(ev, to) {
    const s = ev.start.date, r = ev.rule; if (!r) return [s];
    const step = +r.INTERVAL || 1, max = +r.COUNT || Infinity, until = r.UNTIL ? when(r.UNTIL).date : to, end = until < to ? until : to, out = [];
    let n = 0;
    const push = (x) => { if (x < s || x > end || n >= max) return; n++; out.push(x); };
    for (let i = 0; i < 6000 && n < max; i++) {
      let base;
      if (r.FREQ === "DAILY") { base = add(s, i * step); push(base); }
      else if (r.FREQ === "WEEKLY") { base = add(s, -dow(s) + 7 * i * step); (r.BYDAY ? r.BYDAY.split(",").map(x => WD.indexOf(x.slice(-2))).filter(x => x >= 0).sort() : [dow(s)]).forEach(d => push(add(base, d))); }
      else if (r.FREQ === "MONTHLY" || r.FREQ === "YEARLY") {
        const k = +s.slice(5, 7) - 1 + i * step * (r.FREQ === "YEARLY" ? 12 : 1), y = +s.slice(0, 4) + Math.floor(k / 12), m = k % 12;
        base = `${y}-${p2(m + 1)}-01`; monthDays(y, m, r.FREQ === "YEARLY" ? {} : r, +s.slice(8)).forEach(push);
      } else { push(s); break; }
      if (base > end) break;
    }
    return out;
  }
  // → [{title, days:[YYYY-MM-DD], busy}]　busy：整天或 4 小時以上才算佔掉那天
  function parse(text, from, to) {
    const all = read(text), moved = new Set(all.filter(e => e.rid).map(e => e.uid + "|" + e.rid)), out = [];
    for (const ev of all) {
      if (ev.status === "CANCELLED") continue;
      const a = ev.start; let b = ev.end;
      let len = 1, mins = 0;
      if (a.allDay) len = Math.max(1, b ? between(a.date, b.date) : +((/(\d+)D/.exec(ev.dur || "") || [])[1] || 1));
      else {
        if (!b) { const d = /(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec((ev.dur || "").replace(/^\+?P/, "")) || []; mins = (+d[1] || 0) * 1440 + (+d[2] || 0) * 60 + (+d[3] || 0); }
        else mins = between(a.date, b.date) * 1440 + b.min - a.min;
        len = Math.max(1, Math.ceil((a.min + mins) / 1440));
      }
      for (const s of starts(ev, to)) {
        if (!ev.rid && (ev.ex.includes(s) || moved.has(ev.uid + "|" + s))) continue;
        const days = []; for (let i = 0; i < Math.min(len, 90); i++) { const x = add(s, i); if (x >= from && x <= to) days.push(x); }
        const hm = (n) => `${p2(Math.floor(n / 60) % 24)}:${p2(n % 60)}`;
        if (days.length) out.push({ title: ev.title || "（行程）", days, busy: a.allDay || mins >= 240, loc: ev.loc || "", time: a.allDay ? "整天" : hm(a.min) + (mins ? "–" + hm(a.min + mins) : "") });
      }
    }
    return out;
  }
  T.ics = { parse };
})();
