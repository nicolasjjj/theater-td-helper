// 劇場幫幫｜我的資料卡：填一次，之後每個製作的 Google 表單一鍵帶入
// 資料只存在這支手機（localStorage）和本人的 Google 雲端硬碟「劇場幫幫 / 我的資料」。
// 劇場幫幫的伺服器完全不經手；這些畫面也不會被使用分析記錄（ph-no-capture）。
(() => {
  const T = window.__tdh = window.__tdh || {};
  const KEY = "tdh.me";
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const toast = (m) => T.toast && T.toast(m);

  const DIET = ["葷食", "方便素", "鍋邊素", "海鮮素", "蛋奶素", "五辛素", "全素（嚴格素）"];
  const NOEAT = ["都吃", "牛", "豬", "羊", "海鮮", "辣", "牛奶", "咖啡因", "炸物"];
  // [key, 標籤, 類型, 說明, 選項]
  const SECTIONS = [
    ["基本資料", [
      ["name", "中文姓名", "text"],
      ["enName", "英文姓名", "text", "跟護照一樣的拼音，例如 CHU, Pei Tzu"],
      ["phone", "手機", "tel"],
      ["email", "電子郵件", "email"],
      ["birthday", "生日", "date", "勞保、意外險投保需要"],
      ["idNo", "身分證字號", "secret", "製作開勞務報酬單、投保需要。平常只顯示末四碼"],
    ]],
    ["地址", [
      ["regAddr", "戶籍地址", "text", "照身分證背面完整填寫，含郵遞區號"],
      ["mailAddr", "通訊地址", "text", "跟戶籍地址一樣就留空"],
    ]],
    ["匯款帳戶", [
      ["accName", "戶名", "text"],
      ["bankCode", "銀行代碼", "num", "三碼，例如 822"],
      ["bankName", "銀行名稱", "text", "例如 中國信託"],
      ["branch", "分行", "text", "例如 南京東路分行"],
      ["accNo", "帳號", "secret", "平常只顯示末五碼"],
    ]],
    ["飲食", [
      ["diet", "葷素", "select", "", DIET],
      ["noEat", "不吃的", "chips", "沒有不吃的就選「都吃」。有的話可以複選，也可以在下面自己加", NOEAT],
      ["allergy", "過敏或其他", "text", "沒有的話寫「無」。有的話例如：對花生過敏、不吃香菜"],
    ]],
    ["保險受益人", [
      ["benName", "姓名", "text", "意外險的受益人，請先徵得對方同意"],
      ["benRel", "關係", "text", "例如 母子、配偶"],
      ["benPhone", "電話", "tel"],
    ]],
    ["緊急聯絡人", [
      ["emName", "姓名", "text", "沒填的話，會先用保險受益人"],
      ["emRel", "關係", "text"],
      ["emPhone", "電話", "tel"],
    ]],
  ];
  const FILES = [["idFront", "身分證正面"], ["idBack", "身分證反面"], ["bankbook", "存摺封面"], ["passport", "護照", 1], ["photo", "個人照", 1]];   // 第三格 1＝選填
  const ALL = SECTIONS.flatMap(s => s[1]);

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } };
  const save = (me) => { me.updated = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(me)); } catch (e) {} };
  T.me = () => load();

  // ---------- 本人的 Google 雲端硬碟（劇場幫幫 / 我的資料） ----------
  const DRIVE = "https://www.googleapis.com/drive/v3/files";
  async function meFolder() { const G = T.google; return G.folder("我的資料", await G.rootFolder()); }
  async function findFile(name, dir) {
    const q = `name = '${name}' and '${dir}' in parents and trashed = false`;
    const r = await T.google.api(DRIVE + "?" + new URLSearchParams({ q, fields: "files(id,name,modifiedTime)", pageSize: "3" }));
    return (r.files || [])[0] || null;
  }
  async function upload(name, blob, dir, id) {
    const bd = "tdh" + Math.random().toString(36).slice(2), tok = await T.google.token();
    const meta = id ? { name } : { name, parents: [dir] };
    const body = new Blob([`--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${bd}\r\nContent-Type: ${blob.type || "application/octet-stream"}\r\n\r\n`, blob, `\r\n--${bd}--`]);
    const url = `https://www.googleapis.com/upload/drive/v3/files${id ? "/" + id : ""}?uploadType=multipart&fields=id`;
    const r = await fetch(url, { method: id ? "PATCH" : "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": `multipart/related; boundary=${bd}` }, body });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.id) throw new Error((j.error && j.error.message) || "存到雲端硬碟失敗");
    return j.id;
  }
  let backupT = null;
  function backupSoon(me) {
    clearTimeout(backupT);
    backupT = setTimeout(async () => {
      try {
        const dir = await meFolder();
        const f = me.driveId || (await findFile("我的資料卡.json", dir) || {}).id;
        const data = Object.assign({}, me); delete data.driveId;
        const id = await upload("我的資料卡.json", new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }), dir, f);
        if (id !== me.driveId) { const m = load() || me; m.driveId = id; localStorage.setItem(KEY, JSON.stringify(m)); }
      } catch (e) { toast("資料卡沒有備份到雲端硬碟：" + String(e.message || e).slice(0, 50)); }
    }, 800);
  }
  async function restore() {   // 換手機：從自己的雲端硬碟拿回來
    const dir = await meFolder();
    const f = await findFile("我的資料卡.json", dir);
    if (!f) return null;
    const tok = await T.google.token();
    const r = await fetch(`${DRIVE}/${f.id}?alt=media`, { headers: { Authorization: "Bearer " + tok } });
    if (!r.ok) return null;
    const me = await r.json(); me.driveId = f.id; return me;
  }
  async function imgUrl(id) {
    const tok = await T.google.token();
    const r = await fetch(`${DRIVE}/${id}?alt=media`, { headers: { Authorization: "Bearer " + tok } });
    if (!r.ok) throw new Error("讀不到");
    return URL.createObjectURL(await r.blob());
  }
  function shrink(file) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => { const k = Math.min(1, 2200 / Math.max(im.naturalWidth, im.naturalHeight)); const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); cv.toBlob(res, "image/jpeg", 0.9); };
      im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("這張照片打不開")); }; im.src = u;
    });
  }

  // ---------- 顯示 ----------
  const mask = (k, v) => {
    const s = String(v || "");
    if (k === "accNo") return s.length > 5 ? "•••• " + s.slice(-5) : s;
    return s.length > 4 ? s.slice(0, 1) + "•••••" + s.slice(-4) : s;
  };
  const showOf = (f, v, reveal) => {
    const [k, , type] = f;
    if (k === "allergy" && (v === undefined || v === null || v === "")) return "無";
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) return `<i class="ph">${k === "mailAddr" ? "同戶籍地址" : "點一下填寫"}</i>`;
    if (type === "secret" && !reveal) return `<span class="me-mask">${esc(mask(k, v))}</span>`;
    if (type === "date") return esc(String(v).replace(/-/g, "/"));
    if (Array.isArray(v)) return esc(v.join("、"));
    if (type === "para") return esc(v).replace(/\n/g, "<br>");
    return esc(v);
  };
  function editorOf(f, v) {
    const [k, , type, , opts] = f;
    if (type === "select") return `<select data-v><option value="">（不選）</option>${opts.map(o => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
    if (type === "chips") {
      const cur = Array.isArray(v) ? v : [], extra = cur.filter(x => !opts.includes(x));
      return `<div class="me-chips" data-chips>${opts.concat(extra).map(o => `<button type="button" class="${cur.includes(o) ? "on" : ""}" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>${k === "noEat" ? `<input data-add placeholder="其他（打完按好）" autocomplete="off">` : ""}`;
    }
    if (type === "para") return `<textarea data-v rows="5">${esc(v || "")}</textarea>`;
    const it = { date: 'type="date"', tel: 'type="tel" inputmode="tel"', email: 'type="email" inputmode="email" autocapitalize="off"', num: 'inputmode="numeric"', secret: 'autocomplete="off" autocapitalize="characters"' }[type] || 'autocomplete="off"';
    return `<input data-v ${it} value="${esc(v || (k === "allergy" ? "無" : ""))}">`;
  }

  const css = document.createElement("style");
  css.textContent = `
  .me-ban{display:flex;gap:10px;align-items:flex-start;background:var(--tdh-tip-bg,#eef4ef);border:1px solid var(--tdh-tip-bd,#cfe0d4);color:var(--tdh-tip-ink,var(--ink));border-radius:14px;padding:11px 13px;font-size:13px;line-height:1.65;margin-bottom:12px}
  .me-ban svg{flex:0 0 auto;margin-top:2px}
  .me-prog{font-size:12.5px;color:var(--muted);margin:0 2px 10px}
  .me-sec{background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:4px 14px 4px;margin-bottom:12px}
  .me-sec h2{font-size:14px;font-weight:700;margin:10px 0 2px;color:var(--accent);display:flex;align-items:center;gap:6px}
  .me-sec .mg-kvs .kv>span{flex:0 0 82px;display:flex;align-items:center}
  .me-sec .mg-kvs .kv>b{word-break:break-all}
  .me-mask{letter-spacing:.04em}
  .me-eye{border:0;background:transparent;color:var(--accent);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;padding:2px 6px;margin-left:auto}
  .me-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
  .me-chips button{border:1.5px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:6px 12px;font:inherit;font-size:14px;cursor:pointer}
  .me-chips button.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff);font-weight:700}
  .ie-in textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 12px;border-radius:10px;border:1.5px solid var(--accent);background:var(--bg);color:var(--ink);resize:vertical}
  .me-files{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:8px 0 12px}
  .me-file{position:relative;border:1.5px dashed var(--line);border-radius:10px;aspect-ratio:3/2.2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:12px;color:var(--muted);cursor:pointer;overflow:hidden;background:var(--bg);text-align:center;padding:4px}
  .me-file.has{border-style:solid;color:var(--ink)}
  .me-file img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(6px);opacity:.55}
  .me-file span{position:relative;font-weight:700}.me-file small{position:relative;font-size:10.5px}
  .me-file input{display:none}
  .me-file em{position:absolute;top:4px;right:5px;font-style:normal;font-size:10px;font-weight:700;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:0 5px;background:var(--card)}
  .me-note{font-size:12px;color:var(--muted);line-height:1.6;margin:-4px 0 10px}
  .me-del{display:block;width:100%;margin:20px 0 6px;border:0;border-radius:14px;padding:13px;font:inherit;font-size:15px;font-weight:700;background:transparent;color:#b3261e;cursor:pointer}
  .me-intro h2{font-size:17px;margin:4px 0 10px}.me-intro li{font-size:14px;line-height:1.75;margin-bottom:6px}
  .me-intro ul{padding-left:20px;margin:0 0 14px}
  .me-go{display:block;width:100%;border:0;border-radius:14px;padding:14px;font:inherit;font-size:16px;font-weight:700;background:var(--accent);color:var(--accent-ink,#fff);cursor:pointer;margin-top:6px}
  .me-go.ghost{background:transparent;color:var(--ink);border:1.5px solid var(--line)}`;
  document.head.appendChild(css);

  const LOCK = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>`;
  const PRIVACY_LINE = "這張資料卡只存在你的手機和你自己的 Google 雲端硬碟（劇場幫幫 / 我的資料）。劇場幫幫的伺服器不會收到、也不會保存；技術頭和開發者都看不到。";

  function shell(title, inner) {
    const ov = document.createElement("div"); ov.className = "tdh-ov ph-no-capture me-ov";
    ov.innerHTML = `<div class="tdh-in"><div class="tdh-head"><button class="tdh-back" data-close aria-label="返回"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><h1>${title}</h1></div><div class="me-body">${inner}</div></div>`;
    document.body.appendChild(ov);
    ov.querySelector("[data-close]").onclick = () => ov.remove();
    return ov;
  }

  // 第一次：先講清楚資料怎麼存，再開始填
  function intro(onGo) {
    const ov = shell("我的資料卡", `<div class="me-intro"><div class="me-ban">${LOCK}<div>${PRIVACY_LINE}</div></div>
      <h2>填一次，以後每個製作的表單一鍵帶入</h2>
      <ul>
        <li>製作寄來 Google 表單時，劇場幫幫會把這張卡的資料<b>先填進表單</b>，你檢查後自己按送出。</li>
        <li>身分證字號、帳號這類資料，平常只顯示末幾碼，點「顯示」才看得到完整內容。</li>
        <li>證件、存摺的照片不存在資料卡，製作表單要上傳時，每次在表單裡自己上傳。</li>
        <li>換手機時，用同一個 Google 帳號登入，資料卡會從你的雲端硬碟回來。</li>
        <li>隨時可以在最下面「刪除我的資料卡」，手機和雲端硬碟裡的都會一起刪掉。</li>
        <li>保險受益人是另一個人的資料，填之前請先徵得對方同意。</li>
      </ul>
      <button class="me-go" data-go>我了解了，開始填</button><button class="me-go ghost" data-close2>先不要</button></div>`);
    ov.querySelector("[data-go]").onclick = () => { ov.remove(); onGo(); };
    ov.querySelector("[data-close2]").onclick = () => ov.remove();
  }

  async function open() {
    let me = load();
    if (!me) {
      try { const r = T.cfg && T.cfg.mode === "google" ? await restore() : null; if (r) { save(r); me = r; toast("已從你的雲端硬碟拿回資料卡"); } } catch (e) {}
    }
    if (!me || !me.agreed) { intro(() => { const m = me || {}; m.agreed = Date.now(); if (!m.name && T.cfg && T.cfg.tdName) m.name = T.cfg.tdName; save(m); render(); }); return; }
    render();
  }

  function render() {
    const me = load() || {};
    const filled = ALL.filter(f => { const v = me[f[0]]; return !(v === undefined || v === "" || (Array.isArray(v) && !v.length)); }).length;
    const ov = document.querySelector(".me-ov") || shell("我的資料卡", "");
    ov.querySelector("h1").textContent = "我的資料卡";
    const body = ov.querySelector(".me-body");
    body.innerHTML = `<div class="me-ban">${LOCK}<div>${PRIVACY_LINE}</div></div>
      <div class="me-prog">已填 ${filled} / ${ALL.length} 項・點一下欄位就能修改</div>
      ${SECTIONS.map(([sec, fs]) => `<div class="me-sec"><h2>${sec}${fs.some(f => f[2] === "secret") ? `<button type="button" class="me-eye" data-eye>${body.dataset.reveal === sec ? "隱藏" : "顯示"}</button>` : ""}</h2><div class="mg-kvs">${fs.map(f => `<div class="kv ie" data-ie="${f[0]}"><span>${f[1]}${f[3] ? (T.help ? T.help(f[3]) : "") : ""}</span><b>${showOf(f, me[f[0]], body.dataset.reveal === sec)}</b><em class="pen"></em></div><div class="ie-ed" data-ied="${f[0]}"><div></div></div>`).join("")}</div></div>`).join("")}
      <div class="me-sec"><h2>證件與存摺照片</h2><div class="me-note">資料卡不存照片。製作表單要上傳身分證、存摺時，請每次在表單裡自己上傳：Google 表單不讓別人代填上傳題，這樣也比較能保護大家的資料。</div></div>
      <button class="me-del" data-del>刪除我的資料卡</button>`;
    body.querySelectorAll("[data-eye]").forEach(b => b.onclick = (e) => { e.stopPropagation(); const sec = b.closest(".me-sec").querySelector("h2").firstChild.textContent; body.dataset.reveal = body.dataset.reveal === sec ? "" : sec; render(); });
    bindRows(body);
    body.querySelector("[data-del]").onclick = delAll;
  }

  function bindRows(body) {
    const closeAll = () => body.querySelectorAll(".ie-ed.open").forEach(b => { b.classList.remove("open"); b.previousElementSibling.classList.remove("on"); setTimeout(() => { if (!b.classList.contains("open")) b.firstElementChild.innerHTML = ""; }, 300); });
    body.querySelectorAll(".kv.ie").forEach(row => row.onclick = (e) => {
      if (e.target.closest(".tdh-q")) return;
      if (T.inl.handled(row, e)) return;
      const k = row.dataset.ie, f = ALL.find(x => x[0] === k), box = body.querySelector(`[data-ied="${k}"]`), me = load() || {};
      if (box.classList.contains("open")) { closeAll(); return; }
      closeAll();
      if (f[2] !== "chips") {   // 2026-12-07：單一欄位直接在原位輸入（多選的還是展開）
        const e0 = editorOf(f, me[k]);
        T.inl.open(row, e0, (raw) => {
          const m = load() || {}; let v = raw.trim(); if (f[2] === "secret" || k === "enName") v = v.toUpperCase();
          if (k === "idNo" && v && !/^[A-Z][0-9]{9}$|^[A-Z][A-D8-9][0-9]{8}$/.test(v)) { if (T.toast) T.toast("身分證字號格式看起來不對（1 個英文字母＋9 碼數字）"); return; }
          if (v === String(m[k] ?? "")) return;
          m[k] = v; save(m); backupSoon(m);
          const reveal = body.dataset.reveal === row.closest(".me-sec").querySelector("h2").firstChild.textContent;
          row.querySelector("b").innerHTML = showOf(f, v, reveal);
          const n = ALL.filter(x => { const y = m[x[0]]; return !(y === undefined || y === "" || (Array.isArray(y) && !y.length)); }).length;
          const pg = body.querySelector(".me-prog"); if (pg) pg.textContent = `已填 ${n} / ${ALL.length} 項・點一下欄位就能修改`;
        });
        return;
      }
      box.firstElementChild.innerHTML = `<div class="ie-in">${editorOf(f, me[k])}</div><div class="ie-err"></div><div class="ie-btns"><button type="button" data-x>取消</button><button type="button" class="pri" data-ok>好</button></div>`;
      row.classList.add("on"); requestAnimationFrame(() => box.classList.add("open"));
      const chips = box.querySelector("[data-chips]");
      if (chips) {
        // 「都吃」跟其他不吃的互斥
        const tog = (b) => { b.classList.toggle("on"); if (!b.classList.contains("on")) return; chips.querySelectorAll("button").forEach(x => { if (x !== b && (b.dataset.o === "都吃" || x.dataset.o === "都吃")) x.classList.remove("on"); }); };
        chips.querySelectorAll("button").forEach(b => b.onclick = () => tog(b));
        const add = box.querySelector("[data-add]");
        if (add) add.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing && add.value.trim()) { ev.preventDefault(); const b = document.createElement("button"); b.type = "button"; b.dataset.o = b.textContent = add.value.trim(); b.onclick = () => tog(b); chips.appendChild(b); tog(b); add.value = ""; } });
      }
      const inp = box.querySelector("[data-v]");
      if (inp && inp.tagName !== "SELECT" && inp.type !== "date") setTimeout(() => { inp.focus(); try { if (inp.value === "無") inp.select(); else inp.setSelectionRange(inp.value.length, inp.value.length); } catch (x) {} }, 280);
      box.querySelector("[data-x]").onclick = closeAll;
      const ok = () => {
        const m = load() || {};
        let v;
        if (chips) { const add = box.querySelector("[data-add]"); v = [...chips.querySelectorAll("button.on")].map(b => b.dataset.o); if (add && add.value.trim()) v.push(add.value.trim()); if (v.length > 1) v = v.filter(x => x !== "都吃"); }
        else { v = inp.value.trim(); if (f[2] === "secret" || k === "enName") v = v.toUpperCase(); if (k === "idNo" && v && !/^[A-Z][0-9]{9}$|^[A-Z][A-D8-9][0-9]{8}$/.test(v)) { box.querySelector(".ie-err").textContent = "身分證字號格式看起來不對（1 個英文字母＋9 碼數字）"; return; } }
        m[k] = v; save(m); backupSoon(m);
        const reveal = body.dataset.reveal === row.closest(".me-sec").querySelector("h2").firstChild.textContent;
        row.querySelector("b").innerHTML = showOf(f, v, reveal); closeAll();
        const n = ALL.filter(x => { const y = m[x[0]]; return !(y === undefined || y === "" || (Array.isArray(y) && !y.length)); }).length;
        const pg = body.querySelector(".me-prog"); if (pg) pg.textContent = `已填 ${n} / ${ALL.length} 項・點一下欄位就能修改`;
      };
      box.querySelector("[data-ok]").onclick = ok;
      if (inp && inp.tagName === "INPUT") inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) ok(); });
    });
  }

  function bindFiles(body, me) {
    body.querySelectorAll(".me-file").forEach(el => {
      const k = el.dataset.f, id = me.files && me.files[k];
      if (id) imgUrl(id).then(u => { const im = el.querySelector("img"); if (im) im.src = u; }).catch(() => {});
      el.querySelector("input").onchange = async (e) => {
        const f = e.target.files[0]; e.target.value = ""; if (!f) return;
        const lb = (FILES.find(x => x[0] === k) || [])[1];
        el.querySelector("small").textContent = "上傳中…";
        try {
          const blob = await shrink(f), dir = await meFolder(), m = load() || {};
          m.files = m.files || {};
          m.files[k] = await upload(`${lb}.jpg`, blob, dir, m.files[k] || null);
          save(m); backupSoon(m); toast(`${lb}已存到你的雲端硬碟`); render();
        } catch (x) { el.querySelector("small").textContent = "沒有存成功"; toast(String(x.message || x)); }
      };
    });
  }

  async function delAll() {
    if (!confirm("確定刪除資料卡？\n這支手機上的資料，和你雲端硬碟「劇場幫幫 / 我的資料」裡的資料卡都會刪除，沒辦法復原。")) return;
    const me = load() || {};
    try {
      if (T.cfg && T.cfg.mode === "google") {
        const ids = [me.driveId, ...Object.values(me.files || {})].filter(Boolean);
        try { const dir = await meFolder(); const f = await findFile("我的資料卡.json", dir); if (f && !ids.includes(f.id)) ids.push(f.id); } catch (e) {}
        for (const id of ids) { try { await T.google.api(`${DRIVE}/${id}`, { method: "DELETE" }); } catch (e) {} }
      }
    } finally {
      localStorage.removeItem(KEY);
      const ov = document.querySelector(".me-ov"); if (ov) ov.remove();
      toast("資料卡已刪除");
    }
  }

  T.profile = { open, load, FIELDS: ALL, FILES, DIET };
})();
