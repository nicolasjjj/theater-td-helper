// 劇場幫幫｜資料欄位（劇場幫幫雲端；舊的 Notion、Google 試算表搬家時也照這份對應）
// 欄位型別：title 標題、text 文字、number 數字、select 單選、multi 多選、rel:xxx 關聯、date 日期（可有結束日）、url 網址、checkbox 勾選、content 內文
(() => {
  const NEED_KINDS = [["全程", 6, "blue"], ["裝拆", 9, "cyan"], ["裝台", 6, "red"], ["拆台", 6, "yellow"], ["裝車", 3, "olive"], ["卸車", 3, "tea"], ["演出", 6, "blue"]];
  const STATUS = [["尚未開始", "gray"], ["等待製作確認", "gray"], ["全部完成", "default"]];
  NEED_KINDS.forEach(([k, n, c]) => { for (let i = 1; i <= n; i++) STATUS.push([`${k}缺${i}`, c]); });
  const AREAS = ["雙北地區", "桃竹苗地區", "中部地區", "南部地區", "東部地區", "海外地區"];
  const HOMES = ["台北", "新北", "桃園", "台中", "台南", "高雄", "其他"];
  const SCHEMA = {
    cases: { db: "劇場の案子", tab: "案子", label: "案子", icon: "🎪", fields: [
      ["案名", "title"], ["職位", "select", ["負責人", "Crew"]], ["劇團", "rel:troupe"], ["進場日期", "date"], ["進場地點", "rel:venue"],
      ["裝車時間", "date"], ["裝車時刻", "text"], ["裝車地點", "text"], ["人力分配", "text"], ["Crew 狀態", "multi", STATUS.map(x => x[0])],
      ["問過的人", "rel:crew"], ["摳的人", "rel:crew"], ["負責人姓名", "text"], ["負責人時段費", "number"], ["負責人整筆費用", "number"],
      ["Crew時段費", "number"], ["前置", "text"], ["前置段數", "number"], ["打卡", "text"], ["時段表資料夾", "url"], ["巡演", "select", []],
      ["封存", "checkbox"], ["內容", "content"], ["Crew 備註", "text"], ["我的出席", "text"], ["找我的人", "text"], ["支出", "text"], ["時段表試算表", "url"], ["製作資料表單", "text"], ["資料繳交", "text"], ["問人紀錄", "text"], ["Crew 時段", "text"], ["需要人數", "text"], ["略過日期", "text"], ["Call Time 備份", "text"], ["職稱", "text"]] },
    crew: { db: "劇場のCrew", tab: "人員", label: "人員", icon: "👷", fields: [
      ["姓名", "title"], ["電話", "text"], ["時段費", "number"], ["居住地區", "select", HOMES], ["車號", "text"], ["時段費紀錄", "text"], ["備註", "text"], ["找人圈", "text"]] },
    venue: { db: "劇場の場館", tab: "場館", label: "場館", icon: "🏛️", fields: [
      ["場館名稱", "title"], ["地區", "select", AREAS], ["地址", "text"]] },
    troupe: { db: "劇場の劇團", tab: "劇團", label: "劇團", icon: "🎭", fields: [
      ["劇團名稱", "title"], ["抬頭", "text"], ["統編", "text"], ["寄送地址", "text"], ["聯絡人", "text"], ["電話", "text"]] },
  };
  // 網頁本體用舊名稱（TD姓名…）；資料庫用新名稱
  const ALIAS = { "負責人姓名": "TD姓名", "負責人時段費": "TD時段費", "負責人整筆費用": "TD整筆費用" };
  const BACK = Object.fromEntries(Object.entries(ALIAS).map(([a, b]) => [b, a]));
  const LEAD = ["TD", "負責人"];
  const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const WK = "日一二三四五六";
  // 新案子的 Call Time 表格：裝車、每一天、卸車
  function callRows(start, end, load, skip, off) {
    const rows = []; skip = skip || []; const offS = new Set(off || []);   // off：自訂不用去的日子（2026-12-03）   // skip：這一檔不用裝車／卸車（人力需求裡選的）
    // 2026-12-03：裝車跟進場第一天同一天（第一天早段裝車）就不另外一列，等於進場人員第一天的工作
    if (load && load !== start && !skip.includes("裝車")) { const l = new Date(load + "T00:00:00"); rows.push([`${l.getMonth() + 1}/${l.getDate()} (${WK[l.getDay()]}) 裝車`, ""]); /* 2026-12-03：日期放前面，跟拆台一樣 */ }
    if (start) {
      const d = new Date(start + "T00:00:00"), e = new Date((end || start) + "T00:00:00");
      const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`, pe = new Date(e); pe.setDate(pe.getDate() - 1);
      const strikeOnly = start !== (end || start) && offS.has(iso(pe));   // 最後一天前一天不用去 → 最後一天只去拆台，不列日期列
      for (let g = 0; d <= e && g < 60; g++, d.setDate(d.getDate() + 1)) if (!(strikeOnly && +d === +e) && !offS.has(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)) rows.push([`${d.getMonth() + 1}/${d.getDate()} (${WK[d.getDay()]})`, ""]);
      rows.push([`${e.getMonth() + 1}/${e.getDate()} (${WK[e.getDay()]}) 拆台`, ""]);   // 進場最後一天的拆台另外一列（拆台常常是另一批人）
    }
    if (load && !skip.includes("卸車")) rows.push(["卸車", ""]);
    return rows;
  }
  // 表格列的「身分」：裝車、卸車、拆台不管後面寫什麼日期都算同一列；其他列看日期（去掉星期）
  const ctKey = (a) => { a = String(a || ""); return /裝車/.test(a) ? "裝車" : /卸車/.test(a) ? "卸車" : /拆台/.test(a) ? "拆台" : a.replace(/\s*\(.*$/, "").trim(); };
  // ---------- 還缺幾人：照「需要人數」跟 Call Time 表格自動算 ----------
  // 全程：每一個進場日都排到（全天）的人；裝台、拆台：全程以外另外排到的人；裝車、卸車：各自獨立算那一列的總人數
  // 不含自己（和代班）；只來部分時段的人一樣算 1 人，另外列出日期讓人自己確認
  const NEED_AUTO = ["全程", "裝台", "拆台", "裝車", "卸車"];
  const NEED_TAGK = ["全程", "裝台", "演出", "拆台", "裝車", "卸車"];   // 還缺標籤的順序（「演出」只有按天設定會出現）
  const DAY_SEG = ["早", "午", "晚"];
  const isDayRow = (a) => /^\s*\d{1,2}\s*\/\s*\d{1,2}/.test(a || "") && !/裝車|卸車|拆台/.test(a || "");
  const dayTot = (v) => v && typeof v === "object" ? Math.max(0, ...DAY_SEG.map(x => +v[x] || 0)) : (+v || 0);
  const ZH_N = { "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7 };
  function needCalc(need, rows, slots, plan, excl) {
    need = need || {}; rows = rows || []; slots = slots || {};
    // excl：不算進人數的人。陣列＝每一列都不算（自己）；{ all, byKey } ＝ byKey 只在那一列不算（代班只在他代班的那天不算）
    const exAll = Array.isArray(excl) ? excl : ((excl && excl.all) || []), exBy = (excl && !Array.isArray(excl) && excl.byKey) || {};
    const ex = new Set(exAll.map(x => String(x || "").trim()).filter(Boolean));
    const names = (b, a) => { const rx = a !== undefined && exBy[ctKey(a)] ? new Set(exBy[ctKey(a)].map(x => String(x || "").trim())) : null; return [...new Set(String(b || "").split(/[、,，\n]+/).map(x => x.trim()).filter(x => x && !ex.has(x) && !(rx && rx.has(x))))]; };
    const isDay = (a) => /^\s*\d{1,2}\s*\/\s*\d{1,2}/.test(a || "") && !/裝車|卸車|拆台/.test(a || "");
    const slotOf = (n, a) => ((slots[n] || {})[ctKey(a)]) || "";
    const isFull = (n, a) => { const s = slotOf(n, a); return !s || s === "全天" || ["早", "午", "晚"].every(x => s.includes(x)); };
    if (need.mode === "day") return needCalcDay(need, rows, names, slotOf, isFull, isDay);
    const days = rows.filter(r => isDay(r.a));
    const full = (r) => names(r.b, r.a);   // 只來部分時段的人也算 1 人（另外列出日期提醒自己確認）
    const partial = days.filter(r => names(r.b, r.a).some(n => !isFull(n, r.a))).map(r => String(r.a).replace(/\s*\(.*$/, "").trim());
    let whole = days.length ? full(days[0]) : [];
    days.slice(1).forEach(r => { const f = new Set(full(r)); whole = whole.filter(n => f.has(n)); });
    const W = new Set(whole);
    const m = String(plan || "").match(/裝台?([0-9一二三四五六七]+)天/), sd = m ? (ZH_N[m[1]] || parseInt(m[1], 10) || 1) : 1;
    const setDays = days.slice(0, Math.max(1, sd));
    const row = (k) => rows.find(r => ctKey(r.a) === k);
    const extra = (r) => r ? names(r.b, r.a).filter(n => !W.has(n)).length : 0;
    const cnt = (r) => r ? names(r.b, r.a).length : 0;
    const have = { "全程": whole.length, "裝台": setDays.length ? Math.min(...setDays.map(r => full(r).filter(n => !W.has(n)).length)) : 0, "拆台": extra(row("拆台")), "裝車": row("裝車") ? cnt(row("裝車")) : (days.length ? full(days[0]).length : 0), "卸車": cnt(row("卸車")) || (W.size + extra(row("拆台"))) };   // 裝車、卸車各自獨立算總人數；卸車沒Call 人：預設拆台那一批人去
    const skip = Array.isArray(need.skip) ? need.skip : [];   // 這一檔不用裝車／卸車
    const short = {}; NEED_AUTO.forEach(k => { short[k] = skip.includes(k) ? 0 : Math.max(0, (+need[k] || 0) - have[k]); });
    const linked = !cnt(row("卸車")) && (+need["卸車"] || 0) === (+need["全程"] || 0) + (+need["拆台"] || 0);
    if (linked) short["卸車"] = 0;   // 卸車跟拆台同一批人：缺的已經算在拆台，不另外標
    Object.defineProperty(have, "_unload", { value: !!row("卸車"), enumerable: false });
    // 每一列：目前幾人／預計幾人（不含自己）；額外的都以全程為基準，裝車、拆台、卸車當全程的人也會在
    const N = (k) => +need[k] || 0, setSet = new Set(setDays);
    const per = rows.map(r => {
      let cur, tot;
      if (isDay(r.a)) { cur = full(r).length; tot = N("全程") + (setSet.has(r) ? N("裝台") : 0); }
      else { const k = ctKey(r.a); if (k === "拆台") { cur = W.size + have[k]; tot = N("全程") + N(k); } else if (k === "裝車" || k === "卸車") { if (skip.includes(k)) return null; cur = have[k]; tot = N(k); } else return null; }
      return tot ? { cur, tot, short: Math.max(0, tot - cur) } : null;
    });
    return { have, short, partial, rows: per, linked };
  }
  // ---------- 2026-12-02：人力需求「按天設定」 ----------
  // need = { mode: "day", days: { 列: 人數 或 { 早, 午, 晚 } }, skip }
  // 每一列照那一列排到的人算；分三段的列，每一段只算有來那一段的人（整天的人每段都算）
  // 裝台＝前面人數比最後一個演出天多的那幾天；其他進場日＝演出；拆台、裝車、卸車照列名
  function dayKinds(need, rows, isDay) {
    const days = need.days || {}, all = rows.filter(r => isDay(r.a));
    // 2026-12-03：中間有不用去的日子（自訂哪幾天）→ 照日期切成好幾段
    //   ・後面只剩最後一天（只去拆台，那天不列日期列）：前面都算裝台
    //   ・後面還有好幾天：前一段照原本的判斷，中斷後一律是彩排 / 演出
    const md0 = (a) => { const m = String(a || "").match(/(\d{1,2})\s*\/\s*(\d{1,2})/); return m ? [+m[1], +m[2]] : null; };
    let yr = 2000, pm = 0; const dt = (a) => { const m = md0(a); if (!m) return null; if (m[0] < pm) yr++; pm = m[0]; return new Date(yr, m[0] - 1, m[1]).getTime(); };
    const ts = all.map(r => dt(r.a)), strikeR = rows.find(r => ctKey(r.a) === "拆台"), tsS = strikeR ? dt(strikeR.a) : null, DAY = 864e5;
    const segs = []; all.forEach((r, i) => { if (!i || ts[i] === null || ts[i - 1] === null || ts[i] - ts[i - 1] > DAY * 1.5) segs.push([]); segs[segs.length - 1].push(r); });
    const strikeOnly = tsS !== null && ts.length && ts[ts.length - 1] !== null && tsS - ts[ts.length - 1] > DAY * 1.5;
    const dr = segs.length ? segs[0] : [];
    // 演出天的人數一定最少；裝台可能一天比一天少，但不會少於演出天
    // → 從第一天往下，人數比「最少的那天」多的都算裝台，碰到最少的那天開始就是演出天（還沒填的算 0，一天一天填下來會跟著變）
    // 2026-12-03：還沒填人數的日子（顯示「–」）不算進判斷：跟著前一天，不會因為 0 被當成演出
    const has = (r) => { const v = days[ctKey(r.a)]; return v !== undefined && v !== null && v !== ""; };
    const tot = (r) => dayTot(days[ctKey(r.a)]), setup = new Set(), setR = dr.filter(has), low = setR.length ? Math.min(...setR.map(tot)) : 0;
    dr.forEach((r, i) => { if (i === 0 || (setup.has(dr[i - 1]) && (!has(r) || tot(r) > low))) setup.add(r); });   // 第一天一定是裝台
    if (dr.length > 2 && setR.length === dr.length && dr.every(r => tot(r) === low)) setup.add(dr[1]);   // 每天都一樣多：前兩天算裝台
    if (strikeOnly && segs.length === 1) dr.forEach(r => setup.add(r));   // 後面只去拆台：前面都是裝台
    return (r) => { const k = ctKey(r.a); return k === "裝車" || k === "卸車" || k === "拆台" ? k : isDay(r.a) ? (setup.has(r) ? "裝台" : "演出") : ""; };
  }
  function needCalcDay(need, rows, names, slotOf, isFull, isDay) {
    const days = need.days || {}, skip = Array.isArray(need.skip) ? need.skip : [], kindOf = dayKinds(need, rows, isDay);
    const short = { "全程": 0, "裝台": 0, "演出": 0, "拆台": 0, "裝車": 0, "卸車": 0 }, have = {}, partial = [];
    const per = rows.map(r => {
      const k = ctKey(r.a), kind = kindOf(r), v = days[k];
      if (!kind || v === undefined || skip.includes(kind)) return null;
      const ns = names(r.b, r.a), tot = dayTot(v);
      let sh = 0, segs = null;
      if (v && typeof v === "object") {
        segs = {};
        DAY_SEG.forEach(x => { const nd = +v[x] || 0, hv = ns.filter(n => { const sl = slotOf(n, r.a); return !sl || sl === "全天" || sl.includes(x); }).length; segs[x] = { need: nd, have: hv, short: Math.max(0, nd - hv) }; sh = Math.max(sh, segs[x].short); });
      } else if (isDay(r.a) && ns.some(n => !isFull(n, r.a))) {
        // 2026-12-03：有人只來部分時段 → 早、午、晚每一段都要湊滿這個人數，不同的人補不同的洞
        segs = {}; DAY_SEG.forEach(x => { const hv = ns.filter(n => { const sl = slotOf(n, r.a); return !sl || sl === "全天" || sl.includes(x); }).length; segs[x] = { need: tot, have: hv, short: Math.max(0, tot - hv) }; sh = Math.max(sh, segs[x].short); });
      } else sh = Math.max(0, tot - ns.length);
      short[kind] = Math.max(short[kind], sh); have[k] = ns.length;
      return tot ? { cur: ns.length, tot, short: sh, kind, segs, a: r.a } : { cur: ns.length, tot: 0, short: 0, kind, segs, a: r.a };
    });
    // 2026-12-03：每天都缺的那幾個算「全程缺」，其他天多缺的才算裝台／演出／拆台／卸車缺（例如每天缺 2、裝台那兩天缺 4 → 全程缺2、裝台缺2）
    const core = per.filter(x => x && x.tot && (x.kind === "裝台" || x.kind === "演出" || x.kind === "拆台"));
    // 沒有「演出缺」：演出天缺的都算全程缺（演出天的人就是全程的人）
    const show = core.filter(x => x.kind === "演出"), base = show.length ? Math.max(...show.map(x => x.short)) : core.length > 1 ? Math.min(...core.map(x => x.short)) : 0;
    short["演出"] = 0;
    if (base > 0) { ["裝台", "拆台"].forEach(k => { short[k] = 0; }); core.forEach(x => { if (x.kind !== "演出") short[x.kind] = Math.max(short[x.kind], x.short - base); }); short["全程"] = base;
      const un = per.find(x => x && x.kind === "卸車" && x.tot); if (un) short["卸車"] = Math.max(0, un.short - base); }   // 卸車通常是拆台那批人：全程的人也算
    // 2026-12-03：裝台／拆台哪幾天、哪幾段還缺（複製Call 人訊息用）：扣掉全程缺的人數後還缺的
    const gap = per.filter(x => x && x.tot && (x.kind === "裝台" || x.kind === "拆台") && x.short - base > 0).map(x => {
      const sg = x.segs ? DAY_SEG.filter(s2 => x.segs[s2].short - base > 0) : null; return { a: x.a, kind: x.kind, segs: sg && sg.length < 3 ? sg : null }; });
    return { have, short, partial, gap, rows: per.map(x => x && x.tot ? x : null), dayRows: per, linked: false, day: true };
  }
  // 自訂不用去的日子（JSON 陣列，YYYY-MM-DD）
  const offOf = (r) => { try { const a = JSON.parse((r && r["略過日期"]) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  // 人力需求 JSON 加上「還缺哪幾天」（gap），沒有就拿掉
  function needWithGap(need, calc) { const o = Object.assign({}, need); delete o.gap; if (calc && calc.gap && calc.gap.length) o.gap = calc.gap; return JSON.stringify(o); }
  // 自動算出來的「還缺」標籤：手動的「全部找齊」「人數尚未確認」留著
  function needTags(stt, short, need) {
    let gap = NEED_TAGK.filter(k => short[k] > 0).map(k => `${k}缺${short[k]}`);
    // 2026-12-02：裝台、拆台缺的人數一樣 → 合併成「裝拆缺N」（通常就是同一批人）
    if (short["裝台"] > 0 && short["裝台"] === short["拆台"]) { const n = short["裝台"]; gap = gap.filter(t => !/^(裝台|拆台)缺/.test(t)); gap.splice(gap.length && gap[0].startsWith("全程") ? 1 : 0, 0, `裝拆缺${n}`); }
    let keep = (stt || []).filter(t => !/缺\d+$/.test(t) && t !== "尚未開始" && t !== "等待製作確認" && !(gap.length && t === "全部完成"));   // 還缺人就不算找齊
    // 2026-12-02：有填需要幾人、而且不缺人 → 自動標「全部找齊」
    const sk = (need && Array.isArray(need.skip)) ? need.skip : [];
    const tot = need ? (need.mode === "day" ? Object.values(need.days || {}).reduce((a, v) => a + dayTot(v), 0) : NEED_AUTO.reduce((a, k) => a + (sk.includes(k) ? 0 : (+need[k] || 0)), 0)) : 0;
    if (!gap.length && tot > 0 && !keep.includes("全部完成")) keep = ["全部完成"].concat(keep);
    // 2026-12-03：人數還沒填（每天都 0）→ 標「尚未開始」，不會什麼都沒有
    if (!gap.length && !tot && !keep.includes("全部完成")) keep = ["尚未開始"].concat(keep);
    return gap.concat(keep);
  }
  // 舊的案子（只有手動標籤）：需要人數＝目前排到的人＋標籤上缺的人
  function needMigrate(stt, have) {
    stt = stt || [];
    const add = {}; let any = stt.includes("全部完成");
    stt.forEach(t => { const x = t.match(/^(.+)缺(\d+)$/); if (!x) return; any = true; (x[1] === "裝拆" ? ["裝台", "拆台"] : [x[1]]).forEach(k => { if (NEED_AUTO.includes(k)) add[k] = Math.max(add[k] || 0, +x[2]); }); });
    if (!any) return null;
    const o = {}; NEED_AUTO.forEach(k => { o[k] = (have[k] || 0) + (add[k] || 0); });
    if (!("卸車" in add)) o["卸車"] = have._unload ? Math.max(have["卸車"] || 0, o["全程"] + o["拆台"]) : 0;   // 卸車預設跟拆台同一批人
    return o;
  }
  // 我在這一檔哪幾天：{ off: [不在的列], sub: 代班的人, subs: { 列: 這一天另外的代班（空字串＝這天代班還沒找到） } }
  const attOf = (r) => { try { const j = JSON.parse((r && r["我的出席"]) || "{}") || {}; const subs = j.subs && typeof j.subs === "object" ? j.subs : {}; return { off: Array.isArray(j.off) ? j.off : [], sub: String(j.sub || ""), subs, segs: j.segs && typeof j.segs === "object" ? j.segs : {} }; } catch (e) { return { off: [], sub: "", subs: {} }; } };
  // 某一列的代班：我在 → null；不在 → { name: 代班的人（可能空白）, tbd: 代班還沒找到 }
  const subAt = (att, key) => { if (!att || !(att.off || []).includes(key)) return null; const o = att.subs || {}; if (Object.prototype.hasOwnProperty.call(o, key)) { const n = String(o[key] || "").trim(); return { name: n, tbd: !n }; } return { name: att.sub || "", tbd: false }; };
  const subNames = (att) => [...new Set([(att || {}).sub, ...Object.values((att || {}).subs || {})].map(x => String(x || "").trim()).filter(Boolean))];
  const hex32 = () => Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, "0")).join("");
  // 改期：「按天設定」的人數是綁日期存的 → 跟著搬到新日期，不然新的日子沒有人數、還缺的日期停在舊的
  //   裝台那幾天整組跟著第一天走；多加（或少掉）的天算在演出天；拆台那一列本來就跟著最後一天
  function needShift(need, oldRows, newRows) {
    if (!need || need.mode !== "day" || !need.days) return null;
    const keys = (rs) => (rs || []).map(r => r.a).filter(isDayRow).map(ctKey);
    const a = keys(oldRows), b = keys(newRows), days = need.days;
    if (!a.length || !b.length || a.join() === b.join()) return null;
    const kindOf = dayKinds(need, oldRows, isDayRow), dayRows = oldRows.filter(r => isDayRow(r.a));
    let n = 0; while (n < dayRows.length && kindOf(dayRows[n]) === "裝台") n++;
    const setup = a.slice(0, n).map(k => days[k]), show = a.slice(n).map(k => days[k]);
    const next = Object.assign({}, days); a.forEach(k => delete next[k]);
    b.forEach((k, i) => {
      // 演出天從最後一天往回對；不夠的用第一個演出天（原本沒有演出天就用最後一個裝台天）
      const j = show.length - (b.length - i);
      const v = i < n ? setup[i] : show.length ? show[Math.max(0, j)] : setup[n - 1];
      if (v !== undefined) next[k] = v;
    });
    return Object.assign({}, need, { days: next });
  }
  window.__tdh = window.__tdh || {};
  Object.assign(window.__tdh, { SCHEMA, ALIAS, BACK, LEAD, STATUS, NEED_KINDS, NEED_AUTO, NEED_TAGK, DAY_SEG, dayTot, dayKinds, isDayRow, needCalc, needTags, needWithGap, offOf, needMigrate, needShift, isoDay, callRows, ctKey, attOf, subAt, subNames, hex32 });
  // 內建常用場館：新使用者第一次建立資料時自動放進去（名稱, 地區）
  window.__tdh.BUILTIN_VENUES = [["ET實驗劇場", "雙北地區"], ["NT國家劇院", "雙北地區"], ["北藝中心_大劇院", "雙北地區"], ["北藝中心_球劇場", "雙北地區"], ["北藝中心_藍盒子", "雙北地區"], ["南村劇場", "雙北地區"], ["城市舞台", "雙北地區"], ["戲曲中心_多功能廳", "雙北地區"], ["戲曲中心_大表演廳", "雙北地區"], ["戲曲中心_小表演廳", "雙北地區"], ["水源劇場", "雙北地區"], ["空總劇場", "雙北地區"], ["華山烏梅劇場", "雙北地區"], ["萬座曉劇場", "雙北地區"], ["西門紅樓", "雙北地區"], ["親子劇場", "雙北地區"], ["遊心劇場", "雙北地區"], ["新竹縣政府文化局_實驗劇場", "桃竹苗地區"], ["新竹縣政府文化局_演藝廳", "桃竹苗地區"], ["桃園米倉劇場", "桃竹苗地區"], ["台中歌劇院_中劇院", "中部地區"], ["台中歌劇院_大劇場", "中部地區"], ["台中歌劇院_大劇院", "中部地區"], ["台中歌劇院_小劇場", "中部地區"], ["員林演藝廳", "中部地區"], ["台南原生劇場", "南部地區"], ["台南吳園", "南部地區"], ["大東文化中心演藝廳", "南部地區"], ["屏東演藝廳", "南部地區"], ["衛武營_戲劇院", "南部地區"], ["衛武營_繪景工廠", "南部地區"], ["屏東藝術館", "南部地區"], ["高雄中山堂", "南部地區"], ["宜蘭傳藝中心_蔣渭水演藝廳", "東部地區"], ["廣藝廳", ""]];
})();
