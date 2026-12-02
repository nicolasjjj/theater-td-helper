// 劇場幫幫｜問人追蹤（先只開放測試帳號）
// 複製訊息後點名字記「問過」；找人卡片顯示誰還沒回；Crew 依 4 圈排列。
// 資料：案子的「問人紀錄」（JSON：{ crewId: { at: "YYYY-MM-DD", st: "ask" | "yes" | "no" } }）、Crew 的「找人圈」（1–4）、Crew 的「備註」。
(() => {
  const T = window.__tdh;
  const RINGS = [["1", "可以獨立作業"], ["2", "固定班底"], ["3", "合作過"], ["4", "朋友介紹"]];
  const OUT = "x";   // 沒在做劇場了：平常不出現，搜尋才出現
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const today = () => T.isoDay(new Date());
  const daysAgo = (d) => d ? Math.round((new Date(today() + "T00:00:00") - new Date(d + "T00:00:00")) / 864e5) : null;
  const md = (d) => { const x = new Date(d + "T00:00:00"); return `${x.getMonth() + 1}/${x.getDate()}`; };
  const on = () => true;   // 問人追蹤：開放給所有人
  const idOfUrl = (u) => { const m = String(u || "").replace(/-/g, "").match(/[0-9a-f]{32}/i); return m ? m[0].toLowerCase() : ""; };
  const parse = (r) => { try { const o = JSON.parse((r && r["問人紀錄"]) || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };

  // ---------- 資料 ----------
  let cases = [], crew = [];
  async function load(fresh) {
    [cases, crew] = await Promise.all([T.store().list("cases", fresh), T.store().list("crew", fresh)]);
    cases.forEach(c => { c._asks = parse(c); c._booked = new Set((c["摳的人"] || []).map(String)); });
  }
  const caseOf = (id) => cases.find(c => idOfUrl(c.id) === id || c.id === id);
  const rangeOf = (c) => { const d = c["進場日期"] || {}, l = (c["裝車時間"] || {}).start; const s = [l, d.start].filter(Boolean).sort()[0]; return s ? [s, d.end || d.start || s] : null; };
  // 某人這一檔的狀態：排進表格（摳的人）就算「可以」
  const stOf = (c, pid) => c._booked.has(pid) ? "yes" : (c._asks[pid] || {}).st || "";
  function hintOf(p, target) {
    const out = [], r = rangeOf(target);
    if (r) {
      const hit = cases.find(c => c !== target && c._booked.has(p.id) && (() => { const q = rangeOf(c); return q && q[0] <= r[1] && q[1] >= r[0]; })());
      if (hit) { const q = rangeOf(hit); out.push(`已排 ${md(q[0] > r[0] ? q[0] : r[0])}`); }
    }
    let last = "";
    cases.forEach(c => { const a = c._asks[p.id]; if (a && a.at > last) last = a.at; });
    const n = daysAgo(last);
    if (!last) out.push("還沒問過"); else if (n >= 60) out.push(`上次問 ${Math.round(n / 30)} 個月前`);
    return out;
  }
  const saveT = {}, pend = {};
  const write = (c) => T.store().update("cases", c.id, { "問人紀錄": Object.keys(c._asks).length ? JSON.stringify(c._asks) : "" }).catch(e => T.toast && T.toast("問人紀錄沒有存成功：" + (e.message || e)));
  function saveCase(c) {
    clearTimeout(saveT[c.id]); pend[c.id] = c;
    saveT[c.id] = setTimeout(() => { delete pend[c.id]; write(c); }, 600);
  }
  // 關掉視窗時：還沒存的先存好，再重畫卡片（不然會讀到舊的）
  async function flush() {
    const cs = Object.values(pend); cs.forEach(c => { clearTimeout(saveT[c.id]); delete pend[c.id]; });
    await Promise.all(cs.map(write));
  }

  // ---------- 畫面 ----------
  const css = document.createElement("style");
  css.textContent = `
  .ak-ov{overscroll-behavior:contain}
  .ak-ov .ak-body{overscroll-behavior:contain}
  .ak-ov{position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,0);display:flex;align-items:flex-end;justify-content:center;transition:background .2s}
  .ak-ov.in{background:rgba(0,0,0,.45)}
  .ak-grab{width:38px;height:5px;border-radius:3px;background:var(--line);margin:-6px auto 8px;flex:0 0 auto;opacity:.9}.ak-sh{width:100%;max-width:560px;max-height:86vh;display:flex;flex-direction:column;background:var(--card);color:var(--ink);border-radius:20px 20px 0 0;padding:16px 16px calc(14px + env(safe-area-inset-bottom));transform:translateY(100%);transition:transform .3s cubic-bezier(.2,.9,.25,1);font-family:"Noto Sans TC",-apple-system,sans-serif}
  .ak-ov.in .ak-sh{transform:none}
  .ak-hd{display:flex;align-items:flex-start;gap:10px}.ak-hd h3{margin:0;font-size:18px;flex:1}
  .ak-hd button{border:0;background:transparent;color:var(--accent);font:inherit;font-size:14px;font-weight:700;cursor:pointer;padding:2px 4px}
  .ak-sub{font-size:12.5px;color:var(--muted);margin:4px 0 10px;line-height:1.6}
  .ak-q{width:100%;box-sizing:border-box;font:inherit;font-size:15px;padding:9px 12px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);margin-bottom:6px}
  .ak-body{overflow:auto;flex:1;margin:0 -4px;padding:0 4px}
  .ak-g{font-size:12.5px;font-weight:700;color:var(--muted);margin:12px 2px 6px;display:flex;gap:6px;align-items:center}
  .ak-g i{font-style:normal;display:inline-flex;width:18px;height:18px;border-radius:50%;background:var(--accent);color:var(--accent-ink);font-size:11px;align-items:center;justify-content:center}
  .ak-chips{display:flex;flex-wrap:wrap;gap:7px}
  .ak-c{border:1.5px solid var(--line);background:transparent;color:var(--ink);border-radius:12px;padding:6px 11px;font:inherit;font-size:14.5px;cursor:pointer;text-align:left;display:flex;flex-direction:column;gap:1px;max-width:100%}
  .ak-c small{font-size:11px;color:var(--muted);font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px}
  .ak-c small.w{color:#c0392b}
  .ak-c.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink);font-weight:700}.ak-c.on small{color:inherit;opacity:.8}
  .ak-c.yes{border-color:#3f9a5a}.ak-c.no{opacity:.55}
  .ak-edit .ak-c{border-style:dashed}
  .ak-foot{display:flex;gap:8px;margin-top:12px}.ak-foot .ak-done{margin-top:0;flex:2}
  .ak-skip.ak-skipt{flex:0 0 auto;background:var(--bg);padding:7px 14px;border-radius:999px;font-size:14px;color:var(--muted)}
  .ak-skip{flex:1;border:0;border-radius:14px;padding:13px;font:inherit;font-size:16px;font-weight:700;background:var(--bg);color:var(--ink);cursor:pointer}
  .ak-done{margin-top:12px;width:100%;border:0;border-radius:14px;padding:13px;font:inherit;font-size:16px;font-weight:700;background:var(--accent);color:var(--accent-ink);cursor:pointer}
  .ak-row{display:flex;align-items:center;gap:8px;margin:10px 0 0;padding:9px 12px;border-radius:12px;background:var(--bg);font-size:13.5px;cursor:pointer;color:var(--ink)}
  .ak-row .t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ak-row b{font-weight:700}.ak-row .r{color:#c0392b;font-weight:700}.ak-row .go{margin-left:auto;color:var(--accent);font-weight:700;white-space:nowrap}
  .ak-tr{display:flex;align-items:center;gap:8px;padding:10px 2px;border-bottom:1px solid var(--line)}
  .ak-tr .nm{flex:1;min-width:0}.ak-tr .nm b{display:block;font-size:15px}.ak-tr .nm small{font-size:12px;color:var(--muted)}.ak-tr .nm small.w{color:#c0392b;font-weight:700}
  .ak-sw{position:relative;overflow:hidden;margin:0 -16px}
  .ak-sw .ak-tr{padding-left:18px;padding-right:18px}
  .ak-sw .ak-tr{position:relative;z-index:1;background:var(--card);touch-action:pan-y}
  .ak-del{position:absolute;top:0;right:0;bottom:0;width:88px;border:0;border-radius:0;background:#d64545;color:#fff;font:inherit;font-size:14.5px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;transition:background .15s}
  .ak-add{position:absolute;top:0;left:0;bottom:0;width:88px;border:0;border-radius:0;background:var(--accent);color:var(--accent-ink,#fff);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;transition:filter .15s}
  .ak-add.all{filter:brightness(.88)}
  .ak-add svg{width:24px;height:24px;fill:none;stroke:var(--accent-ink,#fff);stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
  .ak-del svg{width:22px;height:22px;fill:none;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
  .ak-del.all{background:#b83232}
  .ak-cf{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.38);display:flex;align-items:center;justify-content:center;padding:24px;opacity:0;transition:opacity .18s}
  .ak-cf.show{opacity:1}
  .ak-cfc{background:var(--card);color:var(--ink);border-radius:18px;width:100%;max-width:300px;padding:20px 18px 14px;box-shadow:0 12px 40px rgba(0,0,0,.25);transform:scale(.94);transition:transform .2s cubic-bezier(.2,.9,.3,1)}
  .ak-cf.show .ak-cfc{transform:none}
  .ak-cfc b{display:block;font-size:16px;line-height:1.4}
  .ak-cfc p{margin:6px 0 14px;font-size:13.5px;line-height:1.55;color:var(--muted)}
  .ak-cfb{display:flex;gap:8px}
  .ak-cfb button{flex:1;border:0;border-radius:12px;padding:11px 0;font:inherit;font-size:15px;font-weight:700;background:var(--bg);color:inherit;cursor:pointer}
  .ak-cfb button.red{background:#d64545;color:#fff}
  .ak-tr .nm{cursor:pointer}
  .ak-nt{display:block;font-style:normal;font-size:12.5px;color:var(--accent);margin-top:2px;line-height:1.4}
  .ak-nt.ph{color:var(--muted);opacity:.7}
  .ak-ned{padding:8px 2px 12px;border-bottom:1px solid var(--line)}
  .ak-ned .ak-q{margin-bottom:8px}
  .ak-qk{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
  .ak-qk button{border:1.2px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:4px 11px;font:inherit;font-size:13px;cursor:pointer}
  .ak-ok{width:100%;border:0;border-radius:10px;padding:9px;font:inherit;font-weight:700;background:var(--accent);color:var(--accent-ink,#fff);cursor:pointer}
  .ak-st{display:flex;border:1.5px solid var(--line);border-radius:10px;overflow:hidden;flex:0 0 auto}
  .ak-st button{border:0;background:transparent;color:var(--muted);font:inherit;font-size:13px;padding:6px 9px;cursor:pointer}
  .ak-st button.on{background:var(--accent);color:var(--accent-ink);font-weight:700}
  .ak-st button.on.no{background:#7a746b}
  .tdh-tabbar button{position:relative}.ak-dot{position:absolute;top:7px;left:calc(50% + 5px);width:10px;height:10px;border-radius:50%;background:#e5484d;box-shadow:0 0 0 2px var(--card);pointer-events:none}.ak-dot[hidden]{display:none}
  `;
  document.head.appendChild(css);

  function sheet(title, sub) {
    const ov = document.createElement("div"); ov.className = "ak-ov";
    ov.innerHTML = `<div class="ak-sh"><div class="ak-grab"></div><div class="ak-hd"><h3>${esc(title)}</h3><span class="ak-act"></span></div><div class="ak-sub">${sub || ""}</div><div class="ak-top"></div><div class="ak-body"></div><button class="ak-done" type="button">完成</button></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add("in"));
    // 視窗開著時，後面的頁面固定不動（不然左右滑時背景會跟著捲、觸發下拉更新）
    const y = window.scrollY, bs = document.body.style, keep = { position: bs.position, top: bs.top, left: bs.left, right: bs.right, width: bs.width };
    Object.assign(bs, { position: "fixed", top: -y + "px", left: "0", right: "0", width: "100%" });
    const unlock = () => { Object.assign(bs, keep); window.scrollTo(0, y); };
    const close = () => { ov.classList.remove("in"); unlock(); setTimeout(() => ov.remove(), 280); flush().then(decorate); };
    ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    ov.querySelector(".ak-done").onclick = close;
    // 2026-12-03：拉住上面往下滑就收起（跟按完成一樣）
    { const sh = ov.querySelector(".ak-sh"); let y0 = null, dy = 0, t0 = 0;
      const grab = (e) => e.target.closest(".ak-grab,.ak-hd,.ak-sub") && !e.target.closest("button,input,a");
      sh.addEventListener("touchstart", (e) => { if (!grab(e)) return; y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); sh.style.transition = "none"; }, { passive: true });
      sh.addEventListener("touchmove", (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); }, { passive: false });
      sh.addEventListener("touchend", () => { if (y0 === null) return; y0 = null; sh.style.transition = ""; const fast = dy > 40 && dy / Math.max(1, Date.now() - t0) > 0.6;
        if (dy > 110 || fast) { sh.style.transform = "translateY(100%)"; close(); } else sh.style.transform = ""; }); }
    return { ov, body: ov.querySelector(".ak-body"), top: ov.querySelector(".ak-top"), act: ov.querySelector(".ak-act"), close };
  }

  // 複製後：要問誰？（可以一次記到好幾檔）
  async function pick(caseIds) {
    try { await load(); } catch (e) { return; }
    const targets = caseIds.map(caseOf).filter(Boolean);
    if (!targets.length) return;
    const s = sheet("要問誰？", `點名字就記成「問過・今天」${targets.length > 1 ? `（${targets.length} 檔一起記）` : ""}，再點一次取消。這次不想記就按右上角「跳過」。`);
    let q = "", editRing = false;
    // 先不記錄：剛剛點的都還原，直接關掉
    const snap = targets.map(c => JSON.stringify(c._asks));
    // 2026-12-02：右上角原本的「分圈」拿掉（每個人的找人圈到資料庫改），改成「跳過」＝這次先不記錄
    { const sk = document.createElement("button"); sk.type = "button"; sk.className = "ak-skip ak-skipt"; sk.textContent = "跳過"; s.act.appendChild(sk);
      sk.onclick = () => { if (T.haptic) T.haptic(); targets.forEach((c, i) => { if (JSON.stringify(c._asks) !== snap[i]) { c._asks = JSON.parse(snap[i]); saveCase(c); } }); s.close(); }; }
    s.top.innerHTML = `<input class="ak-q" placeholder="搜尋名字" autocomplete="off">`;
    s.top.querySelector("input").oninput = (e) => { q = e.target.value.trim(); draw(); };

    const asked = (p) => targets.every(c => (c._asks[p.id] || {}).st);
    const draw = () => {
      s.body.classList.toggle("ak-edit", editRing);
      const ps = crew.filter(p => p["姓名"] && (q ? String(p["姓名"]).includes(q) : editRing || String(p["找人圈"] || "") !== OUT));
      const groups = RINGS.map(([k, t]) => [k, t, ps.filter(p => String(p["找人圈"] || "") === k)]).concat([["", "還沒分圈", ps.filter(p => !RINGS.some(r => r[0] === String(p["找人圈"] || "")) && String(p["找人圈"] || "") !== OUT)], ["", "沒在做劇場了", ps.filter(p => String(p["找人圈"] || "") === OUT)]]);
      // 2026-12-03：不分圈顯示，全部名字排在一起（照原本①②③④的順序），「沒在做劇場了」還是分開
      if (!editRing) { const out = groups.pop(); groups.splice(0, groups.length, ["", "", groups.flatMap(g => g[2])], out); }
      s.body.innerHTML = (editRing ? `<div class="ak-sub" style="margin-top:6px">點名字換圈：① → ② → ③ → ④ → 沒在做劇場了 → 不分圈。「沒在做劇場了」平常不會出現，搜尋名字才找得到。</div>` : "") + groups.filter(g => g[2].length).map(([k, t, list]) => `${t ? `<div class="ak-g">${k ? `<i>${k}</i>` : ""}${t}</div>` : ""}<div class="ak-chips">${list.map(p => {
        const hs = hintOf(p, targets[0]), note = String(p["備註"] || "").trim();
        const st = targets.length === 1 ? stOf(targets[0], p.id) : "";
        return `<button type="button" class="ak-c ${asked(p) ? "on" : ""} ${st}" data-id="${esc(p.id)}">${esc(p["姓名"])}${hs.map(h => `<small class="${/已排/.test(h) ? "w" : ""}">${esc(h)}</small>`).join("")}${note ? `<small>${esc(note)}</small>` : ""}</button>`;
      }).join("")}</div>`).join("") || `<div class="ak-sub">還沒有 Crew，先到資料庫新增。</div>`;
      s.body.querySelectorAll(".ak-c").forEach(b => b.onclick = () => {
        const p = crew.find(x => x.id === b.dataset.id); if (!p) return;
        if (editRing) {
          const cur = String(p["找人圈"] || ""), nx = cur === "" ? "1" : cur === "4" ? OUT : cur === OUT ? "" : String(+cur + 1);
          p["找人圈"] = nx; T.store().update("crew", p.id, { "找人圈": nx }).catch(() => {});
        } else {
          const was = asked(p);
          targets.forEach(c => { if (was) delete c._asks[p.id]; else if (!(c._asks[p.id] || {}).st) c._asks[p.id] = { at: today(), st: "ask" }; saveCase(c); });
        }
        draw();
      });
    };
    draw();
  }

  // 找人卡片：這一檔問了誰、誰還沒回
  function track(caseId) {
    const c = caseOf(caseId); if (!c) return;
    const s = sheet(`問人紀錄・${c["案名"] || ""}`, "對方回了，點「可以」或「不行」。排進 Call Time 表格的人會自動算「可以」。超過 2 天沒回的會標紅。點名字可以註記他怎麼回，往右滑可以直接排進 Call Time，記錯了往左滑刪除。");
    let order = null;   // 打開時排一次；標了可以／不行先留在原位，關掉再重排
    const draw = () => {
      const ids = [...new Set(Object.keys(c._asks).concat([...c._booked]))];
      const rows = ids.map(id => ({ id, p: crew.find(x => x.id === id), a: c._asks[id] || {}, st: stOf(c, id) })).filter(x => x.p);
      if (order) rows.sort((x, y) => (order.indexOf(x.id) + 1 || 1e9) - (order.indexOf(y.id) + 1 || 1e9));
      else rows.sort((x, y) => (x.st === "ask" ? 0 : x.st === "" ? 1 : x.st === "yes" ? 2 : 3) - (y.st === "ask" ? 0 : y.st === "" ? 1 : y.st === "yes" ? 2 : 3) || String(x.a.at || "").localeCompare(String(y.a.at || "")));
      if (!order) order = rows.map(x => x.id);
      s.body.innerHTML = rows.map(({ id, p, a, st }) => {
        const n = daysAgo(a.at), late = st === "ask" && n >= 2;
        return `<div class="ak-sw" data-id="${esc(id)}"><button type="button" class="ak-add" aria-label="排進 Call Time"><svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="3.6"/><path d="M3.5 19.5c.8-3.6 3.4-5.5 6.5-5.5 1.4 0 2.7.4 3.8 1.1M18 13v7M14.5 16.5h7"/></svg></button>${c._asks[id] ? `<button type="button" class="ak-del" aria-label="刪除"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5.5M14 11v5.5"/></svg></button>` : ""}<div class="ak-tr"><div class="nm" data-note="${esc(id)}"><b>${esc(p["姓名"])}</b><small class="${late ? "w" : ""}">${a.at ? (n === 0 ? "今天問" : `${n} 天前問`) + (late ? "・還沒回" : "") : "直接排進表格"}</small>${a.note ? `<i class="ak-nt">${esc(a.note)}</i>` : `<i class="ak-nt ph">＋ 註記他怎麼回</i>`}</div>
          <div class="ak-st" data-id="${esc(id)}"><button type="button" data-s="ask" class="${st === "ask" ? "on" : ""}">還沒回</button><button type="button" data-s="yes" class="${st === "yes" ? "on" : ""}">可以</button><button type="button" data-s="no" class="${st === "no" ? "on no" : ""}">不行</button></div></div></div>`;
      }).join("") || `<div class="ak-sub">還沒有記錄問過誰。</div>`;
      s.body.insertAdjacentHTML("beforeend", `<button type="button" class="ak-row" id="akMore" style="width:100%;border:0;justify-content:center"><span class="go" style="margin:0">＋ 記錄再問了誰</span></button>`);
      s.body.querySelectorAll(".ak-st button").forEach(b => b.onclick = () => {
        const id = b.parentElement.dataset.id, a = c._asks[id] || (c._asks[id] = { at: today() });
        a.st = b.dataset.s; saveCase(c); draw();
      });
      // 左滑：右邊出現刪除（滑到底直接刪）；右滑：左邊出現加入（滑到底直接打開「＋ Crew」選日期）
      const add = (sw) => { if (T.haptic) T.haptic(); const id = sw.dataset.id; s.close(); setTimeout(async () => { if (!(window.__findCrew && await window.__findCrew(idOfUrl(c.id) || c.id, id))) T.toast && T.toast("到找人頁再試一次"); }, 300); };
      // 刪除前先確認（滑過頭或按到垃圾桶都會先問一次）
      const del = (sw) => {
        const id = sw.dataset.id, nmEl = sw.querySelector(".nm b"), who = nmEl ? nmEl.textContent : ""; if (T.haptic) T.haptic();
        const back = () => { sw.classList.remove("open", "openL"); const r2 = sw.querySelector(".ak-tr"), b2 = sw.querySelector(".ak-del"); r2.style.transition = "transform .25s cubic-bezier(.2,.9,.3,1)"; r2.style.transform = ""; if (b2) { b2.classList.remove("all"); b2.style.width = W + "px"; } };
        const cf = document.createElement("div"); cf.className = "ak-cf";
        cf.innerHTML = `<div class="ak-cfc" role="dialog"><b>刪除「${esc(who)}」的問人紀錄？</b><p>刪掉之後這個案子就不會記得問過他${(c._asks[id] || {}).note ? "，註記也會一起刪掉" : ""}。</p><div class="ak-cfb"><button type="button" data-k="no">取消</button><button type="button" data-k="yes" class="red">刪除</button></div></div>`;
        document.body.appendChild(cf); requestAnimationFrame(() => cf.classList.add("show"));
        const close = (ok) => { if (T.haptic) T.haptic(); cf.classList.remove("show"); setTimeout(() => cf.remove(), 200); if (ok) gone(sw, id); else back(); };
        cf.onclick = (e) => { const b = e.target.closest("[data-k]"); if (b) close(b.dataset.k === "yes"); else if (e.target === cf) close(false); };
      };
      const gone = (sw, id) => {
        sw.style.transition = "height .22s ease, opacity .22s"; sw.style.height = sw.offsetHeight + "px"; sw.offsetHeight; sw.style.height = "0px"; sw.style.opacity = "0";
        setTimeout(() => { delete c._asks[id]; if (order) order = order.filter(x => x !== id); saveCase(c); draw(); }, 230);
      };
      const W = 88, GAP = 0;   // 露出來的寬度（色塊滿版；名字、選項框跟色塊的距離靠列本身的左右留白）
      s.body.querySelectorAll(".ak-sw").forEach(sw => {
        const row = sw.querySelector(".ak-tr"), btn = sw.querySelector(".ak-del"), ab = sw.querySelector(".ak-add");
        if (btn) btn.onclick = () => del(sw);
        ab.onclick = () => add(sw);
        let x0 = null, y0 = 0, base = 0, dx = 0, horiz = null;
        const set = (x, anim) => { row.style.transition = anim ? "transform .25s cubic-bezier(.2,.9,.3,1)" : "none"; row.style.transform = x ? `translateX(${x}px)` : ""; if (btn) btn.style.width = Math.max(W, -x) - GAP + "px"; ab.style.width = Math.max(W, x) - GAP + "px"; btn && (btn.style.visibility = x < 0 ? "visible" : "hidden"); ab.style.visibility = x > 0 ? "visible" : "hidden"; };
        set(0);
        row.addEventListener("touchstart", (e) => {
          s.body.querySelectorAll(".ak-sw.open,.ak-sw.openL").forEach(o => { if (o !== sw) { o.classList.remove("open", "openL"); const r2 = o.querySelector(".ak-tr"); r2.style.transition = "transform .25s"; r2.style.transform = ""; } });
          x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; base = sw.classList.contains("open") ? -W : sw.classList.contains("openL") ? W : 0; dx = 0; horiz = null;
        }, { passive: true });
        row.addEventListener("touchmove", (e) => {
          if (x0 === null) return;
          const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
          if (horiz === null && Math.abs(mx) + Math.abs(my) > 8) horiz = Math.abs(mx) > Math.abs(my);
          if (!horiz) return;
          e.preventDefault(); dx = btn ? base + mx : Math.max(0, base + mx); set(dx);
          btn && btn.classList.toggle("all", -dx > sw.offsetWidth * 0.6); ab.classList.toggle("all", dx > sw.offsetWidth * 0.6);
        }, { passive: false });
        row.addEventListener("touchend", () => {
          if (x0 === null || !horiz) { x0 = null; return; }
          x0 = null;
          if (btn && -dx > sw.offsetWidth * 0.6) { set(-sw.offsetWidth, true); setTimeout(() => del(sw), 180); return; }
          if (dx > sw.offsetWidth * 0.6) { set(sw.offsetWidth, true); setTimeout(() => add(sw), 180); return; }
          const open = -dx > W / 2, openL = dx > W / 2; sw.classList.toggle("open", open); sw.classList.toggle("openL", openL); set(open ? -W : openL ? W : 0, true); btn && btn.classList.remove("all"); ab.classList.remove("all");
        });
      });
      // 點名字：註記他回了什麼（只有幾天可以、還不確定…）
      s.body.querySelectorAll("[data-note]").forEach(nm => nm.onclick = (e) => {
        e.stopPropagation();
        const id = nm.dataset.note, sw = nm.closest(".ak-sw"); if (!sw || sw.nextElementSibling && sw.nextElementSibling.classList.contains("ak-ned")) { if (sw) sw.nextElementSibling.remove(); return; }
        s.body.querySelectorAll(".ak-ned").forEach(x => x.remove());
        const a = c._asks[id] || {};
        sw.insertAdjacentHTML("afterend", `<div class="ak-ned"><input class="ak-q" maxlength="80" placeholder="例如：只有 3/5、3/6 可以" value="${esc(a.note || "")}"><button type="button" class="ak-ok">好</button></div>`);
        const ed = sw.nextElementSibling, inp = ed.querySelector("input");
        const save = () => { const v = inp.value.trim(); const a2 = c._asks[id] || (c._asks[id] = { at: today(), st: stOf(c, id) || "ask" }); if (v) a2.note = v; else delete a2.note; saveCase(c); draw(); };
        ed.querySelector(".ak-ok").onclick = save;
        inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) save(); });
        setTimeout(() => inp.focus(), 50);
      });
      s.body.querySelector("#akMore").onclick = () => { s.close(); setTimeout(() => pick([idOfUrl(c.id) || c.id]), 300); };
    };
    draw();
  }

  function summary(c) {
    const ids = [...new Set(Object.keys(c._asks).concat([...c._booked]))].filter(id => crew.some(p => p.id === id));
    const sts = ids.map(id => ({ st: stOf(c, id), at: (c._asks[id] || {}).at }));
    const wait = sts.filter(x => x.st === "ask"), late = wait.filter(x => daysAgo(x.at) >= 2).length;
    return { n: ids.length, yes: sts.filter(x => x.st === "yes").length, no: sts.filter(x => x.st === "no").length, wait: wait.length, late };
  }
  // 每一種還缺幾人（從「還缺」標籤算；「裝拆缺N」＝裝台、拆台各缺 N）
  function lackKinds(c) {
    const n = {}; (c["Crew 狀態"] || []).forEach(t => { const x = String(t).match(/^(.+)缺(\d+)$/); if (!x) return; (x[1] === "裝拆" ? ["裝台", "拆台"] : [x[1]]).forEach(k => { n[k] = (n[k] || 0) + +x[2]; }); });
    const o = {}; ["全程", "裝台", "拆台", "裝車", "卸車"].forEach(k => { if (n[k]) o[k] = n[k]; });
    return o;
  }
  // 還缺幾個人（從「還缺」標籤算）：全程、裝台、拆台是不同的人加起來；裝車、卸車通常是同一批人去，取比較大的那個
  function lackOf(c) {
    const n = {}; (c["Crew 狀態"] || []).forEach(t => { const x = String(t).match(/^(.+)缺(\d+)$/); if (x) n[x[1]] = (n[x[1]] || 0) + +x[2]; });
    const main = (n["全程"] || 0) + (n["裝台"] || 0) + (n["拆台"] || 0) + (n["裝拆"] || 0);
    return Math.max(main, n["裝車"] || 0, n["卸車"] || 0);
  }
  let decoT = null, loadedOnce = false;
  function decorate() {
    if (!on()) return;
    clearTimeout(decoT);
    // 先用手上的資料馬上畫，再讀最新的補一次（不用等網路才出現）
    if (loadedOnce) paint();
    decoT = setTimeout(async () => {
      try { await load(); loadedOnce = true; } catch (e) { return; }
      paint();
    }, 60);
  }
  function paint() {
    badge();
    {
      const cards = [...document.querySelectorAll("#list .card")]; if (!cards.length) return;
      cards.forEach(card => {
        const c = caseOf(idOfUrl(card.dataset.url)); if (!c) return;
        let row = card.querySelector(".ak-row");
        if (!row) { row = document.createElement("div"); row.className = "ak-row"; const sum = card.querySelector(".cact"), btns = card.querySelector(".cardBtns"); if (sum) { row.classList.add("mini"); sum.appendChild(row); } else btns ? btns.before(row) : card.appendChild(row); row.addEventListener("click", (e) => { e.stopPropagation(); track(idOfUrl(card.dataset.url)); }); }
        const m = summary(c);
        // 2026-12-02：左邊改成「未回幾人・裝台再問幾人・拆台再問幾人…」（假設還沒回的人都可以，每一種各自扣掉未回的人數）
        const per = lackKinds(c), done = (c["Crew 狀態"] || []).includes("全部完成") || !Object.keys(per).length;
        let asks = Object.entries(per).map(([k, n]) => [k, Math.max(0, n - m.wait)]).filter(x => x[1] > 0);
        // 裝台、拆台再問的人數一樣 → 合併寫「裝拆再問」；不一樣才分開寫
        const st = asks.find(x => x[0] === "裝台"), tr = asks.find(x => x[0] === "拆台");
        if (st && tr && st[1] === tr[1]) asks = asks.filter(x => x !== tr).map(x => x === st ? ["裝拆", st[1]] : x);
        const moreTx = done ? `全部找齊` : asks.length ? asks.map(([k, n]) => `${k}再問 <b>${n}</b> 人`).join("、") : `不用再問人`;
        const lack = Object.values(per).reduce((a, b) => Math.max(a, b), 0);
        // 2026-12-02：冠佑覺得「再問幾人」太複雜 → 只顯示「已問幾人　未回幾人」
        const html = m.n ? `<span class="t">已問 <b>${m.n}</b> 人　未回 ${m.late ? `<span class="r">${m.wait} 人（${m.late} 超過 2 天）</span>` : `<b>${m.wait}</b> 人`}</span><span class="go">問人紀錄 ›</span>` : `<span style="color:var(--muted)">還沒記錄問過誰</span><span class="go">記錄 ›</span>`;
        if (row.innerHTML !== html) row.innerHTML = html;
      });
    }
  }

  // 找人頁：複製後跳出「要問誰？」；卡片重畫時補上進度列
  document.addEventListener("click", (e) => {
    if (!on() || !e.target.closest || !e.target.closest("#copy")) return;
    const ids = [...document.querySelectorAll("#list .card.sel")].map(c => idOfUrl(c.dataset.url)).filter(Boolean);
    if (ids.length) setTimeout(() => pick(ids), 450);
  }, true);
  document.addEventListener("DOMContentLoaded", () => {
    const list = document.getElementById("list");
    if (list) new MutationObserver(() => { if (!document.querySelector("#list .card .ak-row") || [...document.querySelectorAll("#list .card")].some(c => !c.querySelector(".ak-row"))) decorate(); }).observe(list, { childList: true });
    if (on()) decorate();   // 上次確認過有開放：馬上畫
  });
  document.addEventListener("tdh:exp", () => decorate());   // 剛確認有開放：馬上畫
  // 打開找人頁時：有人超過 2 天沒回，一天提醒一次
  document.addEventListener("tdh:view", async (e) => {
    if (e.detail !== "find" || !on()) return;
    try { if (localStorage.getItem("tdh.akNag") === today()) return; await load(); } catch (x) { return; }
    const late = cases.reduce((a, c) => a + summary(c).late, 0);
    if (late) { try { localStorage.setItem("tdh.akNag", today()); } catch (x) {} T.toast && T.toast(`有 ${late} 人超過 2 天還沒回，看卡片上的紅字`); }
  });
  // 2026-12-03：有人超過 2 天還沒回 → 下面「找人」icon 右上角出現紅點（只算還在找人、還沒結束的案子）
  function badge() {
    const btn = document.querySelector('.tdh-tabbar [data-t="find"]'); if (!btn) return;
    const now = today(), late = cases.filter(c => !(c["Crew 狀態"] || []).includes("全部完成") && !c["封存"] && (((c["進場日期"] || {}).end || (c["進場日期"] || {}).start || "9999") >= now)).reduce((a, c) => a + summary(c).late, 0);
    let dot = btn.querySelector(".ak-dot"); if (!dot) { const svg = btn.querySelector("svg"); if (!svg) return; dot = document.createElement("i"); dot.className = "ak-dot"; svg.insertAdjacentElement("afterend", dot); }
    dot.hidden = !late; btn.setAttribute("aria-label", late ? `找人（${late} 人超過 2 天還沒回）` : "找人");
  }
  (async () => { for (let i = 0; i < 40 && !document.querySelector(".tdh-tabbar"); i++) await new Promise(r => setTimeout(r, 500)); try { if (!loadedOnce) { await load(); loadedOnce = true; } } catch (e) { return; } badge(); })();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && loadedOnce) load().then(badge).catch(() => {}); });
  T.asks = { pick, track, decorate, badge };
})();
