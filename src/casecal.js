// 劇場幫幫｜我的案子「行事曆」：看這個月案子分佈、休息週、前置週，接統籌案前先檢查
// 測試中：只有冠佑（T.isOwner）看得到
(() => {
  const T = window.__tdh = window.__tdh || {};
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const day = (iso) => new Date(iso + "T00:00:00");
  const add = (iso, n) => { const d = day(iso); d.setDate(d.getDate() + n); return T.isoDay(d); };
  const monday = (iso) => add(iso, -((day(iso).getDay() + 6) % 7));
  const md = (iso) => `${+iso.slice(5, 7)}/${+iso.slice(8, 10)}`;
  const EMPTY_DAYS = 4, PREP_WEEKS = 4;   // 一週有幾天沒案子算空週；統籌案進場前看幾週
  // 顏色跟 App 裡的標籤一樣：休息週＝「全程缺」藍、前置週＝「拆台缺」橘、Crew＝「當Crew」標籤粉紅
  const css = `
  .mg-body:has(.cc){overflow:hidden}
  .cc{--cc-pink:#e6338a;--cc-blue:#4a86c5;--cc-amber:#c99412}
  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .cc{--cc-pink:#ff5fae}}
  :root[data-theme=dark] .cc{--cc-pink:#ff5fae}
  .cc-top{display:flex;align-items:center;gap:8px;min-height:32px}.cc-top b{font-size:17px;margin-right:auto}
  .cc-top button{border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit;font-size:12.5px;font-weight:700;border-radius:999px;padding:4px 12px;min-height:30px;cursor:pointer}
  .cc-top button.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)}
  .cc-hd,.cc-wk,.cc-ml{display:grid;grid-template-columns:20px repeat(7,minmax(0,1fr))}
  .cc-hd{text-align:center;font-size:11px;color:var(--muted);line-height:18px;border-bottom:1px solid var(--line)}
  .cc-sc{position:relative;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;height:360px}
  .cc-ml span{font-size:14px;font-weight:800;color:#e5605a;text-align:center;line-height:18px;padding-top:2px;border-top:1px solid var(--line);white-space:nowrap}
  .cc-wk{grid-template-rows:19px;grid-auto-rows:minmax(15px,auto);row-gap:1px;padding-bottom:2px;border-top:1px solid var(--line);min-height:60px;box-sizing:border-box;align-content:start}
  .cc-mark{grid-column:1;grid-row:1/span var(--rows);margin:2px 2px 0 0;border-radius:5px;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:11px;font-weight:800;color:#fff}
  .cc-n{grid-row:1;text-align:center;font-size:13px;font-weight:700;line-height:19px}
  .cc-n i{font-style:normal;display:inline-block;min-width:19px;border-radius:10px}.cc-n.now i{background:#c0483a;color:#fff}
  .cc-bar{align-self:start;margin:0 1px;border:0;border-radius:4px;background:var(--accent);color:var(--accent-ink,#fff);font:inherit;font-size:10.5px;font-weight:700;line-height:15px;padding:0 3px;text-align:left;white-space:nowrap;overflow:hidden;cursor:pointer;min-width:0;min-height:0}
  .cc-bar.crew{background:var(--cc-pink)}
  .cc-bar.two{line-height:13px;font-size:10px;padding:1px 2px}.cc-bar.two span,.cc-bar.two small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cc-bar.two small{font-size:9px;opacity:.85;margin:0;padding:0;color:inherit;line-height:12px}
  .cc-rest{background:var(--cc-blue);color:#fff}.cc-prep{background:var(--cc-amber);color:#fff}
  .cc-dock{margin:8px 74px 0 -4px;height:60px;box-sizing:border-box;background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:4px 8px}
  .cc-dock div{display:flex;gap:6px}.cc-dock span{flex:1;border-radius:8px;padding:0 8px;line-height:24px;font-size:12px;font-weight:700;white-space:nowrap}.cc-dock span b{font-size:17px;margin-left:4px}
  .cc-dock p{margin:4px 0 0;line-height:18px;font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden}
  .cc-dock.cc-warn{border-color:var(--cc-amber)}.cc-dock.cc-bad{border-color:#c0483a}.cc-dock.cc-ok{border-color:var(--cc-blue)}
  .cc-chk{overflow-y:auto;font-size:14px;padding-top:8px}
  .cc-chk label{display:flex;justify-content:space-between;align-items:center;gap:8px}
  .cc-chk input{font:inherit;font-size:16px;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 8px}
  .cc-row{display:flex;justify-content:space-between;padding:6px 0}.cc-row em{font-style:normal;font-weight:700;border-radius:8px;padding:1px 10px}
  .cc-msg{border:1.5px solid;border-radius:14px;padding:10px 12px;margin-top:6px;font-size:13px}.cc-msg b{display:block;font-size:15px}
  .cc-msg.cc-ok{border-color:var(--cc-blue)}.cc-msg.cc-warn{border-color:var(--cc-amber)}.cc-msg.cc-bad{border-color:#c0483a;background:rgba(200,70,55,.15)}
  .cc-note{font-size:12px;color:var(--muted);line-height:1.6;margin:8px 2px}`;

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
    const loadIns = list.filter(x => isLead(x.r)).map(x => monday(x.r["進場日期"].start.slice(0, 10)));
    const inPrep = (w) => loadIns.some(l => w < l && w >= add(l, -7 * PREP_WEEKS));
    return { list, busy, free, inPrep };
  }
  // 一週從週一開始，算在「週四所在的那個月」，跨月的週不會算兩次
  function monthInfo(m, ym) {
    const weeks = [];
    for (let w = monday(ym + "-01"); w.slice(0, 7) <= ym || add(w, 3).slice(0, 7) <= ym; w = add(w, 7)) weeks.push(w);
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
    const base = monday(date);
    const weeks = [4, 3, 2, 1].map(i => { const w = add(base, -7 * i), past = add(w, 6) < today; return { w, past, empty: !past && m.free(w, today) >= EMPTY_DAYS }; });
    const n = weeks.filter(x => x.empty).length;
    return { weeks, n, level: n >= 3 ? "ok" : n === 2 ? "warn" : "bad", text: n >= 3 ? "可以接" : n === 2 ? "接之前想一下" : "不建議接" };
  }

  let pick = "", pos = null, checking = false;
  function render(box, cases, o) {
    if (!document.getElementById("ccCss")) { const st = document.createElement("style"); st.id = "ccCss"; st.textContent = css; document.head.appendChild(st); }
    const today = T.isoDay(new Date()), nowYm = today.slice(0, 7); pick = pick || add(monday(today), 14);
    const m = model(cases), cache = {}, infoOf = (ym) => cache[ym] || (cache[ym] = monthInfo(m, ym));
    // 上下滑的範圍：往前 3 個月（或最早的案子，最多 2 年）到往後 1 年（或最晚的案子）
    const days = [...m.busy].sort(), lo = [add(today, -92), days[0] || today].sort()[0], first = [lo, add(today, -730)].sort()[1];
    const last = [add(today, 365), days[days.length - 1] || today].sort()[1];
    let weeks = "";
    for (let w = monday(first.slice(0, 7) + "-01"); w <= last; w = add(w, 7)) {
      const ds = [0, 1, 2, 3, 4, 5, 6].map(i => add(w, i)), ym = ds[3].slice(0, 7), kind = infoOf(ym).kind[w];
      const lanes = [], bars = [];
      m.list.forEach(({ r, days: mine }) => {
        const set = new Set(mine);
        for (let i = 0; i < 7; i++) if (set.has(ds[i])) { let j = i; while (j < 6 && set.has(ds[j + 1])) j++; bars.push({ r, i, j }); i = j; }
      });
      bars.sort((a, b) => a.i - b.i || (b.j - b.i) - (a.j - a.i));
      bars.forEach(b => { let n = 0; while (lanes[n] !== undefined && lanes[n] >= b.i) n++; lanes[n] = b.j; b.lane = n; });
      const label = (b) => { const name = esc(b.r["案名"] || "（未命名）"), at = o.venue ? esc(o.venue(b.r)) : ""; return !at ? name : b.j - b.i < 2 ? `<span>${name}</span><small>@${at}</small>` : `${name}@${at}`; };
      const one = ds.findIndex(x => x.slice(8) === "01");
      if (one >= 0) weeks += `<div class="cc-ml"><span style="grid-column:${one + 2}">${+ds[one].slice(5, 7)}月</span></div>`;
      weeks += `<div class="cc-wk" data-ym="${ym}" data-w="${w}" style="--rows:${Math.max(2, lanes.length) + 1}">`
        + (kind ? `<i class="cc-mark cc-${kind}">${kind === "rest" ? "休" : "前"}</i>` : "")
        + ds.map((x, i) => `<span class="cc-n${x === today ? " now" : ""}" style="grid-column:${i + 2}"><i>${+x.slice(8)}</i></span>`).join("")
        + bars.map(b => `<button type="button" class="cc-bar${isLead(b.r) ? "" : " crew"}${b.j - b.i < 2 ? " two" : ""}" data-id="${esc(b.r.id)}" style="grid-column:${b.i + 2}/${b.j + 3};grid-row:${b.lane + 2}">${label(b)}</button>`).join("")
        + `</div>`;
    }
    const c = check(m, pick, today);
    box.innerHTML = `<div class="cc">
      <div class="cc-top"><b></b><button type="button" data-a="today">今天</button><button type="button" data-a="check" class="${checking ? "on" : ""}">接案檢查</button></div>
      <div class="cc-cal"${checking ? " hidden" : ""}><div class="cc-hd"><span></span>${"一二三四五六日".split("").map(x => `<span>${x}</span>`).join("")}</div><div class="cc-sc">${weeks}</div></div>
      <div class="cc-chk"${checking ? "" : " hidden"}><label>新統籌案進場日<input type="date" id="ccDate" value="${pick}"></label>
        ${c.weeks.map(x => `<div class="cc-row"><span>${md(x.w)} – ${md(add(x.w, 6))}</span><em class="${x.empty ? "cc-prep" : ""}">${x.past ? "已過" : x.empty ? "空週" : "有案"}</em></div>`).join("")}
        <div class="cc-msg cc-${c.level}"><b>${c.text}</b>進場前 4 週有 ${c.n} 個空週</div>
        <div class="cc-note">只算建在這裡的案子。空週＝週一到週日有 ${EMPTY_DAYS} 天以上沒案子；跨月的週算在週四那個月。</div></div>
      <div class="cc-dock"><div><span class="cc-rest"></span><span class="cc-prep"></span></div><p></p></div></div>`;
    const $ = (q) => box.querySelector(q), sc = $(".cc-sc");
    const show = () => {   // 標題和下面的數字跟著畫面中的月份走
      const at = sc.scrollTop + (sc.clientHeight || 320) * 0.5;
      let ym = nowYm;
      if (!checking) for (const w of sc.querySelectorAll(".cc-wk")) { if (w.offsetTop > at) break; ym = w.dataset.ym; }
      const info = infoOf(ym), [y, mo] = ym.split("-").map(Number);
      const msg = !info.rest ? ["bad", "沒有完整休息週，先別再排案子"] : info.rest === 1 ? ["warn", "只剩 1 週完整休息"] : ["ok", `有 ${info.rest} 週完整休息`];
      $(".cc-top b").textContent = `${y} 年 ${mo} 月`;
      $(".cc-dock .cc-rest").innerHTML = `休息週<b>${info.rest}</b>`; $(".cc-dock .cc-prep").innerHTML = `前置週<b>${info.prep}</b>`;
      $(".cc-dock p").textContent = msg[1]; $(".cc-dock").className = `cc-dock cc-${msg[0]}`;
    };
    const toMonth = () => { const w = sc.querySelector(`.cc-wk[data-ym="${nowYm}"]`); if (!w) return; const l = w.previousElementSibling; sc.scrollTop = (l && l.className === "cc-ml" ? l : w).offsetTop; };
    const size = () => {   // 行事曆只佔到下面資訊列上緣，資訊列跟「＋」並排
      if (!sc.isConnected) return;
      const page = box.closest("#mgScroll"); if (page) page.scrollTop = 0;
      const add0 = (box.closest(".mg") || document).querySelector(".mg-add");
      const bottom = add0 ? add0.getBoundingClientRect().bottom : window.innerHeight - 74;
      const pane = checking ? $(".cc-chk") : sc, h = bottom - pane.getBoundingClientRect().top - 68;
      if (bottom > 0) pane.style.height = Math.max(200, Math.floor(h)) + "px";
      show();
    };
    const place = () => { if (checking) return; if (pos == null) toMonth(); else sc.scrollTop = pos; };
    size(); place(); show();
    setTimeout(() => { size(); place(); show(); }, 340);   // 等切換分頁的動畫跑完再量一次
    window.onresize = () => { if (sc.isConnected) size(); };
    sc.onscroll = () => { pos = sc.scrollTop; show(); };
    $('[data-a="today"]').onclick = () => { checking = false; pos = null; render(box, cases, o); };
    $('[data-a="check"]').onclick = () => { checking = !checking; render(box, cases, o); };
    box.querySelectorAll(".cc-bar").forEach(b => b.onclick = () => { pos = sc.scrollTop; sc.onscroll = null; o.open(b.dataset.id); });   // 先記住位置，返回時回到同一個月
    $("#ccDate").onchange = (e) => { if (e.target.value) { pick = e.target.value; render(box, cases, o); } };
  }
  T.caseCal = { render, model, monthInfo, check, myDays };
})();
