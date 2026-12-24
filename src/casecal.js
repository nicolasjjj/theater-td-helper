// 劇場幫幫｜我的案子「行事曆」：看這個月案子分佈、休息週、前置週，接統籌案前先檢查
// 測試中：只有冠佑（T.isOwner）看得到
(() => {
  const T = window.__tdh = window.__tdh || {};
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const day = (iso) => new Date(iso + "T00:00:00");
  const add = (iso, n) => { const d = day(iso); d.setDate(d.getDate() + n); return T.isoDay(d); };
  const sunday = (iso) => add(iso, -day(iso).getDay());
  const md = (iso) => `${+iso.slice(5, 7)}/${+iso.slice(8, 10)}`;
  const EMPTY_DAYS = 4, PREP_WEEKS = 4;   // 一週有幾天沒案子算空週；統籌案進場前看幾週
  const css = `
  .cc-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:4px 0 8px}
  .cc-two>div{border-radius:14px;padding:10px 12px}.cc-two b{display:block;font-size:24px;line-height:1.3}.cc-two span{display:block;font-size:13px;font-weight:700}
  .cc-rest{background:rgba(47,160,110,.2)}.cc-prep{background:rgba(224,160,30,.28)}
  .cc-msg{border:1.5px solid;border-radius:14px;padding:10px 12px;margin:0 0 8px;font-size:13px}.cc-msg b{display:block;font-size:15px}
  .cc-ok{border-color:#2f8a62;background:rgba(47,160,110,.14)}.cc-warn{border-color:#b9861a;background:rgba(224,160,30,.16)}.cc-bad{border-color:#c0483a;background:rgba(200,70,55,.15)}
  .cc-nav{display:flex;align-items:center;justify-content:space-between;margin:6px 0}.cc-nav b{font-size:19px}
  .cc-nav button{border:0;background:transparent;color:var(--ink);font:inherit;font-size:24px;min-width:44px;min-height:44px;cursor:pointer}
  .cc-grid{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden}
  .cc-wk{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-auto-rows:minmax(19px,auto);row-gap:2px;padding-bottom:3px;border-top:1px solid var(--line)}
  .cc-hd{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center;font-size:12px;color:var(--muted);padding:6px 0}
  .cc-n{grid-row:1;text-align:center;font-size:14px;font-weight:700;line-height:24px;position:relative}.cc-n.out{color:var(--muted);font-weight:400}
  .cc-n i{font-style:normal;display:inline-block;min-width:24px;border-radius:12px}.cc-n.now i{background:#c0483a;color:#fff}
  .cc-bar{position:relative;margin:0 1px;border:0;border-radius:5px;background:var(--accent);color:var(--accent-ink,#fff);font:inherit;font-size:11px;font-weight:700;line-height:18px;padding:0 3px;text-align:left;white-space:nowrap;overflow:hidden;cursor:pointer;min-width:0;min-height:0}
  .cc-bar.crew{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--accent)}
  .cc-tag{text-align:center;font-size:11px;font-weight:800;line-height:16px;position:relative}
  .cc-leg{display:flex;flex-wrap:wrap;gap:10px;font-size:12px;color:var(--muted);margin:8px 2px}.cc-leg i{display:inline-block;width:13px;height:10px;border-radius:3px;margin-right:4px}
  .cc-chk{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px;margin-top:10px;font-size:14px}
  .cc-chk h3{margin:0 0 8px;font-size:15px}.cc-chk label{display:flex;justify-content:space-between;align-items:center;gap:8px}
  .cc-chk input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:6px 8px}
  .cc-row{display:flex;justify-content:space-between;padding:6px 0}.cc-row em{font-style:normal;font-weight:700;border-radius:8px;padding:1px 10px}
  .cc-note{font-size:12px;color:var(--muted);line-height:1.6;margin:8px 2px 90px}`;

  // 這一檔我實際會到的日子（照進場日期、裝車、不用去的日子、我的出席）
  function myDays(r) {
    const d = r["進場日期"] || {}, s = d.start && d.start.slice(0, 10); if (!s) return [];
    const e = (d.end || s).slice(0, 10), att = T.attOf(r), off = new Set(att.off), skip = new Set(T.offOf(r)), out = new Set();
    const strikeOnly = s !== e && skip.has(add(e, -1));
    for (let x = s, g = 0; x <= e && g < 90; x = add(x, 1), g++) {
      const row = !skip.has(x) && !(strikeOnly && x === e) && !off.has(md(x));
      if (row || (x === e && !skip.has(x) && !off.has("拆台"))) out.add(x);
    }
    const l = ((r["裝車時間"] || {}).start || "").slice(0, 10);
    if (l && l !== s && !off.has("裝車")) out.add(l);
    return [...out].sort();
  }
  const isLead = (r) => r["職位"] !== "Crew";
  function model(cases) {
    const list = cases.map(r => ({ r, days: myDays(r) })).filter(x => x.days.length);
    const busy = new Set(list.flatMap(x => x.days));
    const free = (w, from) => [0, 1, 2, 3, 4, 5, 6].filter(i => { const x = add(w, i); return (!from || x >= from) && !busy.has(x); }).length;
    const loadIns = list.filter(x => isLead(x.r)).map(x => sunday(x.r["進場日期"].start.slice(0, 10)));
    const inPrep = (w) => loadIns.some(l => w < l && w >= add(l, -7 * PREP_WEEKS));
    return { list, busy, free, inPrep };
  }
  // 一週算在「週三所在的那個月」，跨月的週不會算兩次
  function monthInfo(m, ym) {
    const weeks = [];
    for (let w = sunday(ym + "-01"); w.slice(0, 7) <= ym || add(w, 3).slice(0, 7) <= ym; w = add(w, 7)) weeks.push(w);
    const shown = weeks.filter(w => w.slice(0, 7) === ym || add(w, 6).slice(0, 7) === ym);
    const empty = shown.filter(w => add(w, 3).slice(0, 7) === ym && m.free(w) >= EMPTY_DAYS);
    // 每個月先保留 1 週完整休息（優先挑不需要前置的那週），其他落在統籌案進場前 4 週的才算前置
    const free = empty.filter(w => !m.inPrep(w));
    const keep = free.length ? free[free.length - 1] : empty[empty.length - 1];
    const kind = {}; empty.forEach(w => { kind[w] = w !== keep && m.inPrep(w) ? "prep" : "rest"; });
    return { shown, kind, rest: empty.filter(w => kind[w] === "rest").length, prep: empty.filter(w => kind[w] === "prep").length };
  }
  // 接統籌案前檢查：進場那週往前 4 週有幾個空週
  function check(m, date, today) {
    const base = sunday(date);
    const weeks = [4, 3, 2, 1].map(i => { const w = add(base, -7 * i), past = add(w, 6) < today; return { w, past, empty: !past && m.free(w, today) >= EMPTY_DAYS }; });
    const n = weeks.filter(x => x.empty).length;
    return { weeks, n, level: n >= 3 ? "ok" : n === 2 ? "warn" : "bad", text: n >= 3 ? "可以接" : n === 2 ? "接之前想一下" : "不建議接" };
  }

  let ym = "", pick = "";
  function render(box, cases, o) {
    if (!document.getElementById("ccCss")) { const st = document.createElement("style"); st.id = "ccCss"; st.textContent = css; document.head.appendChild(st); }
    const today = T.isoDay(new Date());
    ym = ym || today.slice(0, 7); pick = pick || add(sunday(today), 14);
    const m = model(cases), info = monthInfo(m, ym), [y, mo] = ym.split("-").map(Number);
    const shift = (n) => T.isoDay(new Date(y, mo - 1 + n, 1)).slice(0, 7);
    const msg = !info.rest ? ["bad", "這個月沒有完整休息週", "先不要再排案子進來"] : info.rest === 1 ? ["warn", "只剩 1 週完整休息", "那一週留給自己，別再排案子"] : ["ok", `有 ${info.rest} 週完整休息`, "有達到每月至少 1 週"];
    let h = `<div class="cc-nav"><button type="button" data-m="-1" aria-label="上個月">‹</button><b>${y} 年 ${mo} 月</b><button type="button" data-m="1" aria-label="下個月">›</button></div>
      <div class="cc-two"><div class="cc-rest"><span>休息週</span><b>${info.rest} 週</b></div><div class="cc-prep"><span>前置週</span><b>${info.prep} 週</b></div></div>
      <div class="cc-msg cc-${msg[0]}"><b>${msg[1]}</b>${msg[2]}</div>
      <div class="cc-grid"><div class="cc-hd">${"日一二三四五六".split("").map(x => `<span>${x}</span>`).join("")}</div>`;
    info.shown.forEach(w => {
      const days = [0, 1, 2, 3, 4, 5, 6].map(i => add(w, i)), kind = info.kind[w];
      const lanes = [], bars = [];
      m.list.forEach(({ r, days: mine }) => {
        const set = new Set(mine);
        for (let i = 0; i < 7; i++) if (set.has(days[i])) { let j = i; while (j < 6 && set.has(days[j + 1])) j++; bars.push({ r, i, j }); i = j; }
      });
      bars.sort((a, b) => a.i - b.i || (b.j - b.i) - (a.j - a.i));
      bars.forEach(b => { let n = 0; while (lanes[n] !== undefined && lanes[n] >= b.i) n++; lanes[n] = b.j; b.lane = n; });
      const tagRow = Math.max(2, lanes.length) + 2;
      h += `<div class="cc-wk">` + (kind ? days.map((x, i) => m.busy.has(x) ? "" : `<i class="cc-bg cc-${kind}" style="grid-column:${i + 1};grid-row:1/${tagRow + 1}"></i>`).join("") : "")
        + days.map((x, i) => `<span class="cc-n${x.slice(0, 7) === ym ? "" : " out"}${x === today ? " now" : ""}" style="grid-column:${i + 1}"><i>${+x.slice(8)}</i></span>`).join("")
        + bars.map(b => `<button type="button" class="cc-bar${isLead(b.r) ? "" : " crew"}" data-id="${esc(b.r.id)}" style="grid-column:${b.i + 1}/${b.j + 2};grid-row:${b.lane + 2}">${esc(b.r["案名"] || "（未命名）")}</button>`).join("")
        + `<span class="cc-tag" style="grid-column:1/8;grid-row:${tagRow}">${kind === "rest" ? "休息週" : kind === "prep" ? "前置週" : ""}</span></div>`;
    });
    const c = check(m, pick, today);
    h += `</div><div class="cc-leg"><span><i style="background:var(--accent)"></i>統籌案</span><span><i style="box-shadow:inset 0 0 0 1.5px var(--accent)"></i>Crew 案</span><span><i class="cc-rest"></i>休息週</span><span><i class="cc-prep"></i>前置週</span></div>
      <div class="cc-chk"><h3>接統籌案前檢查</h3><label>新案子進場日<input type="date" id="ccDate" value="${pick}"></label>
      ${c.weeks.map(x => `<div class="cc-row"><span>${md(x.w)} – ${md(add(x.w, 6))}</span><em class="${x.empty ? "cc-prep" : ""}">${x.past ? "已過" : x.empty ? "空週" : "有案"}</em></div>`).join("")}
      <div class="cc-msg cc-${c.level}" style="margin:6px 0 0"><b>${c.text}</b>進場前 4 週有 ${c.n} 個空週</div></div>
      <div class="cc-note">只算建在這裡的案子。空週＝週日到週六有 ${EMPTY_DAYS} 天以上沒案子；跨月的週算在週三那個月。</div>`;
    box.innerHTML = h;
    box.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { ym = shift(+b.dataset.m); render(box, cases, o); });
    box.querySelectorAll(".cc-bar").forEach(b => b.onclick = () => o.open(b.dataset.id));
    box.querySelector("#ccDate").onchange = (e) => { if (e.target.value) { pick = e.target.value; render(box, cases, o); } };
  }
  T.caseCal = { render, model, monthInfo, check, myDays };
})();
