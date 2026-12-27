# 結案 → 時段費：改成跟看板一樣「點一下就能改」
_h0 = h
_a = h.index(': `<details class="card prep" ${prepOpen ? "open" : ""}><summary><b>前置與我的時段費</b>')
_b = h.index('placeholder="例如 45000"></label></details>`;', _a) + len('placeholder="例如 45000"></label></details>`;')
h = h[:_a] + r""": `<div class="card prep pe"><div class="pe-h"><b>我的時段費 / 前置時段</b><span>${c.tdFlat ? "整筆 $" + money(c.tdFlat) : c.tdRate ? "$" + money(c.tdRate) + " / 段" : "未填"}</span></div><div class="mg-kvs">
        ${peRow("tdRate", "我的時段費", c.tdRate ? "$" + money(c.tdRate) + " / 段" : "")}
        ${peRow("prepText", "前置內容", c.prep ? esc(c.prep).replace(/\n/g, "<br>") : "")}
        ${peRow("prepSeg", "前置時段", c.prepSeg ? fmtSeg(c.prepSeg) + " 段" : "")}
        ${c.tdName ? peRow("tdName", "這一檔的" + window.ROLE() + window.__tdh.help("這一檔請人代班時，時段表和明細上「" + window.ROLE() + "」那一列會用他的名字。在案子看板的「代班」也能改。"), esc(c.tdName)) : ""}
        ${peRow("tdFlat", "整筆費用" + window.__tdh.help("已經跟製作談好整個案子的總價才填。填了以後，你自己的金額就用這個數字，不照段數 × 時段費計算。"), c.tdFlat ? "$" + money(c.tdFlat) : "")}
      </div></div>`;""" + h[_b:]
_a = h.index('      h += `<details class="card rates" ${ratesOpen ? "open" : ""}><summary><b>Crew 時段費</b>')
_b = h.index('「時段費紀錄」。</div></details>`;', _a) + len('「時段費紀錄」。</div></details>`;')
h = h[:_a] + r"""      h += `<div class="card rates pe"><div class="pe-h"><b>Crew 時段費</b><span>${names.filter(n => rec.rates[n]).length}/${names.length} 人已填</span></div><div class="mg-kvs">
        ${names.length ? peRow("rateAll", "全部套用", "", "一次填給還沒填的人") : ""}
        ${names.map(n => { const last = lastRate(crewByName[n]); return peRow("rate:" + n, esc(n), rec.rates[n] ? "$" + money(rec.rates[n]) : "", last ? "上次 " + last : ""); }).join("") || `<div class="note">還沒有 Crew</div>`}
      </div><div class="note">填好的時段費也會記在這個人的 Crew 資料裡，下次會提示「上次」多少。</div></div>`;""" + h[_b:]
_a = h.index('      if (document.querySelector(".rates")) \n      document.querySelector(".rates").ontoggle')
_b = h.index('    document.querySelectorAll(".rateIn").forEach(inp => inp.onchange = () => { setRate(c, rec, inp.dataset.name, num(inp.value)); saveRec(c); render(); });', _a) + len('    document.querySelectorAll(".rateIn").forEach(inp => inp.onchange = () => { setRate(c, rec, inp.dataset.name, num(inp.value)); saveRec(c); render(); });')
h = h[:_a] + r"""      if (document.querySelector(".pe")) bindPE(c, rec);
      if ($("tdRate")) $("tdRate").onchange = () => { c.tdRate = num($("tdRate").value); updateProps(c.id, { "TD時段費": c.tdRate }); render(); };""" + h[_b:]
_fn = r"""  // ---------- 結案 → 時段費：一列一列，點一下展開來改 ----------
  const peRow = (k, label, show, ph) => `<div class="kv ie" data-pe="${esc(k)}"><span>${label}</span><b>${show || `<i class="ph">${ph || "點一下填寫"}</i>`}</b><em class="pen"></em></div><div class="ie-ed" data-ped="${esc(k)}"><div></div></div>`;
  function bindPE(c, rec) {
    const val = (k) => k === "tdRate" ? c.tdRate : k === "prepSeg" ? c.prepSeg : k === "prepText" ? c.prep : k === "tdName" ? c.tdName : k === "tdFlat" ? c.tdFlat : k.startsWith("rate:") ? rec.rates[k.slice(5)] : "";
    const ph = (k) => k === "tdRate" ? "每一段多少，例如 1400" : k === "prepSeg" ? "例如 2" : k === "tdFlat" ? "例如 45000；沒有就空白" : k === "rateAll" ? "例如 900" : k.startsWith("rate:") ? (lastRate(crewByName[k.slice(5)]) ? "上次 " + lastRate(crewByName[k.slice(5)]) : "每一段多少") : "";
    const closeAll = () => document.querySelectorAll(".pe .ie-ed.open").forEach(x => { x.classList.remove("open"); x.previousElementSibling.classList.remove("on"); });
    document.querySelectorAll(".pe .kv.ie").forEach(row => row.onclick = (e) => {
      if (e.target.closest(".tdh-q")) return;
      const k = row.dataset.pe, box = [...document.querySelectorAll(".pe [data-ped]")].find(x => x.dataset.ped === k);
      if (box.classList.contains("open")) { closeAll(); return; }
      closeAll();
      const v = val(k) ?? "", isNum = k !== "prepText" && k !== "tdName";
      box.firstElementChild.innerHTML = `<div class="ie-in">${k === "prepText" ? `<textarea rows="3" placeholder="一行一項，例如：&#10;技協 1 段&#10;開會 1 段">${esc(v || "")}</textarea>` : `<input ${isNum ? 'inputmode="decimal"' : ""} value="${esc(v ?? "")}" placeholder="${esc(ph(k))}" autocomplete="off">`}</div>
        <div class="ie-btns"><button type="button" class="ghost" data-x>取消</button><button type="button" class="pri" data-ok>${k === "rateAll" ? "套用到還沒填的人" : "儲存"}</button></div>`;
      row.classList.add("on"); requestAnimationFrame(() => box.classList.add("open"));
      const f = box.querySelector("input,textarea"); setTimeout(() => f.focus(), 280);
      box.querySelector("[data-x]").onclick = closeAll;
      if (f.tagName === "INPUT") f.onkeydown = (ev) => { if (ev.key === "Enter" && !ev.isComposing) box.querySelector("[data-ok]").click(); };
      box.querySelector("[data-ok]").onclick = () => {
        const raw = f.value.trim(), n = num(raw);
        if (k === "tdRate") { c.tdRate = n; updateProps(c.id, { "TD時段費": n }); }
        else if (k === "prepSeg") { c.prepSeg = n; updateProps(c.id, { "前置段數": n }); }
        else if (k === "prepText") { c.prep = raw; updateProps(c.id, { "前置": raw || null }); }
        else if (k === "tdName") { c.tdName = raw; updateProps(c.id, { "TD姓名": raw || null }); }
        else if (k === "tdFlat") { c.tdFlat = n; updateProps(c.id, { "TD整筆費用": n }); }
        else if (k === "rateAll") { if (!n) return; let m = 0; crewOrder(c, rec, tableMap(c)).forEach(nm => { if (!rec.rates[nm]) { setRate(c, rec, nm, n); m++; } }); saveRec(c); toast(m ? `已套用到 ${m} 個人` : "每個人都已經填了"); }
        else if (k.startsWith("rate:")) { setRate(c, rec, k.slice(5), n); saveRec(c); }
        render();
      };
    });
  }
"""
assert h.count("  function crewOrder(c, rec, tmap) {") == 1
h = h.replace("  function crewOrder(c, rec, tmap) {", _fn + "  function crewOrder(c, rec, tmap) {", 1)
h = h.replace("</style>", "  .pe .pe-h{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px}.pe .pe-h span{color:var(--muted);font-size:14px}\n  .pe .mg-kvs .kv>span{flex:0 0 92px;display:flex;align-items:center;gap:4px}.pe .mg-kvs .kv>span .tdh-q{width:18px;height:18px;min-width:18px;font-size:11px;margin:0}\n</style>", 1)
assert h != _h0

# 截圖（抬頭統編、給製作的人員名單）搬到案子看板：看板呼叫 window.__punch.shot(案子id, "tax" | "crew")
_a = "    refresh() { Object.keys(tables).forEach(k => delete tables[k]); loadAll(); },"
assert h.count(_a) == 1
h = h.replace(_a, _a + r"""
    async shot(cid, kind) {
      for (let i = 0; i < 60 && !mcp; i++) await new Promise(r => setTimeout(r, 100));
      if (!loaded) { loadAll(); for (let i = 0; i < 100 && !loaded; i++) await new Promise(r => setTimeout(r, 150)); }
      let c = cases.find(x => x.id === cid);
      if (!c) { loaded = false; loadAll(); for (let i = 0; i < 100 && !loaded; i++) await new Promise(r => setTimeout(r, 150)); c = cases.find(x => x.id === cid); }
      if (!c) { toast("先填好進場日期，才能產生截圖"); return; }
      delete tables[c.id]; delete recs[c.id]; loadTable(c);
      for (let i = 0; i < 100 && tables[c.id] === "loading"; i++) await new Promise(r => setTimeout(r, 100));
      if (kind === "tax") showShot(taxShotHtml(c)); else showShot(crewShotHtml(c, recOf(c), tableMap(c)), true);
    },""", 1)
h = h.replace("</style>", "  #shotLayer{z-index:10050}\n</style>", 1)

# 找人頁：拿掉「裝車」頁籤
_a = '    <button class="tab" data-f="裝車">裝車</button>\n'
assert h.count(_a) == 1; h = h.replace(_a, "", 1)
# 抬頭統編截圖：不換行，字太長就自動縮小
_a = "  .tax-v{font-size:1.45em;font-weight:700;line-height:1.35;word-break:break-all}"
assert h.count(_a) == 1; h = h.replace(_a, "  .tax-v{font-size:1.45em;font-weight:700;line-height:1.35;white-space:nowrap}", 1)

# 我當 Crew 的案子：打卡照常，結案只有「我的時段明細」（跟個人打卡一樣）
_a = "    id: idOf(r.url), url: r.url, title: unesc(r[\"案名\"] || \"\"),"
assert h.count(_a) == 1; h = h.replace(_a, _a + " role: String(r[\"職位\"] || \"\"), lead: unesc(r[\"找我的人\"] || \"\"),", 1)
_a = "    const tabs = PHASE_TABS[phase];\n    if (!tabs.some(([k]) => k === ptab)) ptab = tabs[0][0];"
assert h.count(_a) == 1
h = h.replace(_a, "    const tabs = c && c.role === \"Crew\" ? (phase === \"close\" ? [[\"mine\", \"我的時段明細\"]] : [[\"punch\", \"每日打卡\"]]) : PHASE_TABS[phase];\n    if (!tabs.some(([k]) => k === ptab)) ptab = tabs[0][0];", 1)

# Crew 案子的打卡：不用幫別人記（藏起「特殊上下班時間・＋其他人」）
_a = "    if (!tabs.some(([k]) => k === ptab)) ptab = tabs[0][0];"
assert h.count(_a) == 1
h = h.replace(_a, _a + "\n    document.documentElement.classList.toggle(\"tdh-crewcase\", !!(c && c.role === \"Crew\"));", 1)
h = h.replace("</style>", "  .tdh-crewcase .day .crew,.tdh-crewcase .day .crewx{display:none!important}\n</style>", 1)
# 我在 Call Time 拿掉的日子 → 打卡自動標「當天沒上班」；加回來的日子取消
_a = "    async shot(cid, kind) {"
assert h.count(_a) == 1
h = h.replace(_a, r"""    async markOff(cid, off, prev) {
      for (let i = 0; i < 60 && !mcp; i++) await new Promise(r => setTimeout(r, 100));
      loaded = false; loadAll(); for (let i = 0; i < 100 && !loaded; i++) await new Promise(r => setTimeout(r, 150));
      const c = cases.find(x => x.id === cid); if (!c) return;
      delete recs[c.id]; const rec = recOf(c); let n = 0;
      rec.days.forEach(d => {
        const k = d.stage === "裝車" ? "裝車" : `${d.date.getMonth() + 1}/${d.date.getDate()}`;
        if (off.includes(k) && !d.off) { d.off = true; n++; }
        else if (!off.includes(k) && prev.includes(k) && d.off) { d.off = false; n++; }
      });
      if (n) { saveRec(c); try { render(); } catch (e) {} }
    },
""" + _a, 1)

# 人員名單截圖：我不在的那幾天，TD 那一格換成代班的人（不寫「代班」兩個字）
_a = " role: String(r[\"職位\"] || \"\"),"
assert h.count(_a) == 1
h = h.replace(_a, _a + " att: window.__tdh.attOf({ \"我的出席\": unesc(r[\"我的出席\"] || \"\") }),", 1)
_a = """        <td><span class="nm"><mark class="hl">${TD_NAME}</mark>${r.names.length ? "、" : ""}</span>${r.names.map((n, k) => `<span class="nm">${esc(n)}${k < r.names.length - 1 ? "、" : ""}</span>`).join("")}</td><td class="n"><b>${r.names.length + 1}</b>人</td></tr>`; }).join("")}</table>`;"""
assert h.count(_a) == 1
h = h.replace(_a, """        <td>${tdOf(r) ? `<span class="nm"><mark class="hl">${esc(tdOf(r))}</mark>${r.names.length ? "、" : ""}</span>` : ""}${r.names.filter(n => n !== tdOf(r)).map((n, k, a) => `<span class="nm">${esc(n)}${k < a.length - 1 ? "、" : ""}</span>`).join("")}</td><td class="n"><b>${r.names.filter(n => n !== tdOf(r)).length + (tdOf(r) ? 1 : 0)}</b>人</td></tr>`; }).join("")}</table>`;""", 1)
_a = "  function crewShotHtml(c, rec, tmap) {\n    const rows = crewRows(c, rec, tmap);"
assert h.count(_a) == 1
h = h.replace(_a, _a + """
    const att = c.att || { off: [], sub: "" };
    const keyOf = (r) => /裝車/.test(r.label || "") ? "裝車" : r.date ? `${r.date.getMonth() + 1}/${r.date.getDate()}` : window.__tdh.ctKey(r.label || r.when || "");
    const tdOf = (r) => att.off.includes(keyOf(r)) ? att.sub : TD_NAME;
    const tdAll = [...new Set(rows.map(tdOf).filter(Boolean))].map(esc).join("、") || TD_NAME;""", 1)
_a = """・<mark class="hl">${window.ROLE()} ${TD_NAME}</mark>・人數含${window.ROLE()}</div>"""
assert h.count(_a) == 1
h = h.replace(_a, """・<mark class="hl">${window.ROLE()} ${tdAll}</mark>・人數含${window.ROLE()}</div>""", 1)
# 截圖前把 TD 名字設成這個案子的
_a = "      if (kind === \"tax\") showShot(taxShotHtml(c));"
assert h.count(_a) == 1
h = h.replace(_a, "      TD_NAME = c.tdName || DEFAULT_TD;\n" + _a, 1)
# 抬頭統編沒填：提示到基本資料填
_a = """      <div class="tax-l">統編</div><div class="tax-v num">${esc(inf.tax || "（未填）")}</div></div>`;"""
assert h.count(_a) == 1
h = h.replace(_a, """      <div class="tax-l">統編</div><div class="tax-v num">${esc(inf.tax || "（未填）")}</div>${!inf.head || !inf.tax ? `<div class="tax-hint">到案子看板的「基本資料」填好抬頭、統編，這裡就會出現</div>` : ""}</div>`;""", 1)
h = h.replace("</style>", "  .tax-hint{margin-top:1.2em;font-size:.8em;color:#8a8378;line-height:1.5}\n</style>", 1)

# 人員名單截圖：格子表（日期／人員／人數），全程的人排前面，單位「位」
_a = '    let prevW = null;\n    const tb = (rs) => `<table class="shot-tb">${rs.map(r => { const w = wOf(r), brk = w && prevW !== null && w !== prevW; prevW = w;'
assert _a in h
h = h.replace(_a, '    let prevW = null;\n    const fq = new Map(); rows.forEach((r, i) => r.names.forEach((n, j) => { const o = fq.get(n) || { c: 0, f: i * 1000 + j }; o.c++; fq.set(n, o); }));\n    rows.forEach(r => { r.names = [...r.names].sort((a, b) => (fq.get(b).c - fq.get(a).c) || (fq.get(a).f - fq.get(b).f)); });   // 全程的人排前面\n    const tb = (rs) => `<table class="shot-tb grid"><tr class="hd"><th>日期</th><td>人員</td><td class="n">人數</td></tr>${rs.map(r => { const w = wOf(r), brk = w && prevW !== null && w !== prevW; prevW = w;', 1)
_a = '<td class="n"><b>${r.names.filter(n => n !== tdOf(r)).length + (tdOf(r) ? 1 : 0)}</b>人</td></tr>`; }).join("")}</table>`;\n    const vn = [...new Set((c.venueIds'
assert _a in h
h = h.replace(_a, '<td class="n"><b>${r.names.filter(n => n !== tdOf(r)).length + (tdOf(r) ? 1 : 0)}</b>位</td></tr>`; }).join("")}</table>`;\n    const vn = [...new Set((c.venueIds', 1)
_a = '</style>'
assert _a in h
h = h.replace(_a, '  .crewlist .shot-tb.grid{border:1.5px solid #d9d4ca;margin-top:.3em}\n  .crewlist .shot-tb.grid th,.crewlist .shot-tb.grid td{border:1px solid #e3ded5;padding:.5em .65em;vertical-align:middle}\n  .crewlist .shot-tb.grid th{background:#faf8f4}\n  .crewlist .shot-tb.grid tr.hd th,.crewlist .shot-tb.grid tr.hd td{background:#f3efe6;color:#2f5d50;font-size:.78em;font-weight:700;letter-spacing:.05em;padding:.45em .65em}\n  .crewlist .shot-tb.grid tr.hd td.n{color:#2f5d50}\n  .crewlist .shot-tb.grid td.n{color:#a29b90}.crewlist .shot-tb.grid td.n b{color:#1d1b18}\n</style>', 1)

# 截圖卡片下方留白多一點；時段表預覽點一下（或按鈕）→ 全螢幕、手機直拿自動轉橫放
_a = '.shot-in.land .crewlist{width:max-content;max-width:calc(100vw - 40px);padding:1.2em 2em 1.2em 1.6em}'
assert _a in h
h = h.replace(_a, '.shot-in.land .crewlist{width:max-content;max-width:calc(100vw - 40px);padding:1.2em 2em 2.2em 1.6em}', 1)
_a = '  function showWide(html) {\n    const o = $("shotLayer");\n    o.innerHTML = `<div class="wide-box"><div class="shot-wide">${html}</div></div><div class="shot-hint">手機橫放看得更清楚・點一下關閉</div>`;\n    o.classList.add("show", "wide");\n    const box = o.querySelector(".wide-box"), inner = o.querySelector(".shot-wide");\n    const fit = () => {\n      inner.style.transform = "none";\n      const w = inner.scrollWidth, h = inner.scrollHeight;\n      const k = Math.min(window.innerWidth / w, window.innerHeight / h, 2);\n      inner.style.transform = `scale(${k})`; box.style.width = w * k + "px"; box.style.height = h * k + "px";\n    };'
assert _a in h
h = h.replace(_a, '  function showWide(html) {\n    const o = $("shotLayer");\n    o.innerHTML = `<div class="wide-box"><div class="shot-wide">${html}</div></div><div class="shot-hint">已經自動橫放，直接截圖・點一下關閉</div>`;\n    o.classList.add("show", "wide");\n    const box = o.querySelector(".wide-box"), inner = o.querySelector(".shot-wide");\n    // 手機直拿時把表格轉 90 度，整個畫面橫著放大；手機本來就橫放就不轉\n    const fit = () => {\n      inner.style.transform = "none";\n      const w = inner.scrollWidth, h = inner.scrollHeight, W = window.innerWidth - 16, H = window.innerHeight - 16;\n      const rot = H > W && w > h;\n      const k = rot ? Math.min(W / h, H / w, 2.5) : Math.min(W / w, H / h, 2.5);\n      if (rot) { inner.style.transform = `translate(${h * k}px,0) rotate(90deg) scale(${k})`; box.style.width = h * k + "px"; box.style.height = w * k + "px"; }\n      else { inner.style.transform = `scale(${k})`; box.style.width = w * k + "px"; box.style.height = h * k + "px"; }\n    };', 1)
_a = '      $("tsMake").onclick = async () => makeGoogleSheet(c, await fresh()); $("tsXlsx").onclick = async () => makeXlsx(c, await fresh());'
assert _a in h
h = h.replace(_a, '      $("tsMake").onclick = async () => makeGoogleSheet(c, await fresh()); $("tsXlsx").onclick = async () => makeXlsx(c, await fresh());\n      const wide = () => showWide(wideShotHtml(merge ? buildTourSheet(c) : buildSheet(c, recOf(c), tableMap(c))));\n      if ($("tsShot")) $("tsShot").onclick = wide;\n      const pv = document.querySelector("#punchView .tsx"); if (pv) { pv.style.cursor = "zoom-in"; pv.onclick = (e) => { if (!e.target.closest("a,button,input")) wide(); }; }', 1)
_a = '<button class="ghost" id="tsXlsx" style="margin-top:8px;width:100%">下載 Excel 檔</button>'
assert _a in h
h = h.replace(_a, '<button class="ghost" id="tsXlsx" style="margin-top:8px;width:100%">下載 Excel 檔</button><button class="ghost" id="tsShot" style="margin-top:8px;width:100%">全螢幕截圖（也可以直接點上面的表格）</button>', 1)
_a = '<div class="note">點開後會變成全螢幕卡片，直接用手機截圖；點一下畫面就關閉。</div>'
assert _a in h
h = h.replace(_a, '<div class="note">點開後會變成全螢幕卡片，直接用手機截圖；點一下畫面就關閉。卡片會自動縮放成一整張塞進畫面，手機直拿時字會偏小，打橫拿畫面會比較大、比較好截。</div>', 1)

# 時段表全螢幕截圖：可以兩指縮放、拖曳、點兩下放大
_i = h.index('  function showWide(html) {'); _j = h.index('\n  }\n', _i) + 4
h = h[:_i] + '  function showWide(html) {\n    const o = $("shotLayer");\n    o.innerHTML = `<div class="wide-box"><div class="shot-wide">${html}</div></div><div class="shot-hint">已經自動橫放，直接截圖・兩指可以放大・點一下關閉</div>`;\n    o.classList.add("show", "wide");\n    const box = o.querySelector(".wide-box"), inner = o.querySelector(".shot-wide");\n    // 手機直拿時把表格轉 90 度，整個畫面橫著放大；手機本來就橫放就不轉\n    const fit = () => {\n      inner.style.transform = "none";\n      const w = inner.scrollWidth, h = inner.scrollHeight, W = window.innerWidth - 16, H = window.innerHeight - 16;\n      const rot = H > W && w > h;\n      const k = rot ? Math.min(W / h, H / w, 2.5) : Math.min(W / w, H / h, 2.5);\n      if (rot) { inner.style.transform = `translate(${h * k}px,0) rotate(90deg) scale(${k})`; box.style.width = h * k + "px"; box.style.height = w * k + "px"; }\n      else { inner.style.transform = `scale(${k})`; box.style.width = w * k + "px"; box.style.height = h * k + "px"; }\n    };\n    fit();\n    const hint = o.querySelector(".shot-hint"); setTimeout(() => hint.classList.add("gone"), 2400);\n    // 兩指縮放、放大後一指拖曳；點兩下放大／還原；沒放大時點一下關閉\n    let z = 1, tx = 0, ty = 0, st = null, moved = false, lastTap = 0, tapT = null;\n    const apply = (anim) => { box.style.transition = anim ? "transform .25s cubic-bezier(.2,.8,.2,1)" : "none"; box.style.transform = z === 1 && !tx && !ty ? "" : `translate(${tx}px,${ty}px) scale(${z})`; };\n    const clampPan = () => { const r = box.getBoundingClientRect(), bw = r.width / z, bh = r.height / z;\n      const mx = Math.max(0, (bw * z - window.innerWidth) / 2 + 20), my = Math.max(0, (bh * z - window.innerHeight) / 2 + 20);\n      tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty)); if (z <= 1.01) { z = 1; tx = 0; ty = 0; } };\n    const cx = () => window.innerWidth / 2, cy = () => window.innerHeight / 2;\n    const zoomAt = (nz, px, py) => { nz = Math.max(1, Math.min(6, nz)); tx = px - cx() - (px - cx() - tx) * nz / z; ty = py - cy() - (py - cy() - ty) * nz / z; z = nz; };\n    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);\n    const mid = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];\n    const ts = (e) => { moved = false; const t = e.touches;\n      if (t.length === 2) st = { d: dist(t), z, m: mid(t), tx, ty };\n      else if (t.length === 1) st = { x: t[0].clientX, y: t[0].clientY, tx, ty }; };\n    const tm = (e) => { const t = e.touches; if (!st) return; e.preventDefault();\n      if (t.length === 2 && st.d) { const m = mid(t); z = st.z; tx = st.tx; ty = st.ty; zoomAt(st.z * dist(t) / st.d, st.m[0], st.m[1]); tx += m[0] - st.m[0]; ty += m[1] - st.m[1]; moved = true; apply(); }\n      else if (t.length === 1 && st.x !== undefined && z > 1) { const dx = t[0].clientX - st.x, dy = t[0].clientY - st.y; if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; tx = st.tx + dx; ty = st.ty + dy; apply(); }\n      else if (t.length === 1 && st.x !== undefined && Math.abs(t[0].clientX - st.x) + Math.abs(t[0].clientY - st.y) > 10) moved = true; };\n    const te = (e) => { if (e.touches.length === 1) { ts(e); moved = true; return; } if (!e.touches.length) { clampPan(); apply(true); st = null; } };\n    o.addEventListener("touchstart", ts, { passive: true }); o.addEventListener("touchmove", tm, { passive: false }); o.addEventListener("touchend", te); o.addEventListener("touchcancel", te);\n    const close = () => { o.classList.remove("show", "wide"); window.removeEventListener("resize", onR);\n      o.removeEventListener("touchstart", ts); o.removeEventListener("touchmove", tm); o.removeEventListener("touchend", te); o.removeEventListener("touchcancel", te); box.style.transform = ""; };\n    const onR = () => setTimeout(() => { z = 1; tx = ty = 0; apply(); fit(); }, 120); window.addEventListener("resize", onR);\n    o.onclick = (e) => {\n      if (moved) { moved = false; return; }\n      const now = Date.now();\n      if (now - lastTap < 300) { clearTimeout(tapT); lastTap = 0; if (z > 1) { z = 1; tx = ty = 0; } else zoomAt(2.5, e.clientX, e.clientY); clampPan(); apply(true); return; }\n      lastTap = now; clearTimeout(tapT);\n      tapT = setTimeout(() => { if (z > 1) { z = 1; tx = ty = 0; apply(true); } else close(); }, 300);\n    };\n  }\n' + h[_j:]

# 支出明細：結案頁「支出」分頁（拍發票／收據）、建立時段表時帶入支出、記住建好的試算表
_a = 'const tabs = c && c.role === "Crew" ? (phase === "close" ? [["mine", "我的時段明細"]] : [["punch", "每日打卡"]]) : PHASE_TABS[phase];'
assert _a in h
h = h.replace(_a, 'const tabs = c && c.role === "Crew" ? (phase === "close" ? [["mine", "我的時段明細"]] : [["punch", "每日打卡"]]) : (phase === "close" && window.__tdh.expOn ? PHASE_TABS[phase].concat([["exp", "支出"]]) : PHASE_TABS[phase]);', 1)
_a = '    } else if (ptab === "shot") {\n      const inf = invoiceOf(c);'
assert _a in h
h = h.replace(_a, '    } else if (ptab === "exp") {\n      h += `<div id="expBox"></div>`;\n    } else if (ptab === "shot") {\n      const inf = invoiceOf(c);', 1)
_a = '    if (ptab === "shot") { $("shotCrew").onclick'
assert _a in h
h = h.replace(_a, '    if (ptab === "exp") { window.__tdh.expense.mount($("expBox"), c); return; }\n    if (ptab === "shot") { $("shotCrew").onclick', 1)
_a = '$("tsMake").onclick = async () => makeGoogleSheet(c, await fresh()); $("tsXlsx").onclick = async () => makeXlsx(c, await fresh());'
assert _a in h
h = h.replace(_a, 'const fx = async () => { const s = await fresh(); try { s.exps = window.__tdh.expense ? await window.__tdh.expense.listFor(c.id) : []; } catch (e) { s.exps = []; } return s; };\n      $("tsMake").onclick = async () => makeGoogleSheet(c, await fx()); $("tsXlsx").onclick = async () => makeXlsx(c, await fx());', 1)
_a = '      sheetLinks[c.id] = `https://docs.google.com/spreadsheets/d/${id}/edit`;\n      toast("試算表建立好了");'
assert _a in h
h = h.replace(_a, '      sheetLinks[c.id] = `https://docs.google.com/spreadsheets/d/${id}/edit`;\n      try { window.__tdh.store().update("cases", c.id, { "時段表試算表": sheetLinks[c.id] }).catch(() => {}); } catch (e) {}\n      toast("試算表建立好了");', 1)

# 結案頁不顯示「我目前累積」
_a = '(phase === "close" && window.__tdh.expOn ? PHASE_TABS[phase].concat([["exp", "支出"]]) : PHASE_TABS[phase]);'
assert _a in h
h = h.replace(_a, '(phase === "close" && window.__tdh.expOn ? PHASE_TABS[phase].concat([["exp", "支出"]]) : PHASE_TABS[phase]);\n    document.documentElement.classList.toggle("tdh-close-ph", phase === "close");   // 「我目前累積」只在每日打卡顯示', 1)

# 找人頁「缺幾」標籤：跟編輯頁一樣實心底色＋白字，顏色照種類
_a = '  .tag{font-size:12px;font-weight:500;padding:2px 8px;border-radius:6px}\n  .tag.w{background:var(--blue);color:var(--blue-ink)}\n  .tag.s{background:var(--yellow);color:var(--yellow-ink)}\n  .tag.l{background:var(--line);color:var(--ink)}'
assert _a in h
h = h.replace(_a, '  .tag{font-size:12px;font-weight:700;padding:2px 8px;border-radius:6px;color:#fff;background:#7a746b}\n  .tag.c-blue{background:#4a86c5}.tag.c-yellow{background:#c99412}.tag.c-green{background:#3f9a5a}\n  .tag.c-orange{background:#d9662b}.tag.c-gray{background:#7a746b}.tag.c-purple{background:#7a5aa8}', 1)
_a = '${i.tags.map(t => `<span class="tag ${i.kind === "全程" ? "w" : i.kind === "裝車" ? "l" : "s"}">${t}</span>`).join("")}'
assert _a in h
h = h.replace(_a, '${i.tags.map(t => `<span class="tag c-${(((window.__tdh.NEED_KINDS || []).find(n => t.startsWith(n[0] + "缺")) || [])[2]) || "gray"}">${t}</span>`).join("")}', 1)

# 支出分頁：大家都看得到；沒開放的帳號顯示「準備中」
_a = '(phase === "close" && window.__tdh.expOn ? PHASE_TABS[phase].concat([["exp", "支出"]]) : PHASE_TABS[phase]);'
assert _a in h
h = h.replace(_a, '(phase === "close" ? PHASE_TABS[phase].concat([["exp", "支出"]]) : PHASE_TABS[phase]);', 1)

# 結案頁最下面：‹ 回到案子
_a = '    }\n    root.innerHTML = h;\n'
assert _a in h
h = h.replace(_a, '    }\n    if (phase === "close") h += `<div class="mg-gow"><button class="mg-go" id="pBackCase" data-id="${esc(c.id)}" onclick="window.__tdh.showTab(\'cases\', { caseId: this.dataset.id })"><i style="transform:rotate(-135deg);margin:0 0 0 3px"></i>回到案子</button></div>`;\n    root.innerHTML = h;\n', 1)

# 打卡：下班多 1700、2000；改別人拿掉時段數調整、備註加說明；拿掉「＋其他人」
_a = 'const IN_OPTS = ["0900", "0930", "1000", "1100", "1200"], OUT_OPTS = ["2100", "2130", "2200"];'
assert _a in h
h = h.replace(_a, 'const IN_OPTS = ["0900", "0930", "1000", "1100", "1200"], OUT_OPTS = ["1700", "2000", "2100", "2130", "2200"];', 1)
_a = '      <div class="row2"><label>時段數調整<input id="eAdj" inputmode="decimal" value="${cur.adj ?? ""}" placeholder="手動填入"></label>\n      <label>備註<input id="eNote" value="${esc(cur.note)}"></label></div>'
assert _a in h
h = h.replace(_a, '      <input id="eAdj" type="hidden" value="${cur.adj ?? ""}">\n      <div class="e-note"><div class="e-nh">備註${window.__tdh.help ? window.__tdh.help("可以寫他跟其他人不一樣的原因，例如：下午才到、提早走、請假。會跟著時段表一起留下來，之後對帳比較清楚。") : ""}</div><input id="eNote" value="${esc(cur.note)}" placeholder="例如：下午才到"></div>', 1)
_a = '${chips || `<span class="note">還沒有人</span>`}\n        <button class="pchip add" data-i="${i}">＋其他人</button></div>'
assert _a in h
h = h.replace(_a, '${chips || `<span class="note">還沒有人，請到案子的 Call Time 表格加人</span>`}</div>', 1)
_a = '內文沒有找到 Call Time 表格，Crew 請用「＋其他人」加入。'
assert _a in h
h = h.replace(_a, '還沒有 Call Time 表格，請到案子頁的 Call Time 表格加人。', 1)
_a = '  .sheet{background:var(--card);'
assert _a in h
h = h.replace(_a, '  .e-note{margin:12px 0 4px}.e-note .e-nh{display:flex;align-items:center;gap:6px;font-size:14px;color:var(--muted);margin-bottom:6px}.e-note input{width:100%;box-sizing:border-box}\n  .sheet{background:var(--card);', 1)

# 找人頁缺人標籤字色跟編輯頁一樣（夜間模式反白）
_a = '.tag{font-size:12px;font-weight:700;padding:2px 8px;border-radius:6px;color:#fff;background:#7a746b}'
assert _a in h
h = h.replace(_a, '.tag{font-size:12px;font-weight:700;padding:2px 8px;border-radius:6px;color:var(--accent-ink,#fff);background:#7a746b}', 1)

# 下拉更新時，結案／打卡、找人不要跳「讀取中」
_a = '  function status(t, bad) {\n    const el = $("pStatus"); if (!el) return;'
assert _a in h
h = h.replace(_a, '  function status(t, bad) {\n    const el = $("pStatus"); if (!el) return;\n    if (!bad && /讀取中/.test(t) && document.documentElement.classList.contains("tdh-ptr-on")) return;   // 下拉更新時不要跳「讀取中」', 1)
_a = '$("fresh").textContent = "重新讀取中…";'
assert _a in h
h = h.replace(_a, 'if (!document.documentElement.classList.contains("tdh-ptr-on")) $("fresh").textContent = "重新讀取中…";', 1)

# Call Time：只來某幾段（早／早午…）——打卡自動帶時間、人員名單標註並算午餐晚餐
_a = '    punch: r["打卡"] || "",'
assert _a in h
h = h.replace(_a, '    punch: r["打卡"] || "",\n    slots: (() => { try { return JSON.parse(r["Crew 時段"] || "{}") || {}; } catch (e) { return {}; } })(),', 1)
_a = '      if (target) row.names.forEach(n => { if (n !== TD_NAME) out.get(target).add(n); });\n    }\n    return out;\n  }'
assert _a in h
h = h.replace(_a, '      if (target) row.names.forEach(n => { if (n !== TD_NAME) out.get(target).add(n); });\n      // 只來某幾段（早／早午…）：記在那一天上，打卡自動帶時間\n      if (target && c.slots) { const k = window.__tdh.ctKey(row.label), m = daySlot.get(target) || {}; row.names.forEach(n => { const s = (c.slots[n] || {})[k]; if (s) m[n] = s; }); daySlot.set(target, m); }\n    }\n    return out;\n  }\n  const daySlot = new WeakMap();\n  const SLOT_T = { "早": ["0900", "1200"], "午": ["1300", "1700"], "晚": ["1800", "2200"] };', 1)
_a = '    const tin = (p && p.tin) || d.tin, tout = (p && p.tout) || d.tout;\n    const lunch = p && p.lunch !== null ? p.lunch : d.lunch;\n    const dinner = p && p.dinner !== null ? p.dinner : d.dinner;'
assert _a in h
h = h.replace(_a, '    // 只來某幾段：沒另外改過的話，上下班照時段帶（早 0900–1200、午 1300–1700、晚 1800–2200；含早／含晚就跟當天一樣）\n    const sl = (daySlot.get(d) || {})[name] || "", hasE = sl.includes("早"), hasA = sl.includes("午"), hasN = sl.includes("晚");\n    const sIn = sl ? (hasE ? d.tin : SLOT_T[hasA ? "午" : "晚"][0]) : "", sOut = sl ? (hasN ? d.tout : SLOT_T[hasA ? "午" : "早"][1]) : "";\n    const tin = (p && p.tin) || sIn || d.tin, tout = (p && p.tout) || sOut || d.tout;\n    const lunch = p && p.lunch !== null ? p.lunch : (sl && !(hasE && hasA) ? 0 : d.lunch);\n    const dinner = p && p.dinner !== null ? p.dinner : (sl && !(hasA && hasN) ? 0 : d.dinner);', 1)
_a = '        return { when: d ? dw(d.date) : "", date: d ? d.date : null, label, names: row.names.filter(n => n !== TD_NAME) };'
assert _a in h
h = h.replace(_a, '        return { when: d ? dw(d.date) : "", date: d ? d.date : null, label, key: window.__tdh.ctKey(row.label), names: row.names.filter(n => n !== TD_NAME) };', 1)
_a = '    const tb = (rs) => `<table class="shot-tb grid"><tr class="hd"><th>日期</th><td>人員</td><td class="n">人數</td></tr>'
assert _a in h
h = h.replace(_a, '    // 只來某幾段的人：名字後面標（早午），另外算午餐、晚餐各幾位\n    const slotOf = (r, n) => r.key && c.slots ? (c.slots[n] || {})[r.key] || "" : "";\n    const anySlot = rows.some(r => r.names.some(n => slotOf(r, n)));\n    const mealN = (r, a, b) => (tdOf(r) ? 1 : 0) + r.names.filter(n => n !== tdOf(r)).filter(n => { const s = slotOf(r, n); return !s || (s.includes(a) && s.includes(b)); }).length;\n    const tb = (rs) => `<table class="shot-tb grid"><tr class="hd"><th>日期</th><td>人員</td><td class="n">人數</td>${anySlot ? `<td class="n">午餐</td><td class="n">晚餐</td>` : ""}</tr>', 1)
_a = '.map((n, k, a) => `<span class="nm">${esc(n)}${k < a.length - 1 ? "、" : ""}</span>`).join("")}</td>'
assert _a in h
h = h.replace(_a, '.map((n, k, a) => `<span class="nm">${esc(n)}${slotOf(r, n) ? `（${esc(slotOf(r, n))}）` : ""}${k < a.length - 1 ? "、" : ""}</span>`).join("")}</td>', 1)
_a = '(tdOf(r) ? 1 : 0)}</b>位</td></tr>`; }).join("")}</table>`;'
assert _a in h
h = h.replace(_a, '(tdOf(r) ? 1 : 0)}</b>位</td>${anySlot ? `<td class="n"><b>${mealN(r, "早", "午")}</b>位</td><td class="n"><b>${mealN(r, "午", "晚")}</b>位</td>` : ""}</tr>`; }).join("")}</table>`;', 1)
_a = '      if (!loaded) { loadAll(); for (let i = 0; i < 100 && !loaded; i++) await new Promise(r => setTimeout(r, 150)); }\n      let c = cases.find(x => x.id === cid);'
assert _a in h
h = h.replace(_a, '      loaded = false; loadAll(); for (let i = 0; i < 100 && !loaded; i++) await new Promise(r => setTimeout(r, 150));   // 每次都讀最新的（案子頁剛改過時段、名單）\n      let c = cases.find(x => x.id === cid);', 1)
_a = '      loaded = false; loadAll(); for (let i = 0; i < 100 && !loaded; i++) await new Promise(r => setTimeout(r, 150));   // 每次都讀最新的（案子頁剛改過時段、名單）'
assert _a in h
h = h.replace(_a, '      try { await mcp.invalidate("Notion"); } catch (e) {}   // 每次都讀最新的（案子頁剛改過時段、名單）\n      loaded = false; loadAll(); for (let i = 0; i < 100 && !loaded; i++) await new Promise(r => setTimeout(r, 150));', 1)

# 找人卡片分隔線改實線
_a = '  .info{margin-top:8px;padding-top:8px;border-top:1px dashed var(--line);'
assert _a in h
h = h.replace(_a, '  .info{margin-top:8px;padding-top:8px;border-top:1px solid var(--line);', 1)

# 打卡卡片：格線實線、特殊上下班時間改成 ? 說明
_a = '  .day .qrow + .more{margin-top:16px;padding-top:12px;border-top:1px dashed var(--line)}'
assert _a in h
h = h.replace(_a, '  .day .qrow + .more{margin-top:16px;padding-top:12px;border-top:1px solid var(--line)}', 1)
_a = '  .crew{margin-top:8px;padding-top:8px;border-top:1px dashed var(--line);'
assert _a in h
h = h.replace(_a, '  .crew{margin-top:8px;padding-top:8px;border-top:1px solid var(--line);', 1)
_a = '<div class="crew"><div class="clabel">特殊上下班時間（點名字設定例外）</div>'
assert _a in h
h = h.replace(_a, '<div class="crew"><div class="clabel">特殊上下班時間${window.__tdh.help ? window.__tdh.help("點名字，就能設定他跟你不一樣的地方：上下班時間、誤餐，或當天缺席。沒設定的人都跟你一樣。") : ""}</div>', 1)

# 打卡：當天沒上班改成核取方塊
_a = '${d.off ? `<div class="offnote"><span>當天沒上班</span><button class="offbtn on">取消</button></div>` :'
assert _a in h
h = h.replace(_a, '${d.off ? `<div class="offnote"><button class="offbtn ck on"><span class="box"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span>當天沒上班</button></div>` :', 1)
_a = '<details class="more"><summary>沒上班</summary><button class="offbtn">當天沒上班</button></details>'
assert _a in h
h = h.replace(_a, '<details class="more"><summary>沒上班</summary><button class="offbtn ck"><span class="box"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span>當天沒上班</button></details>', 1)
_a = '        <button class="offbtn">當天沒上班</button>'
assert _a in h
h = h.replace(_a, '        <button class="offbtn ck"><span class="box"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span>當天沒上班</button>', 1)
_a = '  .offbtn.on{border-style:solid;border-color:var(--muted);color:var(--ink);background:var(--bg)}'
assert _a in h
h = h.replace(_a, '  .offbtn.on{border-style:solid;border-color:var(--muted);color:var(--ink);background:var(--bg)}\n  .offbtn.ck,.offnote .offbtn.ck{display:flex;align-items:center;gap:11px;width:100%;margin:10px 0 2px;padding:9px 2px;border:0;border-radius:0;background:transparent;color:var(--ink);font-size:15px;text-align:left;-webkit-tap-highlight-color:transparent}\n  .offbtn.ck .box{flex:none;width:22px;height:22px;border-radius:7px;border:2px solid color-mix(in srgb,var(--muted) 55%,transparent);background:var(--card);display:flex;align-items:center;justify-content:center;transition:background .2s,border-color .2s,transform .2s}\n  .offbtn.ck .box svg{width:14px;height:14px;fill:none;stroke:var(--accent-ink,#fff);stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:16;stroke-dashoffset:16;transition:stroke-dashoffset .25s .06s}\n  .offbtn.ck.on .box{background:var(--accent);border-color:var(--accent);animation:ckPop .3s cubic-bezier(.3,1.6,.5,1)}\n  .offbtn.ck.on .box svg{stroke-dashoffset:0}\n  .offbtn.ck:active .box{transform:scale(.9)}\n  .offnote .offbtn.ck{margin:2px 0 6px;color:var(--muted)}\n  @keyframes ckPop{0%{transform:scale(.85)}60%{transform:scale(1.12)}100%{transform:scale(1)}}', 1)
_a = '  .day.off{background:var(--bg);border-style:dashed}'
assert _a in h
h = h.replace(_a, '  .day.off{background:var(--bg)}', 1)

# 找人頁＋Crew：沒在做劇場了的人搜尋才出現
_a = 'area: x["居住地區"] || "", booked: 0 }; });'
assert _a in h
h = h.replace(_a, 'area: x["居住地區"] || "", ring: String(x["找人圈"] || ""), booked: 0 }; });', 1)
_a = '      const rest = all.filter(p => !bk.has(p.id) && (!q || p.name.includes(q))).sort(crewSort);'
assert _a in h
h = h.replace(_a, '      const rest = all.filter(p => !bk.has(p.id) && (q ? p.name.includes(q) : p.ring !== "x")).sort(crewSort);   // 沒在做劇場了：搜尋才出現', 1)

# 問人進度往右滑 → ＋Crew 選日期
_a = '  async function openBook(i) {\n    const sheet = sheetFrame(i.title, true);'
assert _a in h
h = h.replace(_a, '  // 問人進度往右滑：直接打開這個人的「＋ Crew」選日期\n  window.__findCrew = async (cid, pid) => {\n    const norm = (x) => String(x || "").replace(/-/g, "").toLowerCase();\n    const i = items.find(x => norm(x.cid) === norm(cid) || norm(idOf(x.url)) === norm(cid)); if (!i) return false;\n    await openBook(i);\n    const p = Object.values(crewDir).find(x => norm(x.id) === norm(pid)); if (!p) return true;\n    openConfirm(i, p, () => openBook(i)); return true;\n  };\n  async function openBook(i) {\n    const sheet = sheetFrame(i.title, true);', 1)

# 找人訊息：裝拆也寫保留裝車
_a = '        lines.push(`@${venue}`);\n        out.push({ key: r.url + "#s", kind: "裝拆",'
assert _a in h
h = h.replace(_a, '        lines.push(`@${venue}`);\n        { const load = pd(r["date:裝車時間:start"]); if (load && load < start) lines.push(`保留${md(load)}(${wk(load)})裝車`); }   // 有勾提早裝車：裝拆也要保留\n        out.push({ key: r.url + "#s", kind: "裝拆",', 1)

# 找人頁：排序（日期／名稱）
_a = '    <button class="tab" data-f="裝拆">裝拆</button>\n  </div>\n'
assert _a in h
h = h.replace(_a, '    <button class="tab" data-f="裝拆">裝拆</button>\n  </div>\n  <div class="fsort"><span>排序</span><button type="button" data-sort="date">日期</button><button type="button" data-sort="name">名稱</button></div>\n', 1)
_a = '  .tabs{display:flex;gap:6px;margin-bottom:12px}'
assert _a in h
h = h.replace(_a, '  .tabs{display:flex;gap:6px;margin-bottom:12px}\n  .fsort{display:flex;align-items:center;justify-content:flex-end;gap:2px;margin:-4px 2px 10px;font-size:12.5px;color:var(--muted)}\n  .fsort span{margin-right:4px}\n  .fsort button{border:0;background:transparent;color:var(--muted);font:inherit;padding:3px 9px;border-radius:8px;cursor:pointer}\n  .fsort button.on{background:var(--line);color:var(--ink);font-weight:700}', 1)
_a = '    out.sort((a, b) => a.start - b.start || ord[a.kind] - ord[b.kind]);'
assert _a in h
h = h.replace(_a, '    // 排序：日期（預設）或名稱（同名的試演＋正式演出會排在一起）\n    const byName = (() => { try { return localStorage.getItem("tdh.findSort") === "name"; } catch (e) { return false; } })();\n    out.sort((a, b) => (byName ? String(a.title || "").localeCompare(String(b.title || ""), "zh-Hant") : 0) || a.start - b.start || ord[a.kind] - ord[b.kind]);', 1)
_a = '  $("clear").addEventListener("click", () => { selected.clear(); render(); });'
assert _a in h
h = h.replace(_a, '  { // 排序切換\n    const cur = () => { try { return localStorage.getItem("tdh.findSort") || "date"; } catch (e) { return "date"; } };\n    const mark = () => document.querySelectorAll(".fsort [data-sort]").forEach(x => x.classList.toggle("on", x.dataset.sort === cur()));\n    document.querySelectorAll(".fsort [data-sort]").forEach(b => b.addEventListener("click", () => { try { localStorage.setItem("tdh.findSort", b.dataset.sort); } catch (e) {} mark(); render(); }));\n    mark();\n  }\n  $("clear").addEventListener("click", () => { selected.clear(); render(); });', 1)
_a = '    out.sort((a, b) => (byName ? String(a.title || "").localeCompare(String(b.title || ""), "zh-Hant") : 0) || a.start - b.start || ord[a.kind] - ord[b.kind]);'
assert _a in h
h = h.replace(_a, '    const base = (t) => String(t || "").split(/[_＿]/)[0].trim();   // 「太陽依舊升起_Tryout」「太陽依舊升起_正式演出」算同一組，組內照日期\n    out.sort((a, b) => (byName ? base(a.title).localeCompare(base(b.title), "zh-Hant") : 0) || a.start - b.start || ord[a.kind] - ord[b.kind]);', 1)
_a = '    out.sort((a, b) => (byName ? base(a.title).localeCompare(base(b.title), "zh-Hant") : 0) || a.start - b.start || ord[a.kind] - ord[b.kind]);'
assert _a in h
h = h.replace(_a, '    // 名稱模式：同一組排在一起，整組照「最早的那一檔」時間先後；組內照日期\n    const g0 = {}; out.forEach(x => { const k = base(x.title); if (!(k in g0) || x.start < g0[k]) g0[k] = x.start; });\n    out.sort((a, b) => (byName ? (g0[base(a.title)] - g0[base(b.title)]) || base(a.title).localeCompare(base(b.title), "zh-Hant") : 0) || a.start - b.start || ord[a.kind] - ord[b.kind]);', 1)
_a = '  .fsort{display:flex;align-items:center;justify-content:flex-end;gap:2px;margin:-4px 2px 10px;font-size:12.5px;color:var(--muted)}\n  .fsort span{margin-right:4px}\n  .fsort button{border:0;background:transparent;color:var(--muted);font:inherit;padding:3px 9px;border-radius:8px;cursor:pointer}\n  .fsort button.on{background:var(--line);color:var(--ink);font-weight:700}'
assert _a in h
h = h.replace(_a, '  /* 排序：跟設定裡「外觀」一樣的切換按鈕 */\n  .fsort{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin:-2px 0 12px;font-size:13px;color:var(--muted)}\n  .fsort .seg{display:flex;background:var(--line);border-radius:10px;padding:3px;gap:2px}\n  .fsort button{border:0;border-radius:8px;background:transparent;color:var(--muted);font:inherit;font-size:13px;font-weight:500;padding:5px 14px;cursor:pointer;transition:background .15s,color .15s}\n  .fsort button.on{background:var(--card);color:var(--ink);font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.12)}', 1)
_a = '<div class="fsort"><span>排序</span><button type="button" data-sort="date">日期</button><button type="button" data-sort="name">名稱</button></div>'
assert _a in h
h = h.replace(_a, '<div class="fsort"><span>排序</span><div class="seg"><button type="button" data-sort="date">日期</button><button type="button" data-sort="name">名稱</button></div></div>', 1)
_a = '  .fsort{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin:-2px 0 12px;font-size:13px;color:var(--muted)}\n  .fsort .seg{display:flex;background:var(--line);border-radius:10px;padding:3px;gap:2px}\n  .fsort button{border:0;border-radius:8px;background:transparent;color:var(--muted);font:inherit;font-size:13px;font-weight:500;padding:5px 14px;cursor:pointer;transition:background .15s,color .15s}\n  .fsort button.on{background:var(--card);color:var(--ink);font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.12)}'
assert _a in h
h = h.replace(_a, '  .fsort{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin:-2px 0 12px;font-size:12.5px;color:var(--muted)}\n  .fsort > span{margin-left:auto}\n  /* 寬度跟上面的「裝拆」一樣；白色滑塊會滑到選到的那一邊 */\n  .fsort .seg{position:relative;display:flex;flex:0 0 calc((100% - 12px) / 3);background:var(--line);border-radius:10px;padding:3px;box-sizing:border-box}\n  .fsort .seg::before{content:"";position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:8px;background:var(--card);box-shadow:0 1px 3px rgba(0,0,0,.12);transition:transform .28s cubic-bezier(.3,1.25,.5,1)}\n  .fsort .seg.n::before{transform:translateX(100%)}\n  .fsort button{position:relative;z-index:1;flex:1;border:0;border-radius:8px;background:transparent;color:var(--muted);font:inherit;font-size:12.5px;font-weight:500;padding:4px 0;cursor:pointer;transition:color .2s}\n  .fsort button.on{color:var(--ink);font-weight:700}', 1)
_a = '    const mark = () => document.querySelectorAll(".fsort [data-sort]").forEach(x => x.classList.toggle("on", x.dataset.sort === cur()));'
assert _a in h
h = h.replace(_a, '    const mark = () => { document.querySelectorAll(".fsort [data-sort]").forEach(x => x.classList.toggle("on", x.dataset.sort === cur())); document.querySelectorAll(".fsort .seg").forEach(s => s.classList.toggle("n", cur() === "name")); };', 1)
_a = '  .fsort > span{margin-left:auto}'
assert _a in h
h = h.replace(_a, '  .fsort > span{flex:none!important;width:auto!important;margin:0 0 0 auto!important}', 1)
_a = '  .fsort .seg{position:relative;'
assert _a in h
h = h.replace(_a, '  .fsort .fsg{position:relative;', 1)
_a = '  .fsort .seg::before{'
assert _a in h
h = h.replace(_a, '  .fsort .fsg::before{', 1)
_a = '  .fsort .seg.n::before{'
assert _a in h
h = h.replace(_a, '  .fsort .fsg.n::before{', 1)
_a = '<div class="seg"><button type="button" data-sort="date">'
assert _a in h
h = h.replace(_a, '<div class="fsg"><button type="button" data-sort="date">', 1)
_a = 'document.querySelectorAll(".fsort .seg").forEach(s => s.classList.toggle("n", cur() === "name"));'
assert _a in h
h = h.replace(_a, 'document.querySelectorAll(".fsort .fsg").forEach(s => s.classList.toggle("n", cur() === "name"));', 1)
_a = '    document.querySelectorAll(".fsort [data-sort]").forEach(b => b.addEventListener("click", () => { try { localStorage.setItem("tdh.findSort", b.dataset.sort); } catch (e) {} mark(); render(); }));'
assert _a in h
h = h.replace(_a, '    // 點切換按鈕任何地方都換成另一個（日期 ⇄ 名稱）\n    document.querySelectorAll(".fsort .fsg").forEach(g => g.addEventListener("click", () => { try { localStorage.setItem("tdh.findSort", cur() === "name" ? "date" : "name"); } catch (e) {} mark(); render(); }));', 1)
_a = '    <button class="primary" id="copy" disabled>複製</button>'
assert _a in h
h = h.replace(_a, '    <button class="primary" id="copy" disabled>複製文字訊息</button>', 1)

# 人員名單截圖：放不下就自動橫放
_a = '    fit();\n    const onR = () => setTimeout(fit, 120); window.addEventListener("resize", onR);\n    const hint = o.querySelector(".shot-hint"); setTimeout(() => hint.classList.add("gone"), 1600);\n    o.onclick = () => { o.classList.remove("show"); window.removeEventListener("resize", onR); };\n  }'
assert _a in h
h = h.replace(_a, '    fit();\n    // 人太多、直的放不下（字會縮到太小或還是超出）：自動改成橫放，一樣可以縮放\n    if (land && !document.documentElement.classList.contains("tt-sheet")) {\n      const fs = parseFloat(card.style.fontSize) || 17, cr = card.getBoundingClientRect();\n      const tooSmall = fs < (window.innerWidth < window.innerHeight ? 11 : 9);\n      const overflow = card.scrollWidth > card.clientWidth + 1 || [...card.querySelectorAll(".shot-tb, .shot-tb td.n")].some(el => el.getBoundingClientRect().right > cr.right + 1);\n      if (tooSmall || overflow) { o.classList.remove("show"); showWide(`<div class="shot-in land as-wide">${html}</div>`); return; }\n    }\n    const onR = () => setTimeout(fit, 120); window.addEventListener("resize", onR);\n    const hint = o.querySelector(".shot-hint"); setTimeout(() => hint.classList.add("gone"), 1600);\n    o.onclick = () => { o.classList.remove("show"); window.removeEventListener("resize", onR); };\n  }', 1)
_a = '  .shot-wide .tsx{margin:0;border:0;border-radius:0}'
assert _a in h
h = h.replace(_a, '  .shot-wide .tsx{margin:0;border:0;border-radius:0}\n  .shot-wide .shot-in.as-wide{margin:0;padding:0;max-width:none;width:max-content;display:block}\n  .shot-wide .shot-in.as-wide .crewlist{width:max-content!important;max-width:none!important;font-size:17px!important;margin:0;border-radius:0;box-shadow:none}\n  .shot-wide .shot-in.as-wide .crewlist .shot-tb td{white-space:nowrap}', 1)

_a = '    fit();\n    // 人太多、直的放不下'
assert _a in h
h = h.replace(_a, '    fit();\n    // 抬頭統編：固定直的，名字太長就逐行縮小到放得下；縮到 1em 還放不下才換行（字型載入後再算一次）\n    const fitTax = () => { card.querySelectorAll(".tax-v").forEach(el => {\n      const big = el.classList.contains("num") ? 2 : 1.45; let k = big;\n      el.style.whiteSpace = "nowrap"; el.style.fontSize = k + "em";\n      while (el.scrollWidth > el.clientWidth + 1 && k > 1) { k -= 0.05; el.style.fontSize = k + "em"; }\n      if (el.scrollWidth > el.clientWidth + 1) { el.style.whiteSpace = "normal"; el.style.fontSize = "1.15em"; el.style.wordBreak = "break-all"; } }); };\n    if (card.classList.contains("tax")) { fitTax(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTax); }\n    // 人太多、直的放不下', 1)
_a = '  .tax-v{font-size:1.45em;font-weight:700;line-height:1.35;white-space:nowrap}'
assert _a in h
h = h.replace(_a, '  .tax-v{font-size:1.45em;font-weight:700;line-height:1.35;white-space:nowrap;overflow:hidden;min-width:0}', 1)
_a = '    const onR = () => setTimeout(fit, 120); window.addEventListener("resize", onR);'
assert _a in h
h = h.replace(_a, '    const onR = () => setTimeout(() => { fit(); if (card.classList.contains("tax")) fitTax(); }, 120); window.addEventListener("resize", onR);', 1)
_a = '    items = build();\n'
assert _a in h
h = h.replace(_a, '    items = build();\n    // 加註：自己補在訊息下面的文字（空一行接在主要訊息後面，主要訊息不動）\n    { const nt = noteMap(); items.forEach(i => { const n = (nt[i.key] || "").trim(); i.base = i.text; i.note = n; if (n) i.text = i.text + "\\n\\n" + n; }); }\n', 1)
_a = '    el.innerHTML = `<div class="bk-h"><span>+ Crew</span></div>`;\n  }'
assert _a in h
h = h.replace(_a, '    el.innerHTML = `<div class="bk-h"><span>${i.note ? "加註文字內容・已加註" : "加註文字內容"}</span></div>`;\n  }\n  const NOTE_K = "tdh.findNote";\n  function noteMap() { try { return JSON.parse(localStorage.getItem(NOTE_K) || "{}") || {}; } catch (e) { return {}; } }\n  function openNote(i) {\n    const sheet = sheetFrame(i.title, false), body = sheet.querySelector(".sh-body");\n    const help = window.__tdh && window.__tdh.help ? window.__tdh.help("上面灰色的是自動產生的找人訊息，會跟著案子的日期、地點、缺人自動更新，所以這裡不能改。想補充的話（例如：代班TD是誰、要拆裝觀眾席）寫在下面，複製時會空一行接在主要訊息後面。只存在這支手機上，清空就會拿掉。") : "";\n    body.innerHTML = `<div class="nt-l">主要訊息（自動產生）${help}</div><pre class="nt-base"></pre>\n      <div class="nt-l">加註</div><textarea id="ntIn" rows="4" placeholder="例如：代班TD是OO、拆裝觀眾席…"></textarea>\n      <div class="nt-b"><button type="button" id="ntClr">清空</button><button type="button" id="ntOk" class="pri">好</button></div>`;\n    body.querySelector(".nt-base").textContent = i.base || i.text;\n    const ta = body.querySelector("#ntIn"); ta.value = i.note || "";\n    const save = (v) => { const m = noteMap(); v = String(v || "").trim(); if (v) m[i.key] = v; else delete m[i.key]; try { localStorage.setItem(NOTE_K, JSON.stringify(m)); } catch (e) {} sheet.classList.remove("show"); render(); };\n    body.querySelector("#ntOk").onclick = () => save(ta.value);\n    body.querySelector("#ntClr").onclick = () => { ta.value = ""; ta.focus(); };\n  }', 1)
_a = '          if (e.target.closest(".bookBar")) { e.stopPropagation(); openBook(i); return; }'
assert _a in h
h = h.replace(_a, '          if (e.target.closest(".bookBar")) { e.stopPropagation(); openNote(i); return; }', 1)
_a = '  .bk-h{display:flex;'
assert _a in h
h = h.replace(_a, '  .nt-l{font-size:13px;font-weight:700;color:var(--muted);display:flex;align-items:center;gap:6px}\n  .nt-base{margin:0;padding:10px 12px;border-radius:12px;background:var(--bg);color:var(--muted);font:inherit;font-size:14px;line-height:1.6;white-space:pre-wrap;max-height:34vh;overflow:auto}\n  #ntIn{width:100%;box-sizing:border-box;font:inherit;font-size:15px;line-height:1.55;padding:10px 12px;border-radius:12px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);resize:vertical}\n  .nt-b{display:flex;gap:8px} .nt-b button{flex:1;border:0;border-radius:12px;padding:11px 0;font:inherit;font-size:15px;font-weight:700;background:var(--bg);color:var(--ink);cursor:pointer} .nt-b button.pri{background:var(--accent);color:var(--accent-ink)}\n  .bk-h{display:flex;', 1)
_a = '        try { await removeConfirm(i, person, rows, text); if (MEMO)'
assert _a in h
h = h.replace(_a, '        try { await removeConfirm(i, person, rows, text); await ns(); if (MEMO)', 1)
_a = '          const warn = await writeConfirm(i, person, rows, [...picks].sort((a, b) => a - b), text);\n'
assert _a in h
h = h.replace(_a, '          const warn = await writeConfirm(i, person, rows, [...picks].sort((a, b) => a - b), text);\n          await ns();\n', 1)
_a = '    const MEMO = window.__tdh.cfg.mode === "google" && window.__tdh.gstore;\n'
assert _a in h
h = h.replace(_a, '    const MEMO = window.__tdh.cfg.mode === "google" && window.__tdh.gstore;\n    const ns = async () => { if (window.__tdh.needSync) { await window.__tdh.needSync(i.cid); try { await mcpRef.invalidate(SERVER, TOOL); } catch (e) {} } };   // 排人之後：照需要人數重算還缺幾人\n', 1)
_a = '    slots: (() => { try { return JSON.parse(r["Crew 時段"] || "{}") || {}; } catch (e) { return {}; } })(),\n'
assert _a in h
h = h.replace(_a, '    slots: (() => { try { return JSON.parse(r["Crew 時段"] || "{}") || {}; } catch (e) { return {}; } })(),\n    need: (() => { try { const o = JSON.parse(unesc(r["需要人數"] || "")); return o && typeof o === "object" ? o : null; } catch (e) { return null; } })(), plan: unesc(r["人力分配"] || ""), done: /全部完成/.test(JSON.stringify(r["Crew 狀態"] || "")),\n', 1)
_a = '    if (Array.isArray(t)) {\n      return t.map(row => {'
assert _a in h
h = h.replace(_a, '    if (Array.isArray(t)) {\n      const nf = c.need && !c.done ? window.__tdh.needCalc(c.need, t.map(x => ({ a: x.label, b: x.names.join("、") })), c.slots, c.plan, [TD_NAME, (c.att || {}).sub]).rows : [];\n      return t.map((row, ri) => {', 1)
_a = '        return { when: d ? dw(d.date) : "", date: d ? d.date : null, label, key: window.__tdh.ctKey(row.label), names: row.names.filter(n => n !== TD_NAME) };'
assert _a in h
h = h.replace(_a, '        return { when: d ? dw(d.date) : "", date: d ? d.date : null, label, key: window.__tdh.ctKey(row.label), names: row.names.filter(n => n !== TD_NAME), gap: nf[ri] || null };', 1)
_a = '${k < a.length - 1 ? "、" : ""}</span>`).join("")}</td><td class="n"><b>${r.names.filter(n => n !== tdOf(r)).length + (tdOf(r) ? 1 : 0)}</b>位</td>'
assert _a in h
h = h.replace(_a, '${k < a.length - 1 ? "、" : ""}</span>`).join("")}${r.gap && r.gap.short ? `<span class="nm gapo">${r.names.length || tdOf(r) ? "、" : ""}${Array(r.gap.short).fill("O").join("、")}</span>` : ""}</td><td class="n">${r.gap ? `<b class="${r.gap.short ? "gapn" : ""}">${r.gap.cur + (tdOf(r) ? 1 : 0)}</b>/${r.gap.tot + (tdOf(r) ? 1 : 0)}` : `<b>${r.names.filter(n => n !== tdOf(r)).length + (tdOf(r) ? 1 : 0)}</b>位`}</td>', 1)
_a = '  .shot-card.tax{padding:1.8em 1.4em}'
assert _a in h
h = h.replace(_a, '  .shot-tb .gapo{color:#d64545;font-weight:700}.shot-tb b.gapn{color:#d64545}\n  .shot-card.tax{padding:1.8em 1.4em}', 1)
_a = '      ${tb(rows)}</div>`;\n  }\n  function taxShotHtml(c) {'
assert _a in h
h = h.replace(_a, '      ${tb(rows)}${rows.some(r => r.gap && r.gap.short) ? `<div class="shot-gapn"><b>O</b>＝還沒找到的人</div>` : ""}</div>`;\n  }\n  function taxShotHtml(c) {', 1)
_a = '  .shot-tb .gapo{color:#d64545;font-weight:700}'
assert _a in h
h = h.replace(_a, '  .shot-gapn{margin-top:.7em;font-size:.8em;color:#8a847a}.shot-gapn b{color:#d64545;margin-right:.15em}\n  .shot-tb .gapo{color:#d64545;font-weight:700}', 1)
_a = '    const tb = (rs) => `<table class="shot-tb grid"><tr class="hd"><th>日期</th><td>人員</td><td class="n">人數</td>${anySlot ?'
assert _a in h
h = h.replace(_a, '    // 便當：拆台那天（演出時段＋拆台時段）合併算一次：午餐看演出那一列，晚餐＝演出那一列吃晚餐的人＋拆台的人（拆台通常傍晚，只吃晚餐）\n    const tear = (r) => r.label === "拆台", sameDay = (x, y) => x && y && x.date && y.date && x.date.toDateString() === y.date.toDateString();\n    const mealSet = (r, a, b) => { const s = new Set(); if (tdOf(r)) s.add(tdOf(r)); r.names.filter(n => n !== tdOf(r)).forEach(n => { const x = slotOf(r, n); if (!x || (x.includes(a) && x.includes(b))) s.add(n); }); return s; };\n    const meal = new Map();\n    rows.forEach((r, i) => { if (meal.has(r)) return; const nx = rows[i + 1];\n      if (!tear(r) && !r.label && nx && tear(nx) && sameDay(r, nx)) { const d = mealSet(r, "午", "晚"); if (tdOf(nx)) d.add(tdOf(nx)); nx.names.forEach(n => d.add(n)); meal.set(r, { l: mealSet(r, "早", "午").size, d: d.size, span: 2 }); meal.set(nx, { skip: true }); }\n      else if (tear(r)) { const d = new Set(r.names); if (tdOf(r)) d.add(tdOf(r)); meal.set(r, { l: 0, d: d.size }); }\n      else meal.set(r, { l: mealSet(r, "早", "午").size, d: mealSet(r, "午", "晚").size }); });\n    const showMeal = anySlot || rows.some(r => tear(r) && r.names.length);\n    const mealTd = (r) => { const m = meal.get(r) || {}; if (m.skip) return ""; const sp = m.span ? ` rowspan="${m.span}"` : ""; return `<td class="n ml"${sp}>${m.l ? `<b>${m.l}</b>位` : "—"}</td><td class="n ml"${sp}><b>${m.d}</b>位</td>`; };\n    const tb = (rs) => `<table class="shot-tb grid"><tr class="hd"><th>日期</th><td>人員</td><td class="n">人數</td>${showMeal ?', 1)
_a = '${anySlot ? `<td class="n"><b>${mealN(r, "早", "午")}</b>位</td><td class="n"><b>${mealN(r, "午", "晚")}</b>位</td>` : ""}'
assert _a in h
h = h.replace(_a, '${showMeal ? mealTd(r) : ""}', 1)
_a = '  .shot-tb .gapo{color:#d64545;font-weight:700}'
assert _a in h
h = h.replace(_a, '  .shot-tb td.ml{vertical-align:middle;border-left:1px solid #ece8e1}\n  .shot-tb .gapo{color:#d64545;font-weight:700}', 1)
_a = '      msg.textContent = e && e.code === "google_login" ? String(e.message) + "（按一下按鈕就會前往登入）" : "建立失敗：" + String((e && e.message) || e).slice(0, 140);\n    }\n  }\n  async function makeXlsx(c, s) {'
assert _a in h
h = h.replace(_a, '      const em = String((e && e.message) || e);\n      if (/insufficient authentication scopes|ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficientPermissions/i.test(em)) {\n        // 登入 Google 時沒勾「雲端硬碟」那一格：請他重新登入、記得勾選\n        msg.innerHTML = `<div class="ts-scope"><b>還差一步：Google 雲端硬碟的權限沒有勾到</b><p>登入 Google 時，有一格「查看、編輯、建立及刪除你透過劇場幫幫使用的雲端硬碟檔案」要打勾，才能把時段表存到你的雲端硬碟。劇場幫幫只會碰到它自己建立的檔案，看不到你其他的檔案。</p><button class="primary" type="button" id="tsReLogin">重新登入 Google（記得打勾）</button></div>`;\n        $("tsReLogin").onclick = () => { try { window.__tdh.google.login("sheet"); } catch (x) { msg.textContent = "沒辦法前往登入：" + ((x && x.message) || x); } };\n        return;\n      }\n      msg.textContent = e && e.code === "google_login" ? String(e.message) + "（按一下按鈕就會前往登入）" : "建立失敗：" + em.slice(0, 140);\n    }\n  }\n  async function makeXlsx(c, s) {', 1)
_a = '  .shot-tb td.ml{'
assert _a in h
h = h.replace(_a, '  .ts-scope{background:#fff4e0;color:#5c3a0e;border-radius:14px;padding:14px;line-height:1.65;font-size:14px;margin-top:4px}.ts-scope b{color:#7a3a0e;display:block}.ts-scope p{margin:6px 0 10px;color:inherit}.ts-scope button{width:100%}\n  .shot-tb td.ml{', 1)

# 2026-12-02 每一天可以另外指定代班；那天代班還沒找到 → 人員名單截圖 TD 那格放 O
for _a, _b in [('    const tdOf = (r) => att.off.includes(keyOf(r)) ? att.sub : TD_NAME;', '    const tdOf = (r) => { const s = window.__tdh.subAt(att, keyOf(r)); return s ? s.name : TD_NAME; };\n    const tbdOf = (r) => { const s = window.__tdh.subAt(att, keyOf(r)); return !!(s && s.tbd); };   // 那天代班還沒找到：TD 那格放 O'), ('<td>${tdOf(r) ? `<span class="nm"><mark class="hl">${esc(tdOf(r))}</mark>${r.names.length ? "、" : ""}</span>` : ""}${r.names.filter(n => n !== tdOf(r)).map((n, k, a) => `<span class="nm">${esc(n)}${slotOf(r, n)', '<td>${tdOf(r) ? `<span class="nm"><mark class="hl">${esc(tdOf(r))}</mark>${r.names.length ? "、" : ""}</span>` : tbdOf(r) ? `<span class="nm gapo">O${r.names.length ? "、" : ""}</span>` : ""}${r.names.filter(n => n !== tdOf(r)).map((n, k, a) => `<span class="nm">${esc(n)}${slotOf(r, n)'), ('${r.gap ? `<b class="${r.gap.short ? "gapn" : ""}">${r.gap.cur + (tdOf(r) ? 1 : 0)}</b>/${r.gap.tot + (tdOf(r) ? 1 : 0)}`', '${r.gap ? `<b class="${r.gap.short || tbdOf(r) ? "gapn" : ""}">${r.gap.cur + (tdOf(r) ? 1 : 0)}</b>/${r.gap.tot + (tdOf(r) || tbdOf(r) ? 1 : 0)}`'), ('${tb(rows)}${rows.some(r => r.gap && r.gap.short) ? `<div class="shot-gapn"><b>O</b>＝還沒找到的人</div>` : ""}', '${tb(rows)}${rows.some(r => (r.gap && r.gap.short) || tbdOf(r)) ? `<div class="shot-gapn"><b>O</b>＝還沒找到的人</div>` : ""}'), ('c.slots, c.plan, [TD_NAME, (c.att || {}).sub]).rows', 'c.slots, c.plan, [TD_NAME, ...window.__tdh.subNames(c.att || {})]).rows')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 打卡：「清除這天」「清除所有打卡」按第二次確定時震一下
for _a, _b in [('        clearArm = null; Object.assign(d, { off: false, tin: "", tout: "", slot: "", lunch: 0, dinner: 0, adj: null, note: "", people: [] });', '        clearArm = null; if (window.__tdh && window.__tdh.haptic) window.__tdh.haptic();   // 確定清除：震一下\n        Object.assign(d, { off: false, tin: "", tout: "", slot: "", lunch: 0, dinner: 0, adj: null, note: "", people: [] });'), ('      clearArm = null; rec.days = []; rec.rates = {}; delete recs[c.id]; c.punch = "";', '      clearArm = null; if (window.__tdh && window.__tdh.haptic) window.__tdh.haptic();   // 確定清除：震一下\n      rec.days = []; rec.rates = {}; delete recs[c.id]; c.punch = "";')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 人員名單截圖：便當只算進場，裝車、卸車那一列不算
for _a, _b in [('    rows.forEach((r, i) => { if (meal.has(r)) return; const nx = rows[i + 1];\n', '    rows.forEach((r, i) => { if (meal.has(r)) return; const nx = rows[i + 1];\n      if (/^(裝車|卸車)$/.test(r.label)) { meal.set(r, { none: true }); return; }   // 2026-12-02：便當只算進場那幾天，裝車、卸車不算\n'), ('const mealTd = (r) => { const m = meal.get(r) || {}; if (m.skip) return "";', 'const mealTd = (r) => { const m = meal.get(r) || {}; if (m.skip) return ""; if (m.none) return `<td class="n ml"></td><td class="n ml"></td>`;')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 找人頁案子卡片：缺人標籤加上亮青（裝台）、洋紅（卸車）
for _a, _b in [('.tag.c-purple{background:#7a5aa8}', '.tag.c-purple{background:#7a5aa8}\n  .tag.c-cyan{background:#0aa3b5}\n  .tag.c-magenta{background:#c03a8e}\n  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .tag.c-cyan{background:#22c3d6}:root:not([data-theme=light]) .tag.c-magenta{background:#d95aa8}}\n  :root[data-theme=dark] .tag.c-cyan{background:#22c3d6}:root[data-theme=dark] .tag.c-magenta{background:#d95aa8}')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 找人頁案子卡片：裝車改橄欖綠
for _a, _b in [('  .tag.c-cyan{background:#0aa3b5}', '  .tag.c-olive{background:#7a9e2e}\n  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .tag.c-olive{background:#9bbf3c}}\n  :root[data-theme=dark] .tag.c-olive{background:#9bbf3c}\n  .tag.c-cyan{background:#0aa3b5}')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 找人頁案子卡片：拆台改紅色（跟裝拆的黃橘分開）
for _a, _b in [('  .tag.c-olive{background:#7a9e2e}', '  .tag.c-red{background:#cf3a32}\n  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .tag.c-red{background:#e5605a}}\n  :root[data-theme=dark] .tag.c-red{background:#e5605a}\n  .tag.c-olive{background:#7a9e2e}')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 找人頁案子卡片：裝台、拆台缺的人數一樣 → 顯示成「裝拆缺N」
for _a, _b in [('<div class="meta">${i.tags.map(t =>', '<div class="meta">${((tg) => { const a = tg.find(t => /^裝台缺\\d+$/.test(t)), b = tg.find(t => /^拆台缺\\d+$/.test(t)); return a && b && a.slice(3) === b.slice(3) ? tg.filter(t => t !== b).map(t => t === a ? "裝拆缺" + a.slice(3) : t) : tg; })(i.tags).map(t =>')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 找人頁：三步驟小字、複製按鈕跟著狀態、卡片按鈕白話、標出會複製的訊息
for _a, _b in [('<div class="sub" id="fresh">讀取中…</div>', '<div class="sub" id="fresh">讀取中…</div>\n  <div class="fsteps"><span><b>1</b>點卡片勾選要問的案子</span><span><b>2</b>按下面「複製」</span><span><b>3</b>貼給要問的人</span></div>'), ('    $("copy").disabled = !n;\n', '    $("copy").disabled = !n;\n    $("copy").textContent = n ? `複製 ${n} 則訊息` : "先勾選案子";   // 2026-12-02：按鈕跟著狀態說下一步\n'), ('<button class="tblBtn">目前人力</button>', '<button class="tblBtn">看排班</button>'), ('el.innerHTML = `<div class="bk-h"><span>${i.note ? "加註文字內容・已加註" : "加註文字內容"}</span></div>`;', 'el.innerHTML = `<div class="bk-h"><span>${i.note ? "改訊息內容・已改" : "改訊息內容"}</span></div>`;'), ('<span class="case"></span></div><pre></pre><div class="info"></div>', '<span class="case"></span></div><div class="msgl">勾選後會複製這段訊息</div><pre></pre><div class="info"></div>'), ('<button class="primary" id="copy" disabled>複製文字訊息</button>', '<button class="primary" id="copy" disabled>先勾選案子</button>')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 三步驟縮短成一行
for _a, _b in [('<div class="fsteps"><span><b>1</b>點卡片勾選要問的案子</span><span><b>2</b>按下面「複製」</span><span><b>3</b>貼給要問的人</span></div>', '<div class="fsteps"><span><b>1</b>勾選案子</span><span><b>2</b>按下面複製</span><span><b>3</b>貼給要問的人</span></div>')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 找人頁卡片精簡：兩行摘要、勾選或看訊息才展開、看排班改成案名旁的 ›、改內容變小連結
for _a, _b in [('          <span class="case"></span></div><div class="msgl">勾選後會複製這段訊息</div><pre></pre><div class="info"></div>\n          <div class="cardBtns"><button class="tblBtn">看排班</button><button class="bookBar"></button></div>`;\n        c.querySelector(".case").textContent = i.title;', '          <span class="case"></span><button type="button" class="tblBtn go" aria-label="看排班">›</button></div>\n          <div class="sum"><span class="when"></span><button type="button" class="peekBtn">${openInfo.has(i.key) ? "收起" : "看訊息"}</button></div><pre></pre><div class="info"></div>\n          <div class="cardBtns"><button class="bookBar"></button></div>`;\n        c.querySelector(".case").textContent = i.title;\n        // 2026-12-02：卡片精簡：平常只有兩行（標籤＋案名／日期場館＋問人紀錄），勾選或按「看訊息」才展開訊息\n        if (openInfo.has(i.key)) c.classList.add("peek");\n        c.querySelector(".when").textContent = String(i.text || "").split("\\n").slice(1).map(x => x.trim()).filter(x => x && !/^⚠️|^保留/.test(x)).join("・");'), ('          if (e.target.closest(".infoTog")) {', '          if (e.target.closest(".peekBtn")) { e.stopPropagation(); openInfo.has(i.key) ? openInfo.delete(i.key) : openInfo.add(i.key); render(); return; }\n          if (e.target.closest(".infoTog")) {'), ('    el.innerHTML = `<div class="bk-h"><span>${i.note ? "改訊息內容・已改" : "改訊息內容"}</span></div>`;', '    el.innerHTML = `<div class="bk-h"><span>${i.note ? "✎ 改內容・已改" : "✎ 改內容"}</span></div>`;')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 找人頁：說明只會出現還缺人的案子
for _a, _b in [('<div class="fsteps"><span><b>1</b>勾選案子</span><span><b>2</b>按下面複製</span><span><b>3</b>貼給要問的人</span></div>', '<div class="fnote">這裡只會出現還缺人的案子</div>\n  <div class="fsteps"><span><b>1</b>勾選案子</span><span><b>2</b>按下面複製</span><span><b>3</b>貼給要問的人</span></div>')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 卡片摘要列改名 csum（.sum 是打卡頁的樣式）
for _a, _b in [('<div class="sum"><span class="when"></span><button type="button" class="peekBtn">', '<div class="csum"><span class="when"></span><button type="button" class="peekBtn">')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 找人頁：標題改「找人」；卡片改三行（案名／日期場館／看訊息＋問人紀錄）
for _a, _b in [('<h1>Call人訊息複製</h1>', '<h1>找人</h1>'), ('<div class="csum"><span class="when"></span><button type="button" class="peekBtn">${openInfo.has(i.key) ? "收起" : "看訊息"}</button></div>', '<div class="csum"><span class="when"></span></div><div class="cact"><button type="button" class="peekBtn">${openInfo.has(i.key) ? "收起訊息" : "看訊息"}</button></div>')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 找人頁：「✎ 改內容・已改」統一改成「修改內容」
for _a, _b in [('el.innerHTML = `<div class="bk-h"><span>${i.note ? "✎ 改內容・已改" : "✎ 改內容"}</span></div>`;', 'el.innerHTML = `<div class="bk-h"><span>修改內容</span></div>`;')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 人員名單截圖：代班只在他代班的那一列不算人數
for _a, _b in [('[TD_NAME, ...window.__tdh.subNames(c.att || {})]', '{ all: [TD_NAME], byKey: Object.fromEntries(((c.att || {}).off || []).map(k => [k, [(window.__tdh.subAt(c.att, k) || {}).name].filter(Boolean)])) }')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 便當：有來早段就有午餐、有來午段就有晚餐
for _a, _b in [('r.names.filter(n => n !== tdOf(r)).forEach(n => { const x = slotOf(r, n); if (!x || (x.includes(a) && x.includes(b))) s.add(n); }); return s; };', 'r.names.filter(n => n !== tdOf(r)).forEach(n => { const x = slotOf(r, n); if (!x || x.includes(a)) s.add(n); }); return s; };   // 2026-12-02：有來早段就有午餐、有來午段就有晚餐'), ('return !s || (s.includes(a) && s.includes(b)); }).length;', 'return !s || s.includes(a); }).length;')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 找人頁：有勾選時顯示「取消選取」
for _a, _b in [('    $("clear").hidden = !n;\n', '    $("clear").hidden = !n;\n    $("findBar").classList.toggle("has-sel", !!n);   // 2026-12-02：有勾選時顯示「取消選取」、沒勾選時顯示「全選」\n')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-02 截圖卡片：「點一下關閉」提示更大、更清楚、停久一點
for _a, _b in [('.shot-hint{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.6);color:#fff;font-size:13px;padding:6px 14px;border-radius:999px;transition:opacity .4s}', '.shot-hint{position:fixed;bottom:calc(28px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);background:rgba(0,0,0,.82);color:#fff;font-size:15.5px;font-weight:700;padding:11px 20px;border-radius:999px;transition:opacity .5s;white-space:nowrap;box-shadow:0 4px 18px rgba(0,0,0,.25);animation:shotHintIn .35s ease}\n  @keyframes shotHintIn{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}'), ('<table class="shot-tb">${body}</table></div></div><div class="shot-hint">點一下關閉</div>`;', '<table class="shot-tb">${body}</table></div></div><div class="shot-hint">截好圖後，點一下畫面就關閉</div>`;'), ('setTimeout(() => { const t = o.querySelector(".shot-hint"); if (t) t.classList.add("gone"); }, 1600);', 'setTimeout(() => { const t = o.querySelector(".shot-hint"); if (t) t.classList.add("gone"); }, 4000);'), ('<div class="shot-hint">已經自動橫放，直接截圖・兩指可以放大・點一下關閉</div>', '<div class="shot-hint">已自動橫放，直接截圖・截好後點一下畫面關閉</div>'), ('const hint = o.querySelector(".shot-hint"); setTimeout(() => hint.classList.add("gone"), 2400);', 'const hint = o.querySelector(".shot-hint"); setTimeout(() => hint.classList.add("gone"), 4500);'), ('<div class="shot-in ${land ? "land" : ""}">${html}</div><div class="shot-hint">點一下關閉</div>`;', '<div class="shot-in ${land ? "land" : ""}">${html}</div><div class="shot-hint">截好圖後，點一下畫面就關閉</div>`;'), ('const hint = o.querySelector(".shot-hint"); setTimeout(() => hint.classList.add("gone"), 1600);', 'const hint = o.querySelector(".shot-hint"); setTimeout(() => hint.classList.add("gone"), 4000);')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-03 時段表：代班的那幾天比照 TD 時段費
for _a, _b in [('      if (target && c.slots) { const k = window.__tdh.ctKey(row.label), m = daySlot.get(target) || {};', '      if (target) ctKeyOf.set(target, window.__tdh.ctKey(row.label));   // 2026-12-03：記住這一天是表格的哪一列（代班那天比照 TD 時段費）\n      if (target && c.slots) { const k = window.__tdh.ctKey(row.label), m = daySlot.get(target) || {};'), ('  const daySlot = new WeakMap();\n', '  const daySlot = new WeakMap(), ctKeyOf = new WeakMap();\n'), ('      const rate = role === "TD" ? c.tdRate : (rec.rates[name] || c.crewRate || null);\n      const flat = role === "TD" && c.tdFlat ? c.tdFlat : null;\n      return { name, role, roleText: roleText(name), rate, flat, prep: role === "TD" ? c.prep : "", prepSeg: prepSeg || "", cells, total, pay: flat !== null ? flat : rate ? total * rate : null };', '      const rate = role === "TD" ? c.tdRate : (rec.rates[name] || c.crewRate || null);\n      const flat = role === "TD" && c.tdFlat ? c.tdFlat : null;\n      // 2026-12-03：代班的那幾天比照 TD（我）的時段費\n      let subSeg = 0;\n      if (role !== "TD" && c.att && c.tdRate) allCols.forEach((col, i) => { const k = ctKeyOf.get(col.d), s2 = k ? window.__tdh.subAt(c.att, k) : null; if (s2 && s2.name === name && typeof cells[i].seg === "number") subSeg += cells[i].seg; });\n      const pay = flat !== null ? flat : subSeg ? (total - subSeg) * (rate || 0) + subSeg * c.tdRate : rate ? total * rate : null;\n      return { name, role, roleText: roleText(name), rate, flat, prep: role === "TD" ? c.prep : "", prepSeg: prepSeg || "", cells, total, pay, subSeg, subRate: subSeg ? c.tdRate : 0 };')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-03：卸車改奶茶棕（深色黑字）
for _a, _b in [('  .tag.c-magenta{background:#c03a8e}', '  .tag.c-tea{background:#8a6c55}'), (':root:not([data-theme=light]) .tag.c-magenta{background:#d95aa8}', ':root:not([data-theme=light]) .tag.c-tea{background:#89674a;color:#111}'), (':root[data-theme=dark] .tag.c-magenta{background:#d95aa8}', ':root[data-theme=dark] .tag.c-tea{background:#89674a;color:#111}')]:
    assert h.count(_a) == 1, _a; h = h.replace(_a, _b, 1)

# 2026-12-03：「人都找齊了」改成「全部找齊」
h = h.replace("人都找齊了", "全部找齊")

# 2026-12-03：打卡有今天就直接跳到今天
for _a, _b in [('      const el = document.querySelector(".day.today, .day.miss, .day.future");', '      const el = document.querySelector(".day.today") || document.querySelector(".day.miss, .day.future");   // 2026-12-03：有今天就直接跳到今天')]:
    assert h.count(_a) == 1, _a; h = h.replace(_a, _b, 1)

# 2026-12-03：裝拆的找人訊息照還缺哪幾天、哪幾段寫
for _a, _b in [('        const lines = [header];\n        if (needSet) lines.push(n === 1 ? `${dw(start)}裝台` : `${dw(start)} - ${dw(setEnd)}裝台${n}天`);\n        if (needStrike) lines.push(needSet ? `${dw(end)}拆台` : `${dw(end)} 拆台`);', '        const lines = [header];\n        // 2026-12-03：按天設定的案子照「還缺哪幾天、哪幾段」寫（例：11/30(一)裝台一天、12/1(二)早午兩段、12/6(日)拆台）\n        let gap = null; try { const nj = JSON.parse(unesc(r["需要人數"] || "") || "{}"); if (nj && nj.mode === "day" && Array.isArray(nj.gap) && nj.gap.length) gap = nj.gap; } catch (e) {}\n        if (gap) {\n          const dOf = (a) => { const m = String(a || "").match(/(\\d{1,2})\\s*\\/\\s*(\\d{1,2})/); if (!m) return end; const d = new Date(start.getFullYear(), +m[1] - 1, +m[2]); if (d < addDays(start, -40)) d.setFullYear(d.getFullYear() + 1); return d; };\n          const ZH = ["", "一", "兩", "三"];\n          const setup = gap.filter(g => g.kind === "裝台"), strike = gap.filter(g => g.kind === "拆台");\n          for (let i = 0; i < setup.length;) {\n            const g = setup[i];\n            if (g.segs) { lines.push(`${dw(dOf(g.a))}${g.segs.join("")}${ZH[g.segs.length]}段`); i++; continue; }\n            let j = i; while (j + 1 < setup.length && !setup[j + 1].segs && +dOf(setup[j + 1].a) === +addDays(dOf(setup[j].a), 1)) j++;\n            lines.push(j === i ? `${dw(dOf(g.a))}裝台一天` : `${dw(dOf(g.a))} - ${dw(dOf(setup[j].a))}裝台${j - i + 1}天`); i = j + 1;\n          }\n          strike.forEach(g => lines.push(g.segs ? `${dw(dOf(g.a))}拆台${g.segs.join("")}${ZH[g.segs.length]}段` : `${dw(dOf(g.a))}拆台`));\n        } else {\n        if (needSet) lines.push(n === 1 ? `${dw(start)}裝台` : `${dw(start)} - ${dw(setEnd)}裝台${n}天`);\n        if (needStrike) lines.push(needSet ? `${dw(end)}拆台` : `${dw(end)} 拆台`);\n        }')]:
    assert h.count(_a) == 1, _a; h = h.replace(_a, _b, 1)

# 2026-12-03：打卡跳過自訂不用去的日子
for _a, _b in [('    load: pd(r["date:裝車時間:start"]),\n    tdName:', '    load: pd(r["date:裝車時間:start"]), off: new Set(window.__tdh.offOf({ "略過日期": unesc(r["略過日期"] || "") })),   /* 2026-12-03：自訂不用去的日子 */\n    tdName:'), ('    for (let x = new Date(c.start); x <= c.end; x = addDays(x, 1)) add(new Date(x), "進場");', '    for (let x = new Date(c.start); x <= c.end; x = addDays(x, 1)) if (!(c.off && c.off.has(window.__tdh.isoDay(x)))) add(new Date(x), "進場");')]:
    assert h.count(_a) == 1, _a; h = h.replace(_a, _b, 1)

# 2026-12-03：時段表上面勾選合併，選要合併的案子
for _a, _b in [('      if (c.tour && stops.length > 1) h += `<div class="card tourcard"><label class="tourtog"><input type="checkbox" id="tourMerge" ${merge ? "checked" : ""}>合併整個巡演「${esc(c.tour)}」（${stops.length} 站）</label>\n        <div class="note">${stops.map(x => esc(x.title)).join("・")}</div>', '      /* 2026-12-03：巡演不放基本資料，改在時段表上面勾「合併」→ 選要一起出時段表的案子 */\n      h += `<div class="card tourcard"><label class="tourtog"><input type="checkbox" id="tourMerge" ${merge ? "checked" : ""}>和其他案子合併成一張時段表</label>\n        ${merge ? `<div class="note" style="margin-top:6px">這幾檔會合併成一張時段表：</div><div class="tm-list">${stops.map(x => `<div class="tm-it${x.id === c.id ? " me" : ""}"><b>${esc(x.title)}</b><span>${md(x.start)}${x.end > x.start ? "–" + md(x.end) : ""}</span></div>`).join("")}</div><button type="button" class="linkbtn" id="tourEdit" style="margin-top:6px">改選要合併的案子</button>` : ""}'), ('      if ($("tourMerge")) $("tourMerge").onchange = (e) => { tourMerge[c.tour] = e.target.checked; render(); };', '      if ($("tourMerge")) $("tourMerge").onchange = (e) => { if (e.target.checked) { e.target.checked = false; tourPick(c); } else tourSave(c, []); };\n      if ($("tourEdit")) $("tourEdit").onclick = () => tourPick(c);'), ('  // ---------- 巡演：把同一個「巡演」的各站合成一張時段表 ----------', '  // ---------- 2026-12-03：選要合併的案子（從下面滑上來的視窗，勾選卡片） ----------\n  async function tourSave(c, ids) {\n    const name = ids.length ? (c.tour || `${c.title.split("_")[0]}（合併）`) : "", group = new Set(ids.concat(ids.length ? [c.id] : []));\n    const before = c.tour ? cases.filter(x => x.tour === c.tour) : [c];\n    const jobs = [];\n    cases.forEach(x => { const want = group.has(x.id) ? name : (before.includes(x) ? "" : x.tour); if ((x.tour || "") !== want) { x.tour = want; jobs.push(window.__tdh.store().update("cases", x.id, { "巡演": want })); } });\n    if (name) tourMerge[name] = true;\n    render(); try { await Promise.all(jobs); try { await window.__tdh.store().list("cases", true); } catch (e) {} toast(ids.length ? `已合併 ${group.size} 檔` : "已取消合併"); } catch (e) { toast("沒有存成功：" + ((e && e.message) || e)); }\n  }\n  function tourPick(c) {\n    const now = new Date(), from = addDays(now, -92);\n    const list = cases.filter(x => x.id !== c.id && x.start && (x.end || x.start) >= from).sort((a, b) => b.start - a.start);\n    const sel = new Set(c.tour ? cases.filter(x => x.tour === c.tour && x.id !== c.id).map(x => x.id) : []);\n    const ov = document.createElement("div"); ov.className = "ak-ov";\n    ov.innerHTML = `<div class="ak-sh"><div class="ak-grab"></div><div class="ak-hd"><h3>選要一起合併的案子</h3><button type="button" class="tm-x">取消</button></div>\n      <div class="note" style="margin:4px 0 8px">「${esc(c.title)}」會跟勾選的案子合併成一張時段表（列出最近三個月的案子）。</div>\n      <div class="ak-body tm-cards">${list.map(x => `<button type="button" class="tm-card${sel.has(x.id) ? " on" : ""}" data-id="${x.id}"><i></i><span><b>${esc(x.title)}</b><small>${md(x.start)}${x.end > x.start ? "–" + md(x.end) : ""}</small></span></button>`).join("") || `<div class="note">最近三個月沒有其他案子</div>`}</div>\n      <button type="button" class="ak-done tm-go"></button></div>`;\n    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add("in"));\n    const close = () => { ov.classList.remove("in"); setTimeout(() => ov.remove(), 250); };\n    const lab = () => { ov.querySelector(".tm-go").textContent = sel.size ? `合併（共 ${sel.size + 1} 檔）` : "不合併"; };\n    ov.querySelectorAll(".tm-card").forEach(b => b.onclick = () => { const id = b.dataset.id; sel.has(id) ? sel.delete(id) : sel.add(id); b.classList.toggle("on", sel.has(id)); lab(); });\n    ov.querySelector(".tm-x").onclick = close; ov.onclick = (e) => { if (e.target === ov) close(); };\n    ov.querySelector(".tm-go").onclick = () => { close(); tourSave(c, [...sel]); };\n    { const sh = ov.querySelector(".ak-sh"); let y0 = null, dy = 0;\n      sh.addEventListener("touchstart", (e) => { if (!e.target.closest(".ak-grab,.ak-hd") || e.target.closest("button")) return; y0 = e.touches[0].clientY; dy = 0; sh.style.transition = "none"; }, { passive: true });\n      sh.addEventListener("touchmove", (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); }, { passive: false });\n      sh.addEventListener("touchend", () => { if (y0 === null) return; y0 = null; sh.style.transition = ""; if (dy > 110) { sh.style.transform = "translateY(100%)"; close(); } else sh.style.transform = ""; }); }\n    lab();\n  }\n  // ---------- 巡演：把同一個「巡演」的各站合成一張時段表 ----------'), ('  .day{position:relative;transition:background .2s,border-color .2s}', '  .day{position:relative;transition:background .2s,border-color .2s}\n  .tm-list{display:flex;flex-direction:column;gap:4px;margin-top:4px}.tm-it{display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:6px 10px;border-radius:10px;background:var(--bg)}.tm-it.me b::after{content:"（這一檔）";color:var(--muted);font-weight:500;font-size:12px}.tm-it span{color:var(--muted);font-size:13px;white-space:nowrap}\n  .tm-cards{display:flex;flex-direction:column;gap:8px;overflow:auto;padding-bottom:4px}.tm-card{display:flex;align-items:center;gap:10px;text-align:left;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:14px;padding:12px;font:inherit;cursor:pointer}.tm-card.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,var(--bg))}\n  .tm-card i{flex:0 0 auto;width:20px;height:20px;border-radius:6px;border:2px solid var(--line);position:relative}.tm-card.on i{background:var(--accent);border-color:var(--accent)}.tm-card.on i::after{content:"";position:absolute;left:5px;top:2px;width:5px;height:10px;border:solid var(--accent-ink,#fff);border-width:0 2px 2px 0;transform:rotate(45deg)}\n  .tm-card span{display:flex;flex-direction:column;gap:2px}.tm-card small{color:var(--muted);font-size:12.5px}.tm-x{border:0;background:transparent;color:var(--accent);font:inherit;font-weight:700;cursor:pointer}')]:
    assert h.count(_a) == 1, _a; h = h.replace(_a, _b, 1)

# 2026-12-03：打卡頁拿掉加一天，清除打卡改實心紅底
for _a, _b in [('      h += `<div class="addday"><select id="addStage">${STAGES.map(s => `<option ${s === "拆台" ? "selected" : ""}>${s}</option>`).join("")}</select>\n        <input type="date" id="addDate" value="${iso(c.end)}"><button class="ghost" id="addDay">＋加一天</button></div>`;', '      /* 2026-12-03：拿掉最下面的「加一天」 */'), ('    $("addDay").onclick = () => {', '    if ($("addDay")) $("addDay").onclick = () => {'), ('      h += `<button class="danger" id="clearAll" style="width:100%;margin-top:14px">', '      h += `<button class="danger" id="clearAll" style="width:100%;margin-top:14px;background:#c0392b;color:#fff;border-color:#c0392b;font-weight:700">')]:
    assert h.count(_a) == 1, _a; h = h.replace(_a, _b, 1)

# 2026-12-03：結案頁籤「給 Crew」改「時段明細」
for _a, _b in [('  const PHASE_TABS = window.__tdh && window.__tdh.solo && window.__tdh.solo() && window.__tdh.ui && window.__tdh.ui() !== "C" ? { live: [["punch", "每日打卡"]], close: [["mine", "我的時段明細"]] } : window.__tdh && window.__tdh.ui && window.__tdh.ui() !== "C" ? { live: [["punch", "每日打卡"]], close: [["crew", "時段費"], ["sheet", "時段表"], ["give", "給 Crew"]] } : { live: [["punch", "每日打卡"], ["shot", "截圖"]], close: [["crew", "時段費"], ["sheet", "時段表"], ["give", "給 Crew"]] };', '  const PHASE_TABS = window.__tdh && window.__tdh.solo && window.__tdh.solo() && window.__tdh.ui && window.__tdh.ui() !== "C" ? { live: [["punch", "每日打卡"]], close: [["mine", "我的時段明細"]] } : window.__tdh && window.__tdh.ui && window.__tdh.ui() !== "C" ? { live: [["punch", "每日打卡"]], close: [["crew", "時段費"], ["sheet", "時段表"], ["give", "時段明細"]] } : { live: [["punch", "每日打卡"], ["shot", "截圖"]], close: [["crew", "時段費"], ["sheet", "時段表"], ["give", "時段明細"]] };')]:
    assert h.count(_a) == 1, _a; h = h.replace(_a, _b, 1)

# 2026-12-04：全程訊息的「保留裝車」只在勾提早裝車（裝車在進場前）時才寫
_a = '        if (load) t += `\\n保留${md(load)}(${wk(load)})裝車`;'
assert h.count(_a) == 1, _a
h = h.replace(_a, '        if (load && load < start) t += `\\n保留${md(load)}(${wk(load)})裝車`;   // 2026-12-04：只有勾「提早裝車」（裝車在進場前）才寫；跟第一天同一天的不另外寫', 1)

# 2026-12-15 便當：只來部分時段，前、後的餐都先預設需要（午餐＝有早或午、晚餐＝有午或晚）
for _a, _b in [('return !s || s.includes(a); }).length;', 'return !s || s.includes(a) || s.includes(b); }).length;'), ('if (!x || x.includes(a)) s.add(n); }); return s; };', 'if (!x || x.includes(a) || x.includes(b)) s.add(n); }); return s; };')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-15 打卡頁「進場 X 段（a/b 天）」：天數不含裝車
for _a, _b in [('（${done.length}/${rec.days.length} 天）', '（${done.filter(d => d.stage !== "裝車").length}/${rec.days.filter(d => d.stage !== "裝車").length} 天）')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-15 打卡動效：之後每多選一次誤餐，再來一次、一次比一次華麗
for _a, _b in [('window.__tdh.energy.punched(i, from, totalSeg()); };', 'window.__tdh.energy.punched(i, from, totalSeg(), c.id + ":" + i); };\n    // 之後每多選一次誤餐（段數變多）再來一次，一次比一次華麗\n    const extra = (d, i, from) => { const to = totalSeg(); if (to > from && tdSeg(d) !== null && +d.date === +todayD() && window.__tdh.energy) window.__tdh.energy.more(i, from, to, c.id + ":" + i); };'), ('el.querySelectorAll(".ml").forEach(b => b.onclick = () => { keepOpen(); d.lunch = +b.dataset.v; saveRec(c); render(); });', 'el.querySelectorAll(".ml").forEach(b => b.onclick = () => { keepOpen(); const from = totalSeg(); d.lunch = +b.dataset.v; saveRec(c); render(); extra(d, i, from); });'), ('el.querySelectorAll(".md").forEach(b => b.onclick = () => { keepOpen(); d.dinner = +b.dataset.v; saveRec(c); render(); });', 'el.querySelectorAll(".md").forEach(b => b.onclick = () => { keepOpen(); const from = totalSeg(); d.dinner = +b.dataset.v; saveRec(c); render(); extra(d, i, from); });')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-15 打卡頁下方不顯示「儲存中…」「已儲存 ✓」，只有失敗才顯示
for _a, _b in [('const my = ++saveSeq; status("儲存中…");', 'const my = ++saveSeq;   // 2026-12-15：存檔成功、儲存中都不顯示提示，只在失敗時才顯示'), ('      if (my === saveSeq) status("已儲存 ✓");\n', '      if (my === saveSeq) status("");\n')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-18 案子最後一天打卡完成：全螢幕慶祝（拉炮、冠軍彩帶、恭喜文字），每個案子只放一次
for _a, _b in [('window.__tdh.energy.punched(i, from, totalSeg(), c.id + ":" + i); };', 'window.__tdh.energy.punched(i, from, totalSeg(), c.id + ":" + i);\n      finale(d, wasEmpty); };\n    // 案子最後一天打卡完成：全螢幕慶祝（每個案子只放一次）\n    const finale = (d, wasEmpty) => {\n      try {\n        if (!wasEmpty || tdSeg(d) === null || d.off || d !== rec.days[rec.days.length - 1] || +d.date > +todayD() || !window.__tdh.energy) return;\n        /* 測試期間：不限制只放一次 */\n        const done = rec.days.filter(x => x.stage !== "裝車" && tdSeg(x) !== null).length;\n        window.__tdh.energy.finale({ name: showName(c), days: done, seg: totalSeg() });\n      } catch (e) {}\n    };')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-18 複製前先預覽（src/asks.js 的 msgPreview）
for _a, _b in [('    copyText(chosen.map(i => i.text).join("\\n\\n──────────\\n\\n"), `已複製 ${chosen.length} 則`);', '    window.__tdh.msgPreview(chosen.map(i => i.text).join("\\n\\n──────────\\n\\n"));   // 2026-12-18：先預覽、可改，再複製'), ('$("copy").textContent = n ? `複製 ${n} 則訊息`', '$("copy").textContent = n ? `預覽 ${n} 則訊息`')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-21 裝車：Crew 提早到幫忙前置可加 0.5／1 段，上下班時間照記、顯示在時段表
for _a, _b in [
    # 讀寫：人員那行多一個「前置0.5」
    ('          else if ((m = t.match(/^段([\\d.]+)$/))) o.adj = +m[1];\n', '          else if ((m = t.match(/^段([\\d.]+)$/))) o.adj = +m[1];\n          else if ((m = t.match(/^前置([\\d.]+)$/))) o.pre = +m[1];\n'),
    ('        if (p.absent) s.push("缺席");\n        if (p.adj !== null) s.push("段" + p.adj);', '        if (p.absent) s.push("缺席");\n        if (p.pre) s.push("前置" + p.pre);\n        if (p.adj !== null) s.push("段" + p.adj);'),
    # 每個人那天：時間照他自己的、段數＝裝車 1 段＋前置
    ('if (d.stage === "裝車") { const sg = tdSeg(d); return { tin: d.tin, tout: d.tout, slot: d.slot, lunch: 0, dinner: 0, adj: null, note: p && p.note ? [p.note] : [], seg: sg === null ? null : (p && p.adj !== null && p.adj !== undefined ? p.adj : sg), ex: !!p }; }',
     'if (d.stage === "裝車") { const sg = tdSeg(d), pre = (p && p.pre) || 0; return { tin: (p && p.tin) || d.tin, tout: (p && p.tout) || d.tout, slot: d.slot, lunch: 0, dinner: 0, adj: null, pre, note: (pre ? [`前置+${fmtSeg(pre)}`] : []).concat(p && p.note ? [p.note] : []), seg: sg === null ? null : (p && p.adj !== null && p.adj !== undefined ? p.adj : sg + pre), ex: !!p }; }'),
    # 打卡頁人員小標籤
    ('const custom = p && (p.tin || p.tout || p.lunch !== null || p.dinner !== null || p.adj !== null);\n      return `<button class="pchip ${custom ? "ex" : ""}" data-i="${i}" data-name="${esc(n)}">${esc(n)}${custom ? `<small>${x.tin || "?"}-${x.tout || "?"}</small>` : ""}</button>`;',
     'const custom = p && (p.tin || p.tout || p.lunch !== null || p.dinner !== null || p.adj !== null || p.pre);\n      return `<button class="pchip ${custom ? "ex" : ""}" data-i="${i}" data-name="${esc(n)}">${esc(n)}${custom ? `<small>${d.stage === "裝車" ? [p.pre ? "前置+" + fmtSeg(p.pre) : "", x.tin || x.tout ? `${x.tin || "?"}-${x.tout || "?"}` : ""].filter(Boolean).join(" ") : `${x.tin || "?"}-${x.tout || "?"}`}</small>` : ""}</button>`;'),
    # 時段明細截圖卡
    ('${x.slot ? SLOTS[x.slot] + "裝車" : `${esc(x.tin || "?")}–${esc(x.tout || "?")}`}</td>', '${x.slot ? SLOTS[x.slot] + "裝車" + (x.tin || x.tout ? ` ${esc(x.tin || "?")}–${esc(x.tout || "?")}` : "") : `${esc(x.tin || "?")}–${esc(x.tout || "?")}`}</td>'),
    # 時段表格子
    ('if (x && x.slot) return { text: [SLOTS[x.slot]].concat(x.note || []).join("\\n"), seg:', 'if (x && x.slot) return { text: [SLOTS[x.slot] + (x.tin || x.tout ? ` ${x.tin || "?"}–${x.tout || "?"}` : "")].concat(x.note || []).join("\\n"), seg:'),
    ('const tm = x.slot ? SLOTS[x.slot] : `${x.tin || "?"}\\n${x.tout || "?"}`;', 'const tm = x.slot ? SLOTS[x.slot] + (x.tin || x.tout ? `\\n${x.tin || "?"}–${x.tout || "?"}` : "") : `${x.tin || "?"}\\n${x.tout || "?"}`;'),
    ('${x.slot ? esc(SLOTS[x.slot]) : `${esc(x.tin || "?")}<br>${esc(x.tout || "?")}`}${tags(x)}', '${x.slot ? esc(SLOTS[x.slot]) + (x.tin || x.tout ? `<br>${esc(x.tin || "?")}–${esc(x.tout || "?")}` : "") : `${esc(x.tin || "?")}<br>${esc(x.tout || "?")}`}${tags(x)}'),
    ('<span class="tm">${x.slot ? SLOTS[x.slot] : `${esc(x.tin || "?")}${shot ? "–" : "<br>"}${esc(x.tout || "?")}`}</span>', '<span class="tm">${x.slot ? SLOTS[x.slot] + (x.tin || x.tout ? `${shot ? " " : "<br>"}${esc(x.tin || "?")}–${esc(x.tout || "?")}` : "") : `${esc(x.tin || "?")}${shot ? "–" : "<br>"}${esc(x.tout || "?")}`}</span>'),
    # 人員編輯：裝車那天顯示「前置」選項，不顯示誤餐
    ('const cur = Object.assign({ tin: "", tout: "", lunch: null, dinner: null, adj: null, note: "", absent: false }, p0 || {});\n    let lunch = cur.lunch, dinner = cur.dinner;', 'const cur = Object.assign({ tin: "", tout: "", lunch: null, dinner: null, adj: null, note: "", absent: false, pre: null }, p0 || {});\n    let lunch = cur.lunch, dinner = cur.dinner, pre = cur.pre || null;'),
    ('<div id="eMeals">${mealSeg("午", lunch, "el", true)}${mealSeg("晚", dinner, "ed", true)}</div>', '${d.stage === "裝車" ? `<div class="meal"><span>前置</span><div class="segc">${[[null, "沒有"], [0.5, "+0.5"], [1, "+1"]].map(([v, l]) => `<button class="epre ${pre === v ? "on" : ""}" data-v="${v === null ? "" : v}">${l}</button>`).join("")}</div></div><div class="note">裝車一律 1 段；提早來幫忙前置的人可以加 0.5 或 1 段，上下班時間選填，會寫在時段表。</div>` : `<div id="eMeals">${mealSeg("午", lunch, "el", true)}${mealSeg("晚", dinner, "ed", true)}</div>`}'),
    ('pick("el", v => lunch = v); pick("ed", v => dinner = v);', 'pick("el", v => lunch = v); pick("ed", v => dinner = v); pick("epre", v => pre = v);'),
    ('lunch, dinner, absent: $("eAbs").checked, adj: num($("eAdj").value), note: $("eNote").value.trim() });\n      if (inTable && !p.absent && !p.tin && !p.tout && p.lunch === null && p.dinner === null && p.adj === null && !p.note)', 'lunch, dinner, pre: pre || null, absent: $("eAbs").checked, adj: num($("eAdj").value), note: $("eNote").value.trim() });\n      if (inTable && !p.absent && !p.tin && !p.tout && p.lunch === null && p.dinner === null && p.adj === null && !p.pre && !p.note)'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-21 打卡頁進度文字：結束後改成「這檔完成了！辛苦了～」
for _a, _b in [('`這檔走完了，辛苦了！`', '`這檔完成了！辛苦了～`')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-21 裝車：備註欄改成「前置內容」，會寫進時段表（Google 試算表、Excel）和時段明細的備注
for _a, _b in [('<div class="e-nh">備註${window.__tdh.help', '<div class="e-nh">${d.stage === "裝車" ? "前置內容" : "備註"}${window.__tdh.help'), ('<input id="eNote" value="${esc(cur.note)}" placeholder="例如：下午才到">', '<input id="eNote" value="${esc(cur.note)}" placeholder="${d.stage === "裝車" ? "例如：先搬器材、佈置舞台" : "例如：下午才到"}">')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-21 時段表：支出明細表總計下面一行放單據資料夾連結
for _a, _b in [('s.exps = window.__tdh.expense ? await window.__tdh.expense.listFor(c.id) : []; }', 's.exps = window.__tdh.expense ? await window.__tdh.expense.listFor(c.id) : []; if (s.exps.some(x => x.photo)) s.expDir = await window.__tdh.expense.dirUrl(c.title); }')]:
    assert h.count(_a) == 1, _a[:60]
    h = h.replace(_a, _b, 1)

# 2026-12-21 裝車前置功能移除；改成結案頁「Crew 時段費 / 前置時段」：每個人一欄多行前置內容（段數從文字算）
for _a, _b in [
    ('<div class="e-nh">${d.stage === "裝車" ? "前置內容" : "備註"}${window.__tdh.help', '<div class="e-nh">備註${window.__tdh.help'),
    ('lunch, dinner, pre: pre || null, absent: $("eAbs").checked, adj: num($("eAdj").value), note: $("eNote").value.trim() });\n      if (inTable && !p.absent && !p.tin && !p.tout && p.lunch === null && p.dinner === null && p.adj === null && !p.pre && !p.note)', 'lunch, dinner, absent: $("eAbs").checked, adj: num($("eAdj").value), note: $("eNote").value.trim() });\n      if (inTable && !p.absent && !p.tin && !p.tout && p.lunch === null && p.dinner === null && p.adj === null && !p.note)'),
    ('pick("el", v => lunch = v); pick("ed", v => dinner = v); pick("epre", v => pre = v);', 'pick("el", v => lunch = v); pick("ed", v => dinner = v);'),
    ('${d.stage === "裝車" ? `<div class="meal"><span>前置</span><div class="segc">${[[null, "沒有"], [0.5, "+0.5"], [1, "+1"]].map(([v, l]) => `<button class="epre ${pre === v ? "on" : ""}" data-v="${v === null ? "" : v}">${l}</button>`).join("")}</div></div><div class="note">裝車一律 1 段；提早來幫忙前置的人可以加 0.5 或 1 段，上下班時間選填，會寫在時段表。</div>` : `<div id="eMeals">${mealSeg("午", lunch, "el", true)}${mealSeg("晚", dinner, "ed", true)}</div>`}', '<div id="eMeals">${mealSeg("午", lunch, "el", true)}${mealSeg("晚", dinner, "ed", true)}</div>'),
    ('const cur = Object.assign({ tin: "", tout: "", lunch: null, dinner: null, adj: null, note: "", absent: false, pre: null }, p0 || {});\n    let lunch = cur.lunch, dinner = cur.dinner, pre = cur.pre || null;', 'const cur = Object.assign({ tin: "", tout: "", lunch: null, dinner: null, adj: null, note: "", absent: false }, p0 || {});\n    let lunch = cur.lunch, dinner = cur.dinner;'),
    ('const custom = p && (p.tin || p.tout || p.lunch !== null || p.dinner !== null || p.adj !== null || p.pre);\n      return `<button class="pchip ${custom ? "ex" : ""}" data-i="${i}" data-name="${esc(n)}">${esc(n)}${custom ? `<small>${d.stage === "裝車" ? [p.pre ? "前置+" + fmtSeg(p.pre) : "", x.tin || x.tout ? `${x.tin || "?"}-${x.tout || "?"}` : ""].filter(Boolean).join(" ") : `${x.tin || "?"}-${x.tout || "?"}`}</small>` : ""}</button>`;', 'const custom = p && (p.tin || p.tout || p.lunch !== null || p.dinner !== null || p.adj !== null);\n      return `<button class="pchip ${custom ? "ex" : ""}" data-i="${i}" data-name="${esc(n)}">${esc(n)}${custom ? `<small>${x.tin || "?"}-${x.tout || "?"}</small>` : ""}</button>`;'),
    ('        if (p.absent) s.push("缺席");\n        if (p.pre) s.push("前置" + p.pre);\n        if (p.adj !== null) s.push("段" + p.adj);', '        if (p.absent) s.push("缺席");\n        if (p.adj !== null) s.push("段" + p.adj);'),
    ('pre = (p && p.pre) || 0; return', 'pre = 0; return'),
    ('note: (pre ? [`前置+${fmtSeg(pre)}`] : []).concat(p && p.note ? [p.note] : []), seg:', 'note: p && p.note ? [p.note] : [], seg:'),
    ('p.adj : sg + pre)', 'p.adj : sg)'),
    ('const rec = { days: [], rates: {}, late: 0.25, wv: {} };', 'const rec = { days: [], rates: {}, pre: {}, late: 0.25, wv: {} };'),
    ('      if (line[0] === "$") {', '      if (line[0] === "&") { const m = line.slice(1).match(/^(\\S+)\\s+(.+)$/); if (m) rec.pre[m[1]] = (rec.pre[m[1]] ? rec.pre[m[1]] + "\\n" : "") + m[2].trim(); continue; }   // 2026-12-21 Crew 前置：一行一項\n      if (line[0] === "$") {'),
    ('        cur.people.push(Object.assign({ name: toks[0], absent: !!o.absent }, o));\n      }\n    }\n    return rec;', '        cur.people.push(Object.assign({ name: toks[0], absent: !!o.absent }, o));\n      }\n    }\n    // 2026-12-21：舊的「裝車前置」搬到 Crew 的前置時段（一行一項，段數寫在後面）\n    rec.days.forEach(d => (d.people || []).forEach(p => { if (p.pre) { const ln = `${md(d.date)}（${wk(d.date)}）${p.note ? p.note.replace(/^前置\\+?[\\d.]*\\s*/, "") : "前置"}_${p.pre}段`; rec.pre[p.name] = (rec.pre[p.name] ? rec.pre[p.name] + "\\n" : "") + ln; p.pre = null; p.note = ""; } }));\n    return rec;'),
    ('    Object.entries(rec.rates).forEach(([n, r]) => { if (r) out.push(`$${n} ${r}`); });', '    Object.entries(rec.rates).forEach(([n, r]) => { if (r) out.push(`$${n} ${r}`); });\n    Object.entries(rec.pre || {}).forEach(([n, tx]) => String(tx || "").split("\\n").map(x => x.trim()).filter(Boolean).forEach(l => out.push(`&${n} ${l}`)));'),
    ('rec.days = []; rec.rates = {}; delete recs[c.id];', 'rec.days = []; rec.rates = {}; rec.pre = {}; delete recs[c.id];'),
    ('  const peRow = (k, label, show, ph) =>', '  const preSeg = (t) => { let s = 0; String(t || "").replace(/([\\d.]+)\\s*段/g, (_, n) => { s += +n; }); return s; };\n  const peRow = (k, label, show, ph) =>'),
    ('      const prepSeg = role === "TD" ? (c.prepSeg || 0) : 0;', '      const prepSeg = role === "TD" ? (c.prepSeg || 0) : preSeg((rec.pre || {})[name]);'),
    ('prep: role === "TD" ? c.prep : "", prepSeg: prepSeg || "", cells,', 'prep: role === "TD" ? c.prep : ((rec.pre || {})[name] || ""), prepSeg: prepSeg || "", cells,'),
    ('if (p.role === "TD" && (p.prepSeg !== "" || p.prep)) {', 'if (p.prepSeg !== "" || p.prep) {'),
    ('<div class="pe-h"><b>Crew 時段費</b>', '<div class="pe-h"><b>Crew 時段費 / 前置時段</b>'),
    ('return peRow("rate:" + n, esc(n), rec.rates[n] ? "$" + money(rec.rates[n]) : "", last ? "上次 " + last : ""); }).join("")', 'const pt = (rec.pre || {})[n], ps = preSeg(pt); return peRow("rate:" + n, esc(n), rec.rates[n] ? "$" + money(rec.rates[n]) : "", last ? "上次 " + last : "") + peRow("crewpre:" + n, "\u3000前置內容", pt ? esc(pt).replace(/\\n/g, "<br>") + (ps ? `<br><small>共 ${fmtSeg(ps)} 段</small>` : "") : "", "例如 鋼索前置_1段"); }).join("")'),
    ('填好的時段費也會記在這個人的 Crew 資料裡，下次會提示「上次」多少。', '填好的時段費也會記在這個人的 Crew 資料裡，下次會提示「上次」多少。前置內容一行一項，段數寫在後面（例如：鋼索前置_1段），會自動加進他的時段數。'),
    ('k.startsWith("rate:") ? rec.rates[k.slice(5)] : "";', 'k.startsWith("rate:") ? rec.rates[k.slice(5)] : k.startsWith("crewpre:") ? (rec.pre || {})[k.slice(8)] : "";'),
    ('const v = val(k) ?? "", isNum = k !== "prepText" && k !== "tdName";', 'const v = val(k) ?? "", isNum = k !== "prepText" && k !== "tdName" && !k.startsWith("crewpre:"), isTa = k === "prepText" || k.startsWith("crewpre:"), taPh = k.startsWith("crewpre:") ? "一行一項，段數寫在後面，例如：&#10;鋼索前置_1段&#10;繩子裁切_0.5段" : "一行一項，例如：&#10;技協 1 段&#10;開會 1 段";'),
    ('const html = k === "prepText" ? `<textarea placeholder="一行一項，例如：&#10;技協 1 段&#10;開會 1 段">', 'const html = isTa ? `<textarea placeholder="${taPh}">'),
    ('          else if (k.startsWith("rate:")) { setRate(c, rec, k.slice(5), n); saveRec(c); }\n          render();', '          else if (k.startsWith("rate:")) { setRate(c, rec, k.slice(5), n); saveRec(c); }\n          else if (k.startsWith("crewpre:")) { rec.pre = rec.pre || {}; if (raw) rec.pre[k.slice(8)] = raw; else delete rec.pre[k.slice(8)]; saveRec(c); }\n          render();'),
    ('["#punchView .card.rates", "Crew 時段費", "點名字填他一段多少錢；', '["#punchView .card.rates", "Crew 時段費 / 前置時段", "點名字填他一段多少錢，下面一列可以填他的前置內容（例如：鋼索前置_1段）；'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-21 Crew 前置：預設只在名字那列多顯示「前置 N 段」，點開名字才出現前置內容輸入框
for _a, _b in [
    ('const pt = (rec.pre || {})[n], ps = preSeg(pt); return peRow("rate:" + n, esc(n), rec.rates[n] ? "$" + money(rec.rates[n]) : "", last ? "上次 " + last : "") + peRow("crewpre:" + n, "\u3000前置內容", pt ? esc(pt).replace(/\\n/g, "<br>") + (ps ? `<br><small>共 ${fmtSeg(ps)} 段</small>` : "") : "", "例如 鋼索前置_1段"); }).join("")', 'const ps = preSeg((rec.pre || {})[n]); return peRow("rate:" + n, esc(n), (rec.rates[n] ? "$" + money(rec.rates[n]) : "") + (ps ? `<small style="margin-left:${rec.rates[n] ? 8 : 0}px;opacity:.75">前置 ${fmtSeg(ps)} 段</small>` : ""), last ? "上次 " + last : ""); }).join("")'),
    ('點名字填他一段多少錢，下面一列可以填他的前置內容（例如：鋼索前置_1段）；', '點名字填他一段多少錢，也可以填他的前置內容（例如：鋼索前置_1段）；'),
    ('前置內容一行一項，段數寫在後面（例如：鋼索前置_1段），會自動加進他的時段數。', '點開名字可以填前置內容，一行一項，段數寫在後面（例如：鋼索前置_1段），會自動加進他的時段數。'),
    (' : k.startsWith("crewpre:") ? (rec.pre || {})[k.slice(8)] : "";', ' : "";'),
    (', isNum = k !== "prepText" && k !== "tdName" && !k.startsWith("crewpre:"), isTa = k === "prepText" || k.startsWith("crewpre:"), taPh = k.startsWith("crewpre:") ? "一行一項，段數寫在後面，例如：&#10;鋼索前置_1段&#10;繩子裁切_0.5段" : "一行一項，例如：&#10;技協 1 段&#10;開會 1 段";', ', isNum = k !== "prepText" && k !== "tdName";'),
    ('if (k !== "rateAll") {   // 2026-12-07', 'if (k !== "rateAll" && !k.startsWith("rate:")) {   // 2026-12-07'),
    ('const html = isTa ? `<textarea placeholder="${taPh}">', 'const html = k === "prepText" ? `<textarea placeholder="一行一項，例如：&#10;技協 1 段&#10;開會 1 段">'),
    ('          else if (k.startsWith("rate:")) { setRate(c, rec, k.slice(5), n); saveRec(c); }\n          else if (k.startsWith("crewpre:")) { rec.pre = rec.pre || {}; if (raw) rec.pre[k.slice(8)] = raw; else delete rec.pre[k.slice(8)]; saveRec(c); }\n          render();', '          render();'),
    ('<div class="ie-in">${k === "prepText" ? `<textarea rows="3"', '<div class="ie-in">${k.startsWith("rate:") ? `<input inputmode="decimal" value="${esc(v ?? "")}" placeholder="${esc(ph(k))}" autocomplete="off"></div><div class="ie-in" style="margin-top:8px"><textarea rows="3" placeholder="前置內容（沒有就空白），一行一項，段數寫在後面，例如：&#10;鋼索前置_1段&#10;繩子裁切_0.5段">${esc((rec.pre || {})[k.slice(5)] || "")}</textarea>` : k === "prepText" ? `<textarea rows="3"'),
    ('        else if (k.startsWith("rate:")) { setRate(c, rec, k.slice(5), n); saveRec(c); }\n        render();\n      };', '        else if (k.startsWith("rate:")) { const nm = k.slice(5), ta = box.querySelector("textarea"), tx = ta ? ta.value.trim() : ""; setRate(c, rec, nm, n); rec.pre = rec.pre || {}; if (tx) rec.pre[nm] = tx; else delete rec.pre[nm]; saveRec(c); }\n        render();\n      };'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-21 Crew 時段費卡片：拿掉「全部套用」和底下說明；輸入格前加小標題（時段費、前置）
for _a, _b in [
    ('        ${names.length ? peRow("rateAll", "全部套用", "", "一次填給還沒填的人") : ""}\n', ''),
    ('</div><div class="note">填好的時段費也會記在這個人的 Crew 資料裡，下次會提示「上次」多少。點開名字可以填前置內容，一行一項，段數寫在後面（例如：鋼索前置_1段），會自動加進他的時段數。</div></div>', '</div></div>'),
    ('<div class="ie-in">${k.startsWith("rate:") ? `<input inputmode="decimal"', '<div class="ie-in">${k.startsWith("rate:") ? `<div style="font-size:12px;color:var(--muted);margin:0 0 4px 2px">時段費</div><input inputmode="decimal"'),
    ('</div><div class="ie-in" style="margin-top:8px"><textarea rows="3" placeholder="前置內容', '</div><div class="ie-in" style="margin-top:10px"><div style="font-size:12px;color:var(--muted);margin:0 0 4px 2px">前置</div><textarea rows="3" placeholder="前置內容'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-21 Crew 前置輸入格：標題改「前置內容」、提示文字改版
for _a, _b in [
    ('margin:0 0 4px 2px">前置</div><textarea rows="3" placeholder="前置內容（沒有就空白），一行一項，段數寫在後面，例如：&#10;鋼索前置_1段&#10;繩子裁切_0.5段">', 'margin:0 0 4px 2px">前置內容</div><textarea rows="4" placeholder="如果有前置，一行一項填寫：&#10;鋼索前置_1段&#10;繩子裁切_0.5段">'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-21 Crew 名字列「前置 N 段」與時段費的間距拉大
for _a, _b in [
    ('margin-left:${rec.rates[n] ? 8 : 0}px', 'margin-left:${rec.rates[n] ? 18 : 0}px'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-27 演後收拾：12-13、17-18 各 +0.25 段（不算誤餐）
for _a, _b in [
    ('function segments(tin, tout, lunch, dinner, adj) {', 'function segments(tin, tout, lunch, dinner, adj, wrap) {'),
    ('return s + (lunch || 0) + (dinner || 0);', 'return s + (lunch || 0) + (dinner || 0) + (wrap || 0);'),
    ('const o = { tin: "", tout: "", lunch: null, dinner: null, adj: null, note };', 'const o = { tin: "", tout: "", lunch: null, dinner: null, wl: null, wd: null, adj: null, note };'),
    ('          else if ((m = t.match(/^段([\\d.]+)$/))) o.adj = +m[1];\n', '          else if ((m = t.match(/^段([\\d.]+)$/))) o.adj = +m[1];\n          else if ((m = t.match(/^收午([\\d.]+)$/))) o.wl = +m[1];\n          else if ((m = t.match(/^收晚([\\d.]+)$/))) o.wd = +m[1];\n'),
    ('cur.lunch = cur.lunch || 0; cur.dinner = cur.dinner || 0;', 'cur.lunch = cur.lunch || 0; cur.dinner = cur.dinner || 0; cur.wl = cur.wl || 0; cur.wd = cur.wd || 0;'),
    ('      if (d.dinner) t.push("晚" + d.dinner);\n', '      if (d.dinner) t.push("晚" + d.dinner);\n      if (d.wl) t.push("收午" + d.wl);\n      if (d.wd) t.push("收晚" + d.wd);\n'),
    ('        if (p.dinner !== null) s.push("晚" + p.dinner);\n', '        if (p.dinner !== null) s.push("晚" + p.dinner);\n        if (p.wl != null) s.push("收午" + p.wl);\n        if (p.wd != null) s.push("收晚" + p.wd);\n'),
    ('const custom = p && (p.tin || p.tout || p.lunch !== null || p.dinner !== null);\n', 'const wl = p && p.wl != null ? p.wl : (sl && !hasE ? 0 : d.wl || 0);\n    const wd = p && p.wd != null ? p.wd : (sl && !hasA ? 0 : d.wd || 0);\n    const custom = p && (p.tin || p.tout || p.lunch !== null || p.dinner !== null || p.wl != null || p.wd != null);\n'),
    ('return { tin, tout, lunch, dinner, adj, note: p && p.note ? [p.note] : [], seg: segments(tin, tout, lunch, dinner, adj), ex: !!p };', 'return { tin, tout, lunch, dinner, wl, wd, adj, note: p && p.note ? [p.note] : [], seg: segments(tin, tout, lunch, dinner, adj, wl + wd), ex: !!p };'),
    (': segments(d.tin, d.tout, d.lunch, d.dinner, d.adj);', ': segments(d.tin, d.tout, d.lunch, d.dinner, d.adj, (d.wl || 0) + (d.wd || 0));'),
    ('let wantToday = true, scrollTimer = 0,', 'const WRAPS = [["wl", "12-13"], ["wd", "17-18"]];\n  const wrapSum = (x) => (x.wl || 0) + (x.wd || 0);\n  let wantToday = true, scrollTimer = 0,'),
    ('const custom = p && (p.tin || p.tout || p.lunch !== null || p.dinner !== null || p.adj !== null);', 'const custom = p && (p.tin || p.tout || p.lunch !== null || p.dinner !== null || p.wl != null || p.wd != null || p.adj !== null);'),
    ('d.dinner ? `晚+${d.dinner}` : "", lateSeg', 'd.dinner ? `晚+${d.dinner}` : "", wrapSum(d) ? `收拾+${wrapSum(d)}` : "", lateSeg'),
    ('${mealSeg("晚", d.dinner, "md", false)}\n', '${mealSeg("晚", d.dinner, "md", false)}\n        <div class="meal wrapup"><span style="width:auto">演後收拾</span><div class="segc">${WRAPS.map(([k, l]) => `<button class="wr ${d[k] ? "on" : ""}" data-k="${k}">${l}<i>+0.25</i></button>`).join("")}</div></div>\n'),
    ('      const adj = el.querySelector(".adj"); if (adj)', '      el.querySelectorAll(".wr").forEach(b => b.onclick = () => { keepOpen(); const from = totalSeg(); d[b.dataset.k] = d[b.dataset.k] ? 0 : 0.25; saveRec(c); render(); extra(d, i, from); });\n      const adj = el.querySelector(".adj"); if (adj)'),
    ('Object.assign(d, { off: false, tin: "", tout: "", slot: "", lunch: 0, dinner: 0, adj: null, note: "", people: [] });', 'Object.assign(d, { off: false, tin: "", tout: "", slot: "", lunch: 0, dinner: 0, wl: 0, wd: 0, adj: null, note: "", people: [] });'),
    ('if (d.off) Object.assign(d, { tin: "", tout: "", slot: "", lunch: 0, dinner: 0, adj: null });', 'if (d.off) Object.assign(d, { tin: "", tout: "", slot: "", lunch: 0, dinner: 0, wl: 0, wd: 0, adj: null });'),
    ('let lunch = cur.lunch, dinner = cur.dinner;\n', 'let lunch = cur.lunch, dinner = cur.dinner;\n    const wrap = { wl: cur.wl ?? null, wd: cur.wd ?? null };\n'),
    ('${mealSeg("晚", dinner, "ed", true)}</div>', '${mealSeg("晚", dinner, "ed", true)}${WRAPS.map(([k, l]) => `<div class="meal"><span style="width:auto">收拾 ${l}</span><div class="segc">${[[null, "同你"], [0, "無"], [0.25, "有"]].map(([v, t]) => `<button class="e${k} ${wrap[k] === v ? "on" : ""}" data-v="${v === null ? "" : v}">${t}${v ? "<i>+0.25</i>" : ""}</button>`).join("")}</div></div>`).join("")}</div>'),
    ('pick("el", v => lunch = v); pick("ed", v => dinner = v);', 'pick("el", v => lunch = v); pick("ed", v => dinner = v);\n    pick("ewl", v => wrap.wl = v); pick("ewd", v => wrap.wd = v);'),
    ('lunch, dinner, absent: $("eAbs").checked,', 'lunch, dinner, wl: wrap.wl, wd: wrap.wd, absent: $("eAbs").checked,'),
    ('p.lunch === null && p.dinner === null && p.adj === null && !p.note)', 'p.lunch === null && p.dinner === null && p.wl === null && p.wd === null && p.adj === null && !p.note)'),
    ('lunch: col.d.lunch, dinner: col.d.dinner, adj: col.d.adj,', 'lunch: col.d.lunch, dinner: col.d.dinner, wl: col.d.wl, wd: col.d.wd, adj: col.d.adj,'),
    ('mealText("晚", x.dinner, true), ls ? "超過2200" : ""]', 'mealText("晚", x.dinner, true), wrapSum(x) ? "演後收拾" : "", ls ? "超過2200" : ""]'),
    ('ls ? `超過22:00 +${fmtSeg(ls)}` : "",', 'wrapSum(x) ? `演後收拾 +${fmtSeg(wrapSum(x))}` : "", ls ? `超過22:00 +${fmtSeg(ls)}` : "",'),
    ('x.dinner ? mealText("晚", x.dinner) : "", lateSeg', 'x.dinner ? mealText("晚", x.dinner) : "", wrapSum(x) ? `演後收拾(${fmtSeg(wrapSum(x))}段)` : "", lateSeg'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-27 演後收拾：時段表預覽的補充文字
_a = 'if (x.adj !== null && x.adj !== undefined) t.push("手動");'
assert h.count(_a) == 1, _a
h = h.replace(_a, 'if ((x.wl || 0) + (x.wd || 0)) t.push(`收+${fmtSeg((x.wl || 0) + (x.wd || 0))}`);\n      ' + _a, 1)

# 2026-12-27 演出超時改成單選三格；標題「誤餐 / 超時 / 沒上班」
for _a, _b in [
    ('<summary>誤餐 / 沒上班${extra', '<summary>誤餐 / 超時 / 沒上班${extra'),
    ('<div class="meal wrapup"><span style="width:auto">演後收拾</span><div class="segc">${WRAPS.map(([k, l]) => `<button class="wr ${d[k] ? "on" : ""}" data-k="${k}">${l}<i>+0.25</i></button>`).join("")}</div></div>', '<div class="meal wrapup"><span>演出<br>超時</span><div class="segc">${[["", "沒超時"], ["wl", "12-13演後收拾<br>+0.25"], ["wd", "17-18演後收拾<br>+0.25"]].map(([k, l]) => `<button class="wr ${(k ? d[k] : !wrapSum(d)) ? "on" : ""}" data-k="${k}">${l}</button>`).join("")}</div></div>'),
    ('el.querySelectorAll(".wr").forEach(b => b.onclick = () => { keepOpen(); const from = totalSeg(); d[b.dataset.k] = d[b.dataset.k] ? 0 : 0.25; saveRec(c); render(); extra(d, i, from); });', 'el.querySelectorAll(".wr").forEach(b => b.onclick = () => { keepOpen(); const from = totalSeg(); d.wl = b.dataset.k === "wl" ? 0.25 : 0; d.wd = b.dataset.k === "wd" ? 0.25 : 0; saveRec(c); render(); extra(d, i, from); });'),
    ('${WRAPS.map(([k, l]) => `<div class="meal"><span style="width:auto">收拾 ${l}</span><div class="segc">${[[null, "同你"], [0, "無"], [0.25, "有"]].map(([v, t]) => `<button class="e${k} ${wrap[k] === v ? "on" : ""}" data-v="${v === null ? "" : v}">${t}${v ? "<i>+0.25</i>" : ""}</button>`).join("")}</div></div>`).join("")}', '<div class="meal wrapup"><span>演出<br>超時</span><div class="segc">${[["", "同你"], ["n", "沒超時"], ["wl", "12-13收拾<br>+0.25"], ["wd", "17-18收拾<br>+0.25"]].map(([k, l]) => `<button class="ewr ${k === (wrap.wl === null && wrap.wd === null ? "" : wrap.wl ? "wl" : wrap.wd ? "wd" : "n") ? "on" : ""}" data-v="${k}">${l}</button>`).join("")}</div></div>'),
    ('pick("ewl", v => wrap.wl = v); pick("ewd", v => wrap.wd = v);', 'sheet.querySelectorAll(".ewr").forEach(b => b.onclick = () => {\n      sheet.querySelectorAll(".ewr").forEach(x => x.classList.remove("on")); b.classList.add("on");\n      const k = b.dataset.v; wrap.wl = k ? (k === "wl" ? 0.25 : 0) : null; wrap.wd = k ? (k === "wd" ? 0.25 : 0) : null;\n    });'),
    ('.meal>span{font-size:12px;color:var(--muted);width:28px}', '.meal>span{font-size:12px;color:var(--muted);width:28px}\n  .meal.wrapup>span{line-height:1.4}'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-27 演後收拾併進午餐／晚餐那兩排，與誤餐擇一
for _a, _b in [
    ('const mealSeg = (key, val, cls, withInherit) => {\n    const opts = (withInherit ? [[null, "同你"]] : []).concat(MEAL_OPTS);\n    return `<div class="meal"><span>${key}餐</span><div class="segc">${opts.map(([v, l]) =>\n      `<button class="${cls} ${val === v ? "on" : ""}" data-v="${v === null ? "" : v}">${l.replace("未休滿", "未休滿<br>")}${v ? `<i>+${v}</i>` : ""}</button>`).join("")}</div></div>`;\n  };', 'const mealSeg = (key, val, cls, withInherit, wrap) => {\n    const opts = (withInherit ? [[null, "同你"]] : []).concat(MEAL_OPTS);\n    return `<div class="meal"><span>${key}餐</span><div class="segc">${opts.map(([v, l]) =>\n      `<button class="${cls} ${!wrap && val === v ? "on" : ""}" data-v="${v === null ? "" : v}">${l.replace("未休滿", "未休滿<br>")}${v ? `<i>+${v}</i>` : ""}</button>`).join("")}<button class="${cls} ${wrap ? "on" : ""}" data-v="w">演後收拾<br><i>+0.25</i></button></div></div>`;\n  };'),
    ('<summary>誤餐 / 超時 / 沒上班${extra', '<summary>誤餐 / 演後收拾 / 沒上班${extra'),
    ('${mealSeg("午", d.lunch, "ml", false)}${mealSeg("晚", d.dinner, "md", false)}', '${mealSeg("午", d.lunch, "ml", false, d.wl)}${mealSeg("晚", d.dinner, "md", false, d.wd)}'),
    ('\n        <div class="meal wrapup"><span>演出<br>超時</span><div class="segc">${[["", "沒超時"], ["wl", "12-13演後收拾<br>+0.25"], ["wd", "17-18演後收拾<br>+0.25"]].map(([k, l]) => `<button class="wr ${(k ? d[k] : !wrapSum(d)) ? "on" : ""}" data-k="${k}">${l}</button>`).join("")}</div></div>', ''),
    ('${mealSeg("午", lunch, "el", true)}${mealSeg("晚", dinner, "ed", true)}', '${mealSeg("午", lunch, "el", true, wrap.wl)}${mealSeg("晚", dinner, "ed", true, wrap.wd)}'),
    ('<div class="meal wrapup"><span>演出<br>超時</span><div class="segc">${[["", "同你"], ["n", "沒超時"], ["wl", "12-13收拾<br>+0.25"], ["wd", "17-18收拾<br>+0.25"]].map(([k, l]) => `<button class="ewr ${k === (wrap.wl === null && wrap.wd === null ? "" : wrap.wl ? "wl" : wrap.wd ? "wd" : "n") ? "on" : ""}" data-v="${k}">${l}</button>`).join("")}</div></div>', ''),
    ('\n    sheet.querySelectorAll(".ewr").forEach(b => b.onclick = () => {\n      sheet.querySelectorAll(".ewr").forEach(x => x.classList.remove("on")); b.classList.add("on");\n      const k = b.dataset.v; wrap.wl = k ? (k === "wl" ? 0.25 : 0) : null; wrap.wd = k ? (k === "wd" ? 0.25 : 0) : null;\n    });', ''),
    ('\n      el.querySelectorAll(".wr").forEach(b => b.onclick = () => { keepOpen(); const from = totalSeg(); d.wl = b.dataset.k === "wl" ? 0.25 : 0; d.wd = b.dataset.k === "wd" ? 0.25 : 0; saveRec(c); render(); extra(d, i, from); });', ''),
    ('d.lunch = +b.dataset.v; saveRec', 'const w = b.dataset.v === "w"; d.lunch = w ? 0 : +b.dataset.v; d.wl = w ? 0.25 : 0; saveRec'),
    ('d.dinner = +b.dataset.v; saveRec', 'const w = b.dataset.v === "w"; d.dinner = w ? 0 : +b.dataset.v; d.wd = w ? 0.25 : 0; saveRec'),
    ('set(b.dataset.v === "" ? null : +b.dataset.v);', 'set(b.dataset.v === "" ? null : b.dataset.v === "w" ? "w" : +b.dataset.v);'),
    ('pick("el", v => lunch = v); pick("ed", v => dinner = v);', 'pick("el", v => { wrap.wl = v === null ? null : v === "w" ? 0.25 : 0; lunch = v === "w" ? 0 : v; });\n    pick("ed", v => { wrap.wd = v === null ? null : v === "w" ? 0.25 : 0; dinner = v === "w" ? 0 : v; });'),
    ('const lunch = p && p.lunch !== null ? p.lunch :', 'let lunch = p && p.lunch !== null ? p.lunch :'),
    ('const dinner = p && p.dinner !== null ? p.dinner :', 'let dinner = p && p.dinner !== null ? p.dinner :'),
    ('const wl = p && p.wl != null ? p.wl : (sl && !hasE ? 0 : d.wl || 0);', 'const wl = p && p.wl != null ? p.wl : ((p && p.lunch !== null) || (sl && !hasE) ? 0 : d.wl || 0);'),
    ('const wd = p && p.wd != null ? p.wd : (sl && !hasA ? 0 : d.wd || 0);\n', 'const wd = p && p.wd != null ? p.wd : ((p && p.dinner !== null) || (sl && !hasA) ? 0 : d.wd || 0);\n    if (wl) lunch = 0;\n    if (wd) dinner = 0;\n'),
    ('cur.wl = cur.wl || 0; cur.wd = cur.wd || 0;', 'cur.wl = cur.wl || 0; cur.wd = cur.wd || 0; if (cur.wl) cur.lunch = 0; if (cur.wd) cur.dinner = 0;'),
    ('.meal.wrapup>span{line-height:1.4}', '#eMeals .segc i{display:block;margin:0}'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

_a = '#eMeals .segc i{display:block;margin:0}'
assert h.count(_a) == 1
h = h.replace(_a, '#eMeals .segc i{display:block;margin:0}\n  .day .meal button{white-space:nowrap} .day .meal button[data-v="0"]{flex:.6}', 1)

# 2026-12-27 午餐／晚餐那排：「休滿」放寬，未休滿兩格往右
_a, _b = '.day .meal button[data-v="0"]{flex:.6}', '.day .meal .segc button{flex:1 0 67px} .day .meal .segc button[data-v="0"],.day .meal .segc button[data-v="w"]{flex:0 1 57px}'
assert h.count(_a) == 1
h = h.replace(_a, _b, 1)

# 2026-12-27 午、晚的演後收拾一天只能選一個
for _a, _b in [
    ('d.wl = w ? 0.25 : 0; saveRec', 'd.wl = w ? 0.25 : 0; if (w) d.wd = 0; saveRec'),
    ('d.wd = w ? 0.25 : 0; saveRec', 'd.wd = w ? 0.25 : 0; if (w) d.wl = 0; saveRec'),
    ('if (cur.wl) cur.lunch = 0; if (cur.wd) cur.dinner = 0;', 'if (cur.wl && cur.wd) cur.wl = 0; if (cur.wl) cur.lunch = 0; if (cur.wd) cur.dinner = 0;'),
    ('    if (wl) lunch = 0;\n', '    if (wl && wd) { if (p && p.wl && !p.wd) wd = 0; else wl = 0; }\n    if (wl) lunch = 0;\n'),
    ('pick("el", v => { wrap.wl = v === null ? null : v === "w" ? 0.25 : 0; lunch = v === "w" ? 0 : v; });\n    pick("ed", v => { wrap.wd = v === null ? null : v === "w" ? 0.25 : 0; dinner = v === "w" ? 0 : v; });', 'const rest = (cls) => sheet.querySelectorAll("." + cls).forEach(x => x.classList.toggle("on", x.dataset.v === "0"));\n    pick("el", v => { wrap.wl = v === null ? null : v === "w" ? 0.25 : 0; lunch = v === "w" ? 0 : v; if (v === "w" && wrap.wd) { wrap.wd = 0; dinner = 0; rest("ed"); } });\n    pick("ed", v => { wrap.wd = v === null ? null : v === "w" ? 0.25 : 0; dinner = v === "w" ? 0 : v; if (v === "w" && wrap.wl) { wrap.wl = 0; lunch = 0; rest("el"); } });'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-27 結案慶祝改成：整檔最後一個空格填完就放（不管先後順序）
for _a, _b in [
    ('// 案子最後一天打卡完成：全螢幕慶祝（每個案子只放一次）', '// 整檔最後一個空格填完（不管先後順序）：全螢幕慶祝'),
    ('if (!wasEmpty || tdSeg(d) === null || d.off || d !== rec.days[rec.days.length - 1] || +d.date > +todayD() || !window.__tdh.energy) return;', 'const filled = (x) => x.off || tdSeg(x) !== null;\n        if (!wasEmpty || !filled(d) || !rec.days.every(filled) || +rec.days[rec.days.length - 1].date > +todayD() || !window.__tdh.energy) return;'),
    ('const done = rec.days.filter(x => x.stage !== "裝車" && tdSeg(x) !== null).length;', 'const done = rec.days.filter(x => x.stage !== "裝車" && !x.off && tdSeg(x) !== null).length;'),
    ('el.querySelector(".offbtn").onclick = () => { d.off = !d.off;', 'el.querySelector(".offbtn").onclick = () => { const empty = !d.off && tdSeg(d) === null; d.off = !d.off;'),
    ('wl: 0, wd: 0, adj: null }); saveRec(c); render(); };\n      if (d.off) return;', 'wl: 0, wd: 0, adj: null }); saveRec(c); render(); finale(d, empty); };\n      if (d.off) return;'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-27 打卡粒子動畫與結案慶祝開放所有人
for _a, _b in [
    ('      if (!T.isOwner || !(await T.isOwner())) return;\n      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;\n      play(day, from, to, level);', '      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;\n      play(day, from, to, level);'),
    ('      if (!T.isOwner || !(await T.isOwner())) return;\n      setTimeout(() => celebrate(info), 2600);', '      setTimeout(() => celebrate(info), 2600);'),
    ('// 測試期間：不限制只放一次，每次最後一天打卡完成都會放', '// 不限制只放一次：每次最後一個空格填完都會放'),
]:
    assert h.count(_a) == 1, _a[:70]
    h = h.replace(_a, _b, 1)

# 2026-12-27 截圖提示不自動消失，加「下次不再顯示」與右上角關閉
for _a, _b in [(' const hint = o.querySelector(".shot-hint"); setTimeout(() => hint.classList.add("gone"), 4500);', ''), ('    const hint = o.querySelector(".shot-hint"); setTimeout(() => hint.classList.add("gone"), 4000);\n', ''), ('    setTimeout(() => { const t = o.querySelector(".shot-hint"); if (t) t.classList.add("gone"); }, 4000);\n', '')]:
    assert h.count(_a) == 1, _a
    h = h.replace(_a, _b)
h += '<style>\n  .shot-hint{display:flex;flex-direction:column;align-items:center;gap:8px;border-radius:18px;padding:12px 16px 10px}\n  .shot-hint .sh-row{display:flex;align-items:center;gap:18px;font-size:14px;font-weight:600}\n  .shot-hint label{display:flex;align-items:center;gap:7px;padding:6px 0;cursor:pointer}\n  .shot-hint input{width:18px;height:18px;margin:0;accent-color:#7fb8a2}\n  .shot-hint{padding:14px 40px 8px 20px}\n  .shot-hint button{position:absolute;top:2px;right:2px;width:36px;height:36px;border:0;background:transparent;color:#fff;font:inherit;font-size:22px;font-weight:400;line-height:1;cursor:pointer}\n</style>\n<script>\n// 全螢幕截圖提示：不會自動消失，可按右上角 × 收起，也可勾「下次不再顯示」\n(() => {\n  const layer = document.getElementById("shotLayer"), KEY = "tdh.shothint.off";\n  if (!layer) return;\n  const off = () => { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } };\n  new MutationObserver(() => {\n    const h = layer.querySelector(".shot-hint:not([data-x])");\n    if (!h) return;\n    if (off()) return h.remove();\n    h.dataset.x = "1";\n    h.insertAdjacentHTML("beforeend", `<div class="sh-row"><label><input type="checkbox">下次不再顯示</label></div><button type="button" aria-label="關閉">×</button>`);\n    // 點提示本身不要連整個畫面一起關掉\n    ["click", "touchstart", "touchend"].forEach(t => h.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));\n    h.querySelector("input").onchange = (e) => { try { e.target.checked ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); } catch (er) {} };\n    h.querySelector("button").onclick = () => h.remove();\n  }).observe(layer, { childList: true });\n})();\n</script>\n'
