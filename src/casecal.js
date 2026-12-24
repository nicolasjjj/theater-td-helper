// 劇場幫幫｜我的案子「行事曆」：看這個月案子分佈、休息週、前置週，接統籌案前先檢查
// 測試中：只有冠佑（T.isOwner）看得到
(() => {
  const T = window.__tdh = window.__tdh || {};
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const day = (iso) => new Date(iso + "T00:00:00");
  const add = (iso, n) => { const d = day(iso); d.setDate(d.getDate() + n); return T.isoDay(d); };
  const monday = (iso) => add(iso, -((day(iso).getDay() + 6) % 7));
  const md = (iso) => `${+iso.slice(5, 7)}/${+iso.slice(8, 10)}`;
  const EMPTY_DAYS = 4, PREP_WEEKS = 3;   // 一週有幾天沒事算空週；統籌案進場前幾週算前置
  // 顏色跟 App 裡的標籤一樣：休息週＝「全程缺」藍、前置週＝「拆台缺」橘、Crew＝「當Crew」標籤粉紅
  const css = `
  .mg-body:has(.cc){overflow:hidden;display:flex;flex-direction:column;padding-bottom:calc(env(safe-area-inset-bottom) + 14px)}
  .mg.embed .mg-body:has(.cc){padding-bottom:16px}
  .mg-body:has(.cc) #mgBody,.mg-body:has(.cc) #mgList,.cc,.cc-cal{flex:1;min-height:0;display:flex;flex-direction:column;width:100%}
  .mg-body:has(.cc) #mgSubTabs,.cc-top,.cc-hd,.cc-dock{flex:none}
  .cc [hidden]{display:none!important}
  .cc{--cc-pink:#e6338a;--cc-blue:#4a86c5;--cc-amber:#c99412}
  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .cc{--cc-pink:#ff5fae}}
  :root[data-theme=dark] .cc{--cc-pink:#ff5fae}
  .cc-top{display:flex;align-items:center;gap:8px;min-height:32px}.cc-top b{font-size:17px;margin-right:auto}
  .cc-top button{border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit;font-size:12.5px;font-weight:700;border-radius:999px;padding:4px 12px;min-height:30px;cursor:pointer}
  .cc-top button.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)}
  .cc-hd,.cc-wk,.cc-ml{display:grid;grid-template-columns:20px repeat(7,minmax(0,1fr))}
  .cc-hd{text-align:center;font-size:11px;color:var(--muted);line-height:18px;border-bottom:1px solid var(--line)}
  .cc-sc{position:relative;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;flex:1;min-height:0}
  .cc-ml span{font-size:14px;font-weight:800;color:#e5605a;text-align:center;line-height:18px;padding-top:2px;border-top:1px solid var(--line);white-space:nowrap}
  .cc-wk{grid-template-rows:19px;grid-auto-rows:minmax(15px,auto);row-gap:1px;padding-bottom:2px;border-top:1px solid var(--line);min-height:60px;box-sizing:border-box;align-content:start}
  .cc-mark{grid-column:1;grid-row:1/span var(--rows);margin:2px 2px 0 0;border-radius:5px;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:11px;font-weight:800;color:#fff}
  .cc-n{grid-row:1;text-align:center;font-size:13px;font-weight:700;line-height:19px}
  .cc-n i{font-style:normal;display:inline-block;min-width:19px;border-radius:10px}.cc-n.now i{background:#c0483a;color:#fff}
  .cc-bar{align-self:start;margin:0 1px;border:0;border-radius:4px;background:var(--accent);color:var(--accent-ink,#fff);font:inherit;font-size:10.5px;font-weight:700;line-height:15px;padding:0 3px;text-align:left;white-space:nowrap;overflow:hidden;cursor:pointer;min-width:0;min-height:0}
  .cc-bar.crew{background:var(--cc-pink)}
  .cc{position:relative}.cc-bar{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  .cc-tip{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45)}
  .cc-tip div{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:14px;padding:14px 18px;min-width:200px;max-width:100%;box-sizing:border-box;box-shadow:0 8px 24px rgba(0,0,0,.4);word-break:break-word}
  .cc-tip b{display:block;font-size:17px;margin-bottom:6px}.cc-tip span{display:block;font-size:13px;color:var(--muted);line-height:1.7}
  .cc-bar.ap{background:var(--card);color:var(--ink);box-shadow:inset 0 0 0 1px var(--muted);cursor:pointer;font-weight:600}
  .cc-bar.two{line-height:13px;font-size:10px;padding:1px 2px}.cc-bar.two span,.cc-bar.two small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cc-bar.two small{font-size:9px;opacity:.85;margin:0;padding:0;color:inherit;line-height:12px}
  .cc-rest{background:var(--cc-blue);color:#fff}.cc-prep{background:var(--cc-amber);color:#fff}
  .cc-dock{margin:8px 74px 0 -4px;height:60px;box-sizing:border-box;background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:4px 8px}
  .cc-dock div{display:flex;gap:6px}.cc-dock span{flex:1;border-radius:8px;padding:0 8px;line-height:24px;font-size:12px;font-weight:700;white-space:nowrap}.cc-dock span b{font-size:17px;margin-left:4px}
  .cc-dock p{margin:4px 0 0;line-height:18px;font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden}
  .cc-dock.cc-warn{border-color:var(--cc-amber)}.cc-dock.cc-bad{border-color:#c0483a}.cc-dock.cc-ok{border-color:var(--cc-blue)}
  .cc-pane{flex:1;min-height:0;overflow-y:auto;font-size:14px;padding-top:8px}
  .cc-pane ol{margin:4px 0 10px;padding-left:20px;line-height:1.7}
  .cc-pane textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px;min-height:74px}
  .cc-go{display:flex;gap:8px;margin:8px 0}.cc-go button{font:inherit;font-weight:700;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:9px 16px;cursor:pointer}.cc-go button.main{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)}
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
  const norm = (t) => String(t || "").replace(/[\s《》【】「」()（）]/g, "").toLowerCase();
  function model(cases, apple) {
    const list = cases.map(r => ({ r, days: myDays(r) })).filter(x => x.days.length);
    // Apple 裡跟案子同一天、名字重複的行程不再重複顯示
    const extra = (apple || []).filter(a => { const t = norm(a.title); return !list.some(c => { const n = norm(c.r["案名"]); return n.length > 1 && t.length > 1 && (t.includes(n) || n.includes(t)) && a.days.some(d => c.days.includes(d)); }); });
    const busy = new Set([...list.flatMap(x => x.days), ...extra.filter(a => a.busy).flatMap(a => a.days)]);
    const free = (w, from) => [0, 1, 2, 3, 4, 5, 6].filter(i => { const x = add(w, i); return (!from || x >= from) && !busy.has(x); }).length;
    const loadIns = list.filter(x => isLead(x.r)).map(x => monday(x.r["進場日期"].start.slice(0, 10)));
    const inPrep = (w) => loadIns.some(l => w < l && w >= add(l, -7 * PREP_WEEKS));
    return { list, extra, busy, free, inPrep };
  }
  // 一週從週一開始，算在「週四所在的那個月」，跨月的週不會算兩次
  function monthInfo(m, ym) {
    const weeks = [];
    for (let w = monday(ym + "-01"); w.slice(0, 7) <= ym || add(w, 3).slice(0, 7) <= ym; w = add(w, 7)) weeks.push(w);
    const shown = weeks.filter(w => w.slice(0, 7) === ym || add(w, 6).slice(0, 7) === ym);
    const empty = shown.filter(w => add(w, 3).slice(0, 7) === ym && m.free(w) >= EMPTY_DAYS);
    // 靠近統籌案進場的 3 週都是前置週，更早的空週才是休息週
    const kind = {}; empty.forEach(w => { kind[w] = m.inPrep(w) ? "prep" : "rest"; });
    return { shown, kind, rest: empty.filter(w => kind[w] === "rest").length, prep: empty.filter(w => kind[w] === "prep").length };
  }
  // 接統籌案前檢查：進場那週往前 3 週有幾個空週
  function check(m, date, today) {
    const base = monday(date);
    const weeks = [3, 2, 1].map(i => { const w = add(base, -7 * i), past = add(w, 6) < today; return { w, past, empty: !past && m.free(w, today) >= EMPTY_DAYS }; });
    const n = weeks.filter(x => x.empty).length;
    return { weeks, n, level: n >= 3 ? "ok" : n === 2 ? "warn" : "bad", text: n >= 3 ? "可以接" : n === 2 ? "接之前想一下" : "不建議接" };
  }

  // Apple 公開行事曆：連結只存在這支手機，透過自己的伺服器代抓
  const LINKS = "tdh.cc.ics", CACHE = "tdh.cc.icsData";
  const get = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };
  const put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let syncing = false, syncErr = "", tried = 0;
  async function sync() {
    const links = get(LINKS) || []; if (!links.length) return;
    syncing = true; syncErr = ""; tried = Date.now();
    try {
      const texts = [];
      for (const url of links) {
        const r = await fetch("/api/ics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
        const t = await r.text();
        if (!r.ok || !t.includes("BEGIN:VCALENDAR")) throw new Error("連結讀不到，確認「公開行事曆」有打開");
        texts.push(t);
      }
      if (JSON.stringify(get(LINKS)) === JSON.stringify(links)) put(CACHE, { at: Date.now(), texts });
    } catch (e) { syncErr = e.message && !/fetch/i.test(e.message) ? e.message : "沒有網路，先用上次抓到的"; }
    syncing = false;
  }
  function appleEvents(from, to) {
    const c = get(CACHE); if (!c || !(get(LINKS) || []).length) return [];
    return c.texts.flatMap(t => T.ics.parse(t, from, to));
  }

  let pick = "", pos = null, mode = "cal", ro = null;
  function render(box, cases, o) {
    if (!document.getElementById("ccCss")) { const st = document.createElement("style"); st.id = "ccCss"; st.textContent = css; document.head.appendChild(st); }
    const today = T.isoDay(new Date()), nowYm = today.slice(0, 7); pick = pick || add(monday(today), 14);
    const apple = appleEvents(add(today, -730), add(today, 800)), checking = mode === "check";
    const m = model(cases, apple), cache = {}, infoOf = (ym) => cache[ym] || (cache[ym] = monthInfo(m, ym));
    // 上下滑的範圍：往前 3 個月（或最早的案子，最多 2 年）到往後 1 年（或最晚的案子）
    const days = [...m.busy].sort(), lo = [add(today, -92), days[0] || today].sort()[0], first = [lo, add(today, -730)].sort()[1];
    const last = [add(today, 365), days[days.length - 1] || today].sort()[1];
    let weeks = "";
    const tips = [];
    const span = (days) => days.length > 1 ? `${md(days[0])} – ${md(days[days.length - 1])}` : md(days[0]);
    const tip = (b) => tips.push(b.a ? [b.a.title, span(b.a.days) + "　" + b.a.time, b.a.loc && "@" + b.a.loc] : [b.r["案名"] || "（未命名）", span(myDays(b.r)), o.venue && o.venue(b.r) && "@" + o.venue(b.r)]) - 1;
    for (let w = monday(first.slice(0, 7) + "-01"); w <= last; w = add(w, 7)) {
      const ds = [0, 1, 2, 3, 4, 5, 6].map(i => add(w, i)), ym = ds[3].slice(0, 7), kind = infoOf(ym).kind[w];
      const lanes = [], bars = [];
      m.list.forEach(({ r, days: mine }) => {
        const set = new Set(mine);
        for (let i = 0; i < 7; i++) if (set.has(ds[i])) { let j = i; while (j < 6 && set.has(ds[j + 1])) j++; bars.push({ r, i, j }); i = j; }
      });
      m.extra.forEach(a => {
        const i = ds.findIndex(x => a.days.includes(x)); if (i < 0) return;
        let j = i; while (j < 6 && a.days.includes(ds[j + 1])) j++; bars.push({ a, i, j });
      });
      bars.sort((a, b) => a.i - b.i || (b.j - b.i) - (a.j - a.i));
      bars.forEach(b => { let n = 0; while (lanes[n] !== undefined && lanes[n] >= b.i) n++; lanes[n] = b.j; b.lane = n; });
      const label = (b) => { if (b.a) return esc(b.a.title); const name = esc(b.r["案名"] || "（未命名）"), at = o.venue ? esc(o.venue(b.r)) : ""; return !at ? name : b.j - b.i < 2 ? `<span>${name}</span><small>@${at}</small>` : `${name}@${at}`; };
      const one = ds.findIndex(x => x.slice(8) === "01");
      if (one >= 0) weeks += `<div class="cc-ml"><span style="grid-column:${one + 2}">${+ds[one].slice(5, 7)}月</span></div>`;
      weeks += `<div class="cc-wk" data-ym="${ym}" data-w="${w}" style="--rows:${Math.max(2, lanes.length) + 1}">`
        + (kind ? `<i class="cc-mark cc-${kind}">${kind === "rest" ? "休" : "前"}</i>` : "")
        + ds.map((x, i) => `<span class="cc-n${x === today ? " now" : ""}" style="grid-column:${i + 2}"><i>${+x.slice(8)}</i></span>`).join("")
        + bars.map(b => b.a ? `<span class="cc-bar ap" data-k="${tip(b)}" style="grid-column:${b.i + 2}/${b.j + 3};grid-row:${b.lane + 2}">${label(b)}</span>` : `<button type="button" class="cc-bar${isLead(b.r) ? "" : " crew"}${b.j - b.i < 2 ? " two" : ""}" data-id="${esc(b.r.id)}" data-k="${tip(b)}" style="grid-column:${b.i + 2}/${b.j + 3};grid-row:${b.lane + 2}">${label(b)}</button>`).join("")
        + `</div>`;
    }
    const c = check(m, pick, today);
    box.innerHTML = `<div class="cc">
      <div class="cc-top"><b></b><button type="button" data-a="today">今天</button><button type="button" data-a="check" class="${checking ? "on" : ""}">接案檢查</button><button type="button" data-a="apple" class="${mode === "apple" ? "on" : ""}">Apple</button></div>
      <div class="cc-cal"${mode !== "cal" ? " hidden" : ""}><div class="cc-hd"><span></span>${"一二三四五六日".split("").map(x => `<span>${x}</span>`).join("")}</div><div class="cc-sc">${weeks}</div></div>
      <div class="cc-pane cc-chk"${checking ? "" : " hidden"}><label>新統籌案進場日<input type="date" id="ccDate" value="${pick}"></label>
        ${c.weeks.map(x => `<div class="cc-row"><span>${md(x.w)} – ${md(add(x.w, 6))}</span><em class="${x.empty ? "cc-prep" : ""}">${x.past ? "已過" : x.empty ? "空週" : "有案"}</em></div>`).join("")}
        <div class="cc-msg cc-${c.level}"><b>${c.text}</b>進場前 3 週有 ${c.n} 個空週</div>
        <div class="cc-note">算案子和已連接的 Apple 行程（整天或 4 小時以上）。空週＝週一到週日有 ${EMPTY_DAYS} 天以上沒事；跨月的週算在週四那個月。</div></div>
      <div class="cc-pane cc-ap"${mode === "apple" ? "" : " hidden"}>
        <b>連接 Apple 行事曆</b>
        <ol><li>開 iPhone「行事曆」，點下面中間的「行事曆」</li><li>點要連接那本旁邊的 ⓘ</li><li>打開「公開行事曆」→「分享連結」→ 拷貝</li><li>貼到下面（多本就一行一個）</li></ol>
        <textarea id="ccLinks" placeholder="webcal://p00-caldav.icloud.com/published/2/…" autocapitalize="off" autocorrect="off" spellcheck="false">${esc((get(LINKS) || []).join("\n"))}</textarea>
        <div class="cc-go"><button type="button" class="main" data-a="save">儲存並讀取</button>${get(LINKS) ? '<button type="button" data-a="off">移除連接</button>' : ""}</div>
        <div id="ccStat">${esc(syncing ? "讀取中…" : syncErr || (get(CACHE) ? `已讀到 ${apple.length} 個行程（含重複的每一次）` : ""))}</div>
        <div class="cc-note">公開連結拿到的人都看得到那本行事曆，不要傳給別人；不想用了，到 iPhone 把「公開行事曆」關掉。連結只存在這支手機。</div></div>
      <div class="cc-dock"><div><span class="cc-rest"></span><span class="cc-prep"></span></div><p></p></div></div>`;
    const $ = (q) => box.querySelector(q), sc = $(".cc-sc");
    let placed = false;
    const show = () => {   // 標題和下面的數字跟著畫面中的月份走
      const at = sc.scrollTop + (sc.clientHeight || 320) * 0.5;
      let ym = nowYm;
      if (mode === "cal") for (const w of sc.querySelectorAll(".cc-wk")) { if (w.offsetTop > at) break; ym = w.dataset.ym; }
      const info = infoOf(ym), [y, mo] = ym.split("-").map(Number);
      const msg = !info.rest ? ["bad", "這個月沒有完整休息週"] : info.rest === 1 ? ["warn", "只剩 1 週完整休息"] : ["ok", `有 ${info.rest} 週完整休息`];
      $(".cc-top b").textContent = `${y} 年 ${mo} 月`;
      $(".cc-dock .cc-rest").innerHTML = `休息週<b>${info.rest}</b>`; $(".cc-dock .cc-prep").innerHTML = `前置週<b>${info.prep}</b>`;
      $(".cc-dock p").textContent = msg[1]; $(".cc-dock").className = `cc-dock cc-${msg[0]}`;
    };
    const toMonth = () => { const w = sc.querySelector(`.cc-wk[data-ym="${nowYm}"]`); if (!w) return; const l = w.previousElementSibling; sc.scrollTop = (l && l.className === "cc-ml" ? l : w).offsetTop; };
    const place = () => {   // 畫面真的看得到（有高度）才捲到位置
      if (placed || !sc.isConnected || !sc.clientHeight) return;
      const page = box.closest("#mgScroll"); if (page) page.scrollTop = 0;
      if (pos == null) toMonth(); else sc.scrollTop = pos;
      placed = true; show();
    };
    if (ro) ro.disconnect();
    ro = new ResizeObserver(place); ro.observe(sc);
    place(); show();
    sc.onscroll = () => { if (!placed || !sc.clientHeight) return; pos = sc.scrollTop; show(); };
    const redraw = () => { if (box.querySelector(".cc") && box.isConnected) render(box, cases, o); };
    if (!syncing && (get(LINKS) || []).length && Date.now() - tried > 6e5) sync().then(redraw);
    $('[data-a="today"]').onclick = () => { mode = "cal"; pos = null; render(box, cases, o); };
    $('[data-a="check"]').onclick = () => { mode = checking ? "cal" : "check"; render(box, cases, o); };
    $('[data-a="apple"]').onclick = () => { mode = mode === "apple" ? "cal" : "apple"; render(box, cases, o); };
    $('[data-a="save"]').onclick = () => {
      const links = $("#ccLinks").value.split(/\s+/).filter(Boolean);
      if (!links.length || !links.every(x => /^(webcal|https):\/\/[a-z0-9-]*caldav\.icloud\.com\/published\//i.test(x))) { $("#ccStat").textContent = "這不是 iCloud 公開行事曆的連結"; return; }
      put(LINKS, links); put(CACHE, null); const done = sync(); redraw(); done.then(redraw);
    };
    const off = $('[data-a="off"]'); if (off) off.onclick = () => { put(LINKS, null); put(CACHE, null); syncErr = ""; redraw(); };
    // 長按任何一條看完整名稱；點一下：幫幫的案子進編輯頁，Apple 行程只看內容
    const showTip = (k) => {
      const [name, ...rest] = tips[k], el = document.createElement("div"); let ready = false; setTimeout(() => { ready = true; }, 400);   // 長按放開的那一下不要馬上關掉
      el.className = "cc-tip";
      el.innerHTML = `<div><b>${esc(name)}</b>${rest.filter(Boolean).map(x => `<span>${esc(x)}</span>`).join("")}</div>`;
      el.onclick = () => { if (ready) el.remove(); };
      $(".cc").appendChild(el);
    };
    box.querySelectorAll(".cc-bar").forEach(b => {
      let timer = null, held = false, x = 0, y = 0;
      const stop = () => { clearTimeout(timer); timer = null; };
      b.onpointerdown = (e) => { held = false; x = e.clientX; y = e.clientY; stop(); timer = setTimeout(() => { held = true; showTip(b.dataset.k); }, 450); };
      b.onpointermove = (e) => { if (Math.abs(e.clientX - x) > 8 || Math.abs(e.clientY - y) > 8) stop(); };
      b.onpointerup = b.onpointercancel = b.onpointerleave = stop;
      b.oncontextmenu = (e) => e.preventDefault();
      b.onclick = () => {
        if (held) { held = false; return; }
        if (!b.dataset.id) return showTip(b.dataset.k);
        pos = sc.scrollTop; sc.onscroll = null; o.open(b.dataset.id);   // 先記住位置，返回時回到同一個月
      };
    });
    $("#ccDate").onchange = (e) => { if (e.target.value) { pick = e.target.value; render(box, cases, o); } };
  }
  T.caseCal = { render, model, monthInfo, check, myDays };
})();
