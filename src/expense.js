// 劇場幫幫｜支出明細：拍發票／收據 → 讀 QR code（電子發票）或交給 AI 辨識 → 可編輯的卡片 → 存進案子
// 存在案子的「支出」欄位（JSON 陣列）；照片存到「劇場幫幫 / 案名 / 支出單據」；
// 已經建好時段表試算表的話，同步改寫「支出明細表」分頁（依日期由舊到新）。
(() => {
  const T = window.__tdh;
  const TYPES = ["電子發票證明聯", "三聯式發票", "收銀機發票", "免用統一發票收據", "電子發票（QR 圖片）", "電子發票（文字表格）", "高鐵車票"];
  const EXP_TAB = "支出明細表";
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const idOf = (u) => { const m = String(u || "").replace(/-/g, "").match(/[0-9a-f]{32}/i); return m ? m[0].toLowerCase() : String(u || ""); };
  const money = (n) => Math.round(+n || 0).toLocaleString("en-US");
  const rid = () => Math.random().toString(36).slice(2, 10);
  const toast = (m) => T.toast && T.toast(m);

  // ---------- 誰可以用（先只開放給冠佑：Cloudflare 的 RECEIPT_USERS） ----------
  let allowP = null;
  T.expenseAllowed = () => allowP || (allowP = (async () => {
    try {
      if (!T.cfg || T.cfg.mode !== "google" || !T.google) return { ok: false };
      const tok = await T.google.session();
      const r = await fetch("/api/receipt/check", { headers: { Authorization: "Bearer " + tok } });
      return r.ok ? await r.json() : { ok: false };
    } catch (e) { return { ok: false }; }
  })());
  // 上次確認過有開放：一打開就先當作有（問人進度、支出不用等網路），背景再確認一次
  const EXK = () => "tdh.expOn:" + ((T.cfg && T.cfg.cloud) || "");
  try { if (T.cfg && T.cfg.mode === "google" && localStorage.getItem(EXK()) === "1") T.expOn = true; } catch (e) {}
  document.addEventListener("DOMContentLoaded", () => setTimeout(() => T.expenseAllowed().then(a => {
    try { if (a.ok) localStorage.setItem(EXK(), "1"); else localStorage.removeItem(EXK()); } catch (e) {}
    if (!a.ok) { T.expOn = false; return; }
    const was = T.expOn; T.expOn = true;
    if (!was) document.dispatchEvent(new CustomEvent("tdh:exp"));
    // 結案頁已經畫好了：重畫一次，讓「支出」分頁出現
    if (document.querySelector('#punchView .ptabs button[data-t="sheet"]') && !document.querySelector('#punchView .ptabs button[data-t="exp"]')) { const b = document.querySelector("#punchView .ptabs button.on"); if (b) b.click(); }
  }), 1500));

  // ---------- 資料 ----------
  async function recOf(caseId) {
    const rows = await T.store().list("cases");
    return rows.find(r => idOf(r.id) === idOf(caseId)) || null;
  }
  const parse = (r) => { try { const a = JSON.parse((r && r["支出"]) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const sorted = (a) => a.slice().sort((x, y) => String(x.date || "9999").localeCompare(String(y.date || "9999")) || (x.at || 0) - (y.at || 0));
  async function listFor(caseId) { return sorted(parse(await recOf(caseId))); }
  async function saveList(caseId, list) {
    await T.store().update("cases", idOf(caseId), { "支出": list.length ? JSON.stringify(sorted(list)) : "" });
  }

  // 2026-12-21：所有單據照片／發票所在的雲端硬碟資料夾連結（有單據才建、才附）
  async function dirUrl(caseTitle) {
    try {
      const G = T.google, root = await G.rootFolder();
      const nm = String(caseTitle || "案子").replace(/[\\/]/g, "／").trim() || "案子";
      return "https://drive.google.com/drive/folders/" + await G.folder("支出單據", await G.folder(nm, root));
    } catch (e) { return ""; }
  }
  // ---------- 試算表的「支出明細表」每一列 ----------
  const q = (s) => String(s).replace(/"/g, '""');
  function sheetRow(x) {
    const d = x.date ? x.date.replace(/-/g, "/") : "";
    const note = String(x.note || "");
    const nt = x.mail && x.photo ? (note ? note + " " : "") + x.photo : note;   // 2026-12-21：備註不再放「單據照片」文字；只有 Gmail 下載的電子發票才附上雲端硬碟連結
    return ["", d, x.vendor || "", x.content || "", x.type || "", x.number || "", x.amount === "" || x.amount === null || x.amount === undefined ? "" : +x.amount, nt];
  }
  const sheetIdOf = (u) => { const m = String(u || "").match(/spreadsheets\/d\/([\w-]{20,})/); return m ? m[1] : (/^[\w-]{20,}$/.test(String(u || "")) ? String(u) : ""); };
  // 已經建好的時段表：改寫支出明細表（格子不夠就在總計前面插入列，總計公式會自動跟著變）
  async function syncSheet(rec, list) {
    const sid = sheetIdOf(rec && rec["時段表試算表"]);
    if (!sid) return "none";
    const G = T.google, SS = `https://sheets.googleapis.com/v4/spreadsheets/${sid}`;
    const meta = await G.api(`${SS}?fields=sheets.properties(sheetId,title,gridProperties.rowCount)`);
    const tab = (meta.sheets || []).map(s => s.properties).find(p => p.title === EXP_TAB);
    if (!tab) return "none";
    const col = await G.api(`${SS}/values/${encodeURIComponent(`'${EXP_TAB}'!B1:B1000`)}`);
    const vals = (col.values || []).map(r => String((r || [])[0] || "").trim());
    const tot = vals.findIndex((v, i) => i >= 2 && v === "總計");
    if (tot < 0) return "none";
    let cap = tot - 2, totRow = tot + 1;   // totRow：總計在第幾列（1-based）
    const rows = sorted(list).map(sheetRow);
    if (rows.length > cap) {
      const add = rows.length - cap + 2;
      await G.api(`${SS}:batchUpdate`, { method: "POST", body: { requests: [{ insertDimension: { range: { sheetId: tab.sheetId, dimension: "ROWS", startIndex: tot - 1, endIndex: tot - 1 + add }, inheritFromBefore: true } }] } });
      cap += add; totRow += add;
    } else if (rows.length && cap > rows.length + 2) {   // 空白列只留比最後一筆多 2 列，多的刪掉
      const del = cap - rows.length - 2;
      await G.api(`${SS}:batchUpdate`, { method: "POST", body: { requests: [{ deleteDimension: { range: { sheetId: tab.sheetId, dimension: "ROWS", startIndex: 2 + rows.length + 2, endIndex: 2 + cap } } }] } });
      cap -= del; totRow -= del;
    }
    const blank = ["", "", "", "", "", "", "", ""];
    const data = Array.from({ length: cap }, (_, i) => (rows[i] || blank).slice(1));
    await G.api(`${SS}/values/${encodeURIComponent(`'${EXP_TAB}'!B3:H${2 + cap}`)}?valueInputOption=USER_ENTERED`, { method: "PUT", body: { values: data } });
    if (list.some(x => x.photo)) {   // 總計下面一行：單據資料夾連結
      const url = await dirUrl(rec && rec["案名"]);
      if (url) {
        const link = totRow + 1, rc = (tab.gridProperties || {}).rowCount || 0, rg = { sheetId: tab.sheetId, startRowIndex: link - 1, endRowIndex: link, startColumnIndex: 1, endColumnIndex: 8 };
        const rq = []; if (rc && rc < link) rq.push({ appendDimension: { sheetId: tab.sheetId, dimension: "ROWS", length: link - rc } });
        rq.push({ mergeCells: { range: rg, mergeType: "MERGE_ALL" } }, { repeatCell: { range: rg, cell: { userEnteredFormat: { horizontalAlignment: "LEFT", textFormat: { bold: false, fontSize: 10 } } }, fields: "userEnteredFormat(horizontalAlignment,textFormat)" } });
        await G.api(`${SS}:batchUpdate`, { method: "POST", body: { requests: rq } });
        await G.api(`${SS}:batchUpdate`, { method: "POST", body: { requests: [{ updateCells: { range: { sheetId: tab.sheetId, startRowIndex: link - 1, endRowIndex: link, startColumnIndex: 1, endColumnIndex: 2 }, fields: "userEnteredValue,textFormatRuns", rows: [{ values: [{ userEnteredValue: { stringValue: "單據連結：" + url }, textFormatRuns: [{ startIndex: 0, format: { fontSize: 10 } }, { startIndex: 5, format: { fontSize: 10, underline: true, link: { uri: url }, foregroundColorStyle: { rgbColor: { red: 0.07, green: 0.33, blue: 0.8 } } } }] }] }] } }] } });
      }
    }
    return "ok";
  }

  // ---------- 照片：縮小、轉成 base64、上傳到雲端硬碟 ----------
  function loadImg(file) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => res({ im, u }); im.onerror = () => rej(new Error("這張照片打不開")); im.src = u; });
  }
  function canvasOf(im, max) {
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); return cv;
  }
  const b64OfBlob = (blob) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1]); fr.readAsDataURL(blob); });
  const blobOf = (cv) => new Promise(res => cv.toBlob(res, "image/jpeg", 0.85));
  async function uploadPhoto(blob, name, caseTitle) {
    const G = T.google, root = await G.rootFolder();
    const nm = String(caseTitle || "案子").replace(/[\\/]/g, "／").trim() || "案子";
    const dir = await G.folder("支出單據", await G.folder(nm, root));
    const meta = { name, parents: [dir] };
    const bd = "tdh" + rid(), tok = await G.token();
    const body = new Blob([`--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${bd}\r\nContent-Type: ${blob.type || "application/octet-stream"}\r\n\r\n`, blob, `\r\n--${bd}--`]);
    const r = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": `multipart/related; boundary=${bd}` }, body });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.id) throw new Error((j.error && j.error.message) || "照片沒有上傳成功");
    return `https://drive.google.com/file/d/${j.id}/view`;
  }

  // ---------- 電子發票 QR code ----------
  let qrLib = null;
  const loadJsQR = () => window.jsQR ? Promise.resolve(window.jsQR) : (qrLib || (qrLib = new Promise((res) => {
    const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
    s.onload = () => res(window.jsQR || null); s.onerror = () => { qrLib = null; res(null); }; document.head.appendChild(s);
  })));
  async function readQRs(im) {
    const out = [];
    const add = (text, bytes) => { if (text && !out.some(o => o.text === text)) out.push({ text, bytes }); };
    if ("BarcodeDetector" in window) {
      try { const bd = new window.BarcodeDetector({ formats: ["qr_code"] }); (await bd.detect(im)).forEach(r => add(r.rawValue, null)); } catch (e) {}
    }
    if (out.length >= 2) return out;
    const jsQR = await loadJsQR(); if (!jsQR) return out;
    for (const max of [1400, 900, 2000]) {
      const cv = canvasOf(im, max), ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
      // 整張、左半、右半各找一次（證明聯有兩個 QR code）
      for (const [x, w] of [[0, W], [0, Math.ceil(W * 0.55)], [Math.floor(W * 0.45), W - Math.floor(W * 0.45)]]) {
        const d = ctx.getImageData(x, 0, w, H), r = jsQR(d.data, w, H, { inversionAttempts: "dontInvert" });
        if (r) add(r.data, r.binaryData);
      }
      if (out.length >= 2) break;
    }
    return out;
  }
  const decodeName = (bytes, enc, fallback) => {
    try { if (enc === "0" && bytes) return new TextDecoder("big5").decode(new Uint8Array(bytes)); } catch (e) {}
    return fallback;
  };
  // 左邊 QR：發票號碼(10) 民國日期(7) 隨機碼(4) 銷售額(8,16進位) 總計(8,16進位) 買方統編(8) 賣方統編(8) 加密(24) :自訂:品項數:總品項數:編碼:品名:數量:單價…
  function parseInvoice(qrs) {
    let L = null, R = null;
    for (const q0 of qrs) {
      if (/^[A-Z]{2}\d{8}\d{7}\d{4}[0-9A-Fa-f]{16}\d{16}/.test(q0.text)) L = q0;
      else if (/^\*\*/.test(q0.text)) R = q0;
    }
    if (!L) return null;
    const s = L.text, roc = s.slice(10, 17);
    const y = +roc.slice(0, 3) + 1911, date = `${y}-${roc.slice(3, 5)}-${roc.slice(5, 7)}`;
    const amount = parseInt(s.slice(29, 37), 16);
    const seller = s.slice(45, 53), buyer = s.slice(37, 45);
    let items = [];
    const tail = s.slice(77).split(":");
    const enc = tail[4] || "1";
    let rest = tail.slice(5);
    if (R) rest = rest.concat(R.text.replace(/^\*\*/, "").split(":"));
    if (enc === "2") rest = rest.map((v, i) => i % 3 === 0 ? (() => { try { return decodeURIComponent(escape(atob(v))); } catch (e) { return v; } })() : v);
    for (let i = 0; i + 2 < rest.length + 2; i += 3) { const n = String(rest[i] || "").trim(); if (n && !/^\d+(\.\d+)?$/.test(n)) items.push(n); }
    if (enc === "0" && L.bytes) {   // Big5：用原始位元組重新解一次品名
      const t = decodeName(L.bytes, "0", ""); if (t) { const p = t.slice(77).split(":").slice(5); items = []; for (let i = 0; i < p.length; i += 3) if (p[i] && !/^\d+(\.\d+)?$/.test(p[i])) items.push(p[i].trim()); }
    }
    return { number: s.slice(0, 10), date, amount: isNaN(amount) ? "" : amount, vendorId: seller, buyerId: /^0+$/.test(buyer) ? "" : buyer, content: [...new Set(items)].join("、").slice(0, 40) };
  }
  const VK = "tdh.vendors";
  const vendors = () => { try { return JSON.parse(localStorage.getItem(VK) || "{}"); } catch (e) { return {}; } };
  const rememberVendor = (id, name) => { if (!/^\d{8}$/.test(String(id || "")) || !name) return; const v = vendors(); v[id] = name; try { localStorage.setItem(VK, JSON.stringify(v)); } catch (e) {} };

  // ---------- AI 辨識 ----------
  async function askAI(mime, b64, qr) {
    const tok = await T.google.session();
    const r = await fetch("/api/receipt", { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ mime, data: b64, qr: qr || undefined }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.detail || j.error || ("AI " + r.status));
    return j.r || {};
  }

  // 一張單據：讀 QR → 不夠的交給 AI → 回傳卡片用的資料
  async function recognize(file, onStep) {
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
    const allow = await T.expenseAllowed();
    let blob, b64, mime, thumb = "", qr = null;
    if (isPdf) {
      blob = file; mime = "application/pdf"; b64 = await b64OfBlob(file);
    } else {
      onStep("讀取照片…");
      const { im, u } = await loadImg(file);
      thumb = u;
      onStep("找電子發票的 QR code…");
      try { qr = parseInvoice(await readQRs(im)); } catch (e) { qr = null; }
      const cv = canvasOf(im, 1800); blob = await blobOf(cv); mime = "image/jpeg"; b64 = await b64OfBlob(blob);
    }
    let x = { id: rid(), at: Date.now(), type: "", date: "", vendor: "", vendorId: "", content: "", number: "", amount: "", note: "", photo: "" };
    if (qr) {
      Object.assign(x, { type: "電子發票證明聯", date: qr.date, number: qr.number, amount: qr.amount, vendorId: qr.vendorId, content: qr.content });
      x.vendor = vendors()[qr.vendorId] || "";
    }
    const needAI = !qr || !x.vendor || !x.content;
    let aiErr = "";
    if (needAI && allow.ai) {
      onStep(qr ? "QR code 讀到了，請 AI 補上店名…" : "請 AI 讀這張單據…");
      try {
        const a = await askAI(mime, b64, qr);
        if (!qr) Object.assign(x, { type: TYPES.includes(a.type) ? a.type : "", date: a.date || "", number: a.number || "", amount: a.amount === 0 || a.amount ? a.amount : "", vendorId: a.vendorId || "" });
        x.vendor = x.vendor || a.vendor || ""; x.content = x.content || a.content || ""; x.note = a.note || "";
        if (qr && TYPES.includes(a.type) && a.type !== "電子發票證明聯") x.type = a.type;   // 例如手機截圖的 QR
      } catch (e) { aiErr = String(e.message || e); }
    } else if (needAI && !qr) aiErr = allow.ai ? "" : "AI 辨識還沒開通，請自己填";
    if (isPdf && !x.type) x.type = "電子發票（文字表格）";
    return { x, blob, mime, thumb, isPdf, qr: !!qr, aiErr };
  }

  // ---------- 畫面 ----------
  const css = document.createElement("style");
  css.textContent = `
  .ex-top{display:flex;align-items:flex-end;justify-content:space-between;margin:4px 2px 10px}
  .ex-top .s{font-size:13px;color:var(--muted)}.ex-top b{display:block;font-size:24px;color:var(--ink)}
  .ex-add{display:flex;gap:8px;margin-bottom:12px}
  .ex-add label{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:12px;padding:12px 8px;font-weight:700;font-size:15px;cursor:pointer;border:1.5px solid var(--line);background:var(--card);color:var(--ink)}
  .ex-add label.pri{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)}
  .ex-add input{display:none}
  .ex-gm .r{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid var(--line);font-size:14px;line-height:1.4;cursor:pointer}
  .ex-gm .r:first-of-type{border-top:0}.ex-gm .r input{margin-top:3px;width:20px;height:20px;flex:0 0 auto}
  .ex-gm .r b{display:block;word-break:break-all}.ex-gm .r small{color:var(--muted);display:block}.ex-gm .r.dup{opacity:.55}
  .ex-sync{font-size:12px;color:var(--muted);margin:-4px 2px 12px;line-height:1.6}
  .ex-it{display:flex;gap:10px;align-items:center;width:100%;text-align:left;font:inherit;color:var(--ink);background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:10px 12px;margin-bottom:8px;cursor:pointer}
  .ex-it .d{flex:0 0 auto;font-size:12px;color:var(--muted);width:42px;line-height:1.3}
  .ex-it .m{flex:1;min-width:0}.ex-it .m b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ex-it .m small{display:block;font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ex-it .a{font-weight:800;font-size:16px;white-space:nowrap}
  .ex-empty{background:var(--card);border:1px dashed var(--line);border-radius:14px;text-align:center;color:var(--muted);padding:22px 12px;font-size:14px;line-height:1.7}
  .ex-card{background:var(--card);border:2px solid var(--accent);border-radius:16px;padding:12px;margin-bottom:12px;animation:tdhViewIn .3s backwards}
  .ex-card.busy{border-style:dashed;border-color:var(--line);color:var(--muted);font-size:14px;display:flex;gap:12px;align-items:center}
  .ex-card .ph{display:flex;gap:10px;align-items:flex-start;margin-bottom:8px}
  .ex-card .ph img{width:72px;height:96px;object-fit:cover;border-radius:8px;border:1px solid var(--line);flex:0 0 auto;cursor:zoom-in}
  .ex-card .ph .pdf{width:72px;height:96px;border-radius:8px;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--muted);flex:0 0 auto}
  .ex-card .tg{font-size:12px;line-height:1.6;color:var(--muted)}.ex-card .tg b{color:var(--accent)}.ex-card .tg .w{color:#c0803a}
  .ex-kvs{margin:2px 0 0}.ex-kvs .kv>span{flex:0 0 68px}.ex-kvs .kv>b{word-break:break-all}
  .ex-f{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .ex-f label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--muted);font-weight:600}
  .ex-f label.w2{grid-column:span 2}
  .ex-f input,.ex-f select{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;min-width:0;width:100%;box-sizing:border-box}
  .ex-f input:focus,.ex-f select:focus{outline:none;border-color:var(--accent)}
  .ex-btn{display:flex;gap:8px;margin-top:10px}
  .ex-btn button{flex:1;border-radius:12px;padding:11px;font:inherit;font-weight:700;font-size:15px;cursor:pointer;border:1.5px solid var(--line);background:transparent;color:var(--ink)}
  .ex-btn button.pri{flex:1.6;background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)}
  .ex-btn button.del{flex:0 0 auto;color:#c0392b;border-color:transparent}
  .ex-spin{width:22px;height:22px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--accent);animation:exSpin .8s linear infinite;flex:0 0 auto}
  @keyframes exSpin{to{transform:rotate(360deg)}}`;
  document.head.appendChild(css);

  // 卡片欄位：跟案子看板一樣，一列一個欄位、實線分隔，點一下展開編輯
  const FIELDS = [["type", "單據類型"], ["date", "發票日期"], ["vendor", "廠商"], ["content", "內容"], ["number", "發票號碼"], ["amount", "金額"], ["note", "備註"]];   // 卡片上的順序；寫進試算表的欄位順序看 sheetRow
  const showOf = (k, v) => {
    if (v === "" || v === null || v === undefined) return `<i class="ph">點一下填寫</i>`;
    if (k === "date") return esc(String(v).replace(/-/g, "/"));
    if (k === "amount") return "$" + money(v);
    return esc(v);
  };
  function editorOf(k, v) {
    if (k === "type") return `<select data-v>${["", ...TYPES].map(t => `<option value="${esc(t)}" ${t === v ? "selected" : ""}>${t || "（選一個）"}</option>`).join("")}</select>`;
    if (k === "date") return `<input type="date" data-v value="${esc(v)}">`;
    if (k === "amount") return `<input inputmode="decimal" data-v value="${esc(v)}" placeholder="含稅總金額">`;
    const ph = { vendor: "店名或公司名", content: "例如：電工膠帶、束帶", number: "AB12345678", note: "" }[k] || "";
    return `<input data-v value="${esc(v)}" placeholder="${ph}" autocomplete="off"${k === "number" ? ' autocapitalize="characters"' : ""}>`;
  }
  function bindRows(el, x) {
    const closeAll = () => el.querySelectorAll(".ie-ed.open").forEach(b => { b.classList.remove("open"); b.previousElementSibling.classList.remove("on"); setTimeout(() => { if (!b.classList.contains("open")) b.firstElementChild.innerHTML = ""; }, 300); });
    el.querySelectorAll(".kv.ie").forEach(row => row.onclick = (e) => {
      if (T.inl.handled(row, e)) return;
      const k = row.dataset.ie, box = el.querySelector(`[data-ied="${k}"]`);
      if (box.classList.contains("open")) { closeAll(); return; }
      closeAll();
      T.inl.open(row, editorOf(k, x[k] ?? ""), (raw) => {   // 2026-12-07：直接在原位輸入
        let v = raw.trim();
        if (k === "amount" && v !== "") { v = +v.replace(/[^\d.]/g, ""); if (isNaN(v)) { if (T.toast) T.toast("金額請填數字"); return; } }
        if (k === "number") v = v.toUpperCase();
        x[k] = v; row.querySelector("b").innerHTML = showOf(k, v);
      });
      return;
      box.firstElementChild.innerHTML = `<div class="ie-in">${editorOf(k, x[k] ?? "")}</div><div class="ie-err"></div><div class="ie-btns"><button type="button" data-x>取消</button><button type="button" class="pri" data-ok>好</button></div>`;
      row.classList.add("on"); requestAnimationFrame(() => box.classList.add("open"));
      const f = box.querySelector("[data-v]"); if (f.tagName === "INPUT" && f.type !== "date") setTimeout(() => { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) {} }, 280);
      box.querySelector("[data-x]").onclick = closeAll;
      const ok = () => {
        let v = f.value.trim();
        if (k === "amount" && v !== "") { v = +v.replace(/[^\d.]/g, ""); if (isNaN(v)) { box.querySelector(".ie-err").textContent = "請填數字"; return; } }
        if (k === "number") v = v.toUpperCase();
        x[k] = v; row.querySelector("b").innerHTML = showOf(k, v); closeAll();
      };
      box.querySelector("[data-ok]").onclick = ok;
      if (f.tagName === "INPUT") f.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) ok(); });
    });
  }

  function mount(box, c) {
    if (!box) return;
    if (!T.expOn) {   // 還沒開放的帳號：顯示「準備中」
      box.innerHTML = `<div class="ex-empty">換景中，請稍候…</div>`;
      T.expenseAllowed().then(a => { if (!box.isConnected) return; if (a.ok) { T.expOn = true; mount(box, c); } else box.innerHTML = `<div style="background:var(--card);border:1.5px dashed var(--line);border-radius:16px;padding:22px 18px;text-align:center;margin:6px 0">
        <div style="width:52px;height:52px;margin:0 auto 10px;border-radius:16px;background:var(--bg);display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="color:var(--muted)"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></div>
        <div style="font-size:17px;font-weight:700">支出・準備中</div>
        <div style="display:inline-block;margin:8px 0 12px;padding:2px 10px;border-radius:999px;background:var(--accent);color:#fff;font-size:12px;font-weight:700">新功能・即將解鎖</div>
        <div style="font-size:14px;line-height:1.7;text-align:left">拍下發票、收據，自動讀出日期、廠商、金額，整理成可以修改的卡片，再依日期寫進時段表試算表的「支出明細表」，結案報帳更快。</div>
        <div style="font-size:12.5px;color:var(--muted);line-height:1.6;margin-top:10px;text-align:left">這個功能還在準備中。正式推出後，可能需要訂閱或付費才能使用。</div></div>`; });
      return;
    }
    const caseId = idOf(c.id || c.url);
    let list = [], rec = null, pending = 0;
    box.innerHTML = `<div class="ex-top"><div class="s">支出合計<b id="exTot">—</b></div><div class="s" id="exN"></div></div>
      <div class="ex-add"><label class="pri">📷 拍單據<input type="file" accept="image/*" capture="environment" id="exCam"></label><label>選照片／PDF<input type="file" accept="image/*,application/pdf" multiple id="exPick"></label></div>
      <div class="ex-add"><label id="exMail" style="flex:1">📧 從 Gmail 匯入發票</label></div>
      <div class="ex-sync" id="exSync"></div><div id="exNew"></div><div id="exList"><div class="ex-empty">換景中，請稍候…</div></div>`;
    const $ = (id) => box.querySelector("#" + id);
    const draw = () => {
      $("exTot").textContent = "$" + money(list.reduce((a, x) => a + (+x.amount || 0), 0));
      $("exN").textContent = list.length ? `${list.length} 筆` : "";
      $("exSync").textContent = sheetIdOf(rec && rec["時段表試算表"]) ? "已經建好時段表試算表：新增或修改的支出會自動寫進「支出明細表」分頁（依日期排序）。" : "建立時段表試算表時，這些支出會自動寫進「支出明細表」分頁（依日期排序）。";
      $("exList").innerHTML = list.length ? list.map(x => `<button type="button" class="ex-it" data-id="${esc(x.id)}"><span class="d">${x.date ? esc(x.date.slice(5).replace("-", "/")) : "沒有日期"}</span><span class="m"><b>${esc(x.vendor || "（沒有廠商）")}</b><small>${esc([x.content, x.type].filter(Boolean).join("・"))}</small></span><span class="a">$${money(x.amount)}</span></button>`).join("")
        : `<div class="ex-empty">還沒有支出。<br>按「📷 拍單據」拍發票或收據，會自動讀出日期、店名、金額。</div>`;
      $("exList").querySelectorAll("[data-id]").forEach(b => b.onclick = () => { const x = list.find(y => y.id === b.dataset.id); if (x) openCard({ x: Object.assign({}, x) }, true); });
    };
    const reload = async () => { rec = await recOf(caseId); list = sorted(parse(rec)); draw(); };
    reload().catch(e => { $("exList").innerHTML = `<div class="ex-empty">讀取失敗：${esc(e.message || e)}</div>`; });

    async function commit(next, msg) {
      await saveList(caseId, next);
      list = sorted(next); draw();
      rec = await recOf(caseId);
      try { const r = await syncSheet(rec, list); toast(r === "ok" ? msg + "，已同步到試算表" : msg); }
      catch (e) { toast(msg + "，但試算表沒有同步成功：" + String(e.message || e).slice(0, 60)); }
    }

    function openCard(r, editing) {
      const x = r.x, el = document.createElement("div"); el.className = "ex-card";
      const aiNote = editing ? "" : (x.note || ""); if (!editing) x.note = "";   // AI 的提醒放在上面，備註留給自己寫
      const dup = !editing && x.number && x.number !== "-" && list.some(y => y.number === x.number);
      el.innerHTML = `<div class="ph">${r.thumb ? `<img src="${r.thumb}" alt="單據">` : r.isPdf ? `<div class="pdf">PDF</div>` : x.photo ? `<a href="${esc(x.photo)}" target="_blank" rel="noopener" class="pdf" style="text-decoration:none">照片 ↗</a>` : ""}
        <div class="tg">${editing ? "修改這筆支出" : r.qr ? "<b>讀到電子發票 QR code</b>，日期、號碼、金額都是 QR 上的資料" : r.thsr ? "<b>讀到高鐵付款通知</b>，請確認一下" : r.aiErr ? `<span class="w">${esc(r.aiErr)}</span>` : "<b>AI 讀好了</b>，請確認一下"}${dup ? `<br><span class="w">這張發票號碼已經記過了，確定要再加一次嗎？</span>` : ""}${aiNote ? `<br><span class="w">${esc(aiNote)}</span>` : ""}</div></div>
        <div class="mg-kvs ex-kvs">${FIELDS.map(([k, lb]) => `<div class="kv ie" data-ie="${k}"><span>${lb}</span><b>${showOf(k, x[k])}</b><em class="pen"></em></div><div class="ie-ed" data-ied="${k}"><div></div></div>`).join("")}</div>
        <div class="ex-btn">${editing ? `<button type="button" class="del" data-a="del">刪除</button>` : ""}<button type="button" data-a="no">${editing ? "取消" : "不要了"}</button><button type="button" class="pri" data-a="ok">${editing ? "儲存" : "確定加入"}</button></div>`;
      if (editing) { $("exNew").prepend(el); el.scrollIntoView({ behavior: "smooth", block: "center" }); } else $("exNew").appendChild(el);
      const im = el.querySelector(".ph img"); if (im) im.onclick = () => window.open(r.thumb, "_blank");
      bindRows(el, x);
      const read = () => Object.assign({}, x);
      el.querySelector('[data-a="no"]').onclick = () => { el.remove(); if (r.thumb) URL.revokeObjectURL(r.thumb); };
      const del = el.querySelector('[data-a="del"]');
      if (del) del.onclick = async () => { if (!confirm(`刪除「${x.vendor || "這筆支出"}」$${money(x.amount)}？`)) return; el.remove(); await commit(list.filter(y => y.id !== x.id), "已刪除"); };
      el.querySelector('[data-a="ok"]').onclick = async (ev) => {
        const o = read();
        if (!o.date || o.amount === "" || isNaN(o.amount)) { alert("請至少填好日期和金額"); return; }
        const btn = ev.currentTarget; btn.disabled = true; btn.textContent = "儲存中…";
        try {
          if (!editing && r.blob && !o.photo) {
            btn.textContent = "上傳照片…";
            try { o.photo = await uploadPhoto(r.blob, `${o.date || "單據"} ${o.vendor || ""} ${money(o.amount)}${r.isPdf ? ".pdf" : ".jpg"}`.trim(), c.title || c.name); }
            catch (e) { if (!confirm("照片沒有存到雲端硬碟（" + String(e.message || e).slice(0, 60) + "）。還是要加入這筆支出嗎？")) { btn.disabled = false; btn.textContent = "確定加入"; return; } }
          }
          if (!editing && r.pdfs && r.pdfs.length) {   // 高鐵電子車票證明：原檔（有密碼）上傳，備註放連結和開啟密碼（＝出發日期 8 碼）
            btn.textContent = "上傳單據…";
            try {
              const urls = []; for (const q of r.pdfs) urls.push(await uploadPhoto(q.blob, q.name, c.title || c.name));
              o.photo = urls[0]; const pw = String(o.date || "").replace(/-/g, "") || "出發日期";
              o.note = [o.note, `電子乘車證明（開啟密碼 ${pw}）：\n` + urls.join("\n")].filter(Boolean).join("\n");
            } catch (e) { if (!confirm("單據沒有存到雲端硬碟（" + String(e.message || e).slice(0, 60) + "）。還是要加入這筆支出嗎？")) { btn.disabled = false; btn.textContent = "確定加入"; return; } }
          }
          rememberVendor(o.vendorId, o.vendor);
          el.remove(); if (r.thumb) URL.revokeObjectURL(r.thumb);
          await commit(editing ? list.map(y => y.id === o.id ? o : y) : list.concat([o]), editing ? "已儲存" : "已加入支出");
        } catch (e) { btn.disabled = false; btn.textContent = editing ? "儲存" : "確定加入"; alert("沒有存成功：" + (e.message || e)); }
      };
    }

    async function handle(files, fromMail) {
      for (const f of files) {
        pending++;
        const ph = document.createElement("div"); ph.className = "ex-card busy"; ph.innerHTML = `<span class="ex-spin"></span><span>換景中，請稍候…</span>`;
        $("exNew").appendChild(ph);
        try { const r = await recognize(f, (t) => { ph.querySelector("span:last-child").textContent = t; }); if (fromMail && r.x) r.x.mail = true; ph.remove(); openCard(r, false); }
        catch (e) { ph.innerHTML = `<span>讀不到這張：${esc(e.message || e)}</span>`; setTimeout(() => ph.remove(), 4000); }
        pending--;
      }
    }
    // ---------- 從 Gmail 匯入發票 PDF（只讀；搜尋只在按下按鈕時做，信件內容不經過劇場幫幫的伺服器） ----------
    const b64u = (s) => { s = String(s || "").replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
    const pdfParts = (p, out = []) => { if (!p) return out; if (p.filename && p.body && p.body.attachmentId && (p.mimeType === "application/pdf" || /\.pdf$/i.test(p.filename))) out.push(p); (p.parts || []).forEach(q => pdfParts(q, out)); return out; };
    const textOf = (p) => { if (!p) return ""; if (p.mimeType === "text/plain" && p.body && p.body.data) return new TextDecoder().decode(b64u(p.body.data)); for (const q of (p.parts || [])) { const t = textOf(q); if (t) return t; } if (p.mimeType === "text/html" && p.body && p.body.data) return new TextDecoder().decode(b64u(p.body.data)).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " "); return ""; };
    function thsrOf(m) {
      const t = textOf(m.payload); if (!/訂位代號/.test(t)) return null;
      const rid2 = (t.match(/訂位代號[^：:]*[：:]\s*(\d+)/) || [])[1], amt = (t.match(/總票價[^：:]*[：:]\s*\$?\s*([\d,]+)/) || [])[1];
      const leg = (k) => { const a = t.match(new RegExp(k + "車次[^（(]*[（(][^）)]*?" + "\\s*([^\\s（(]+)\\s+[A-Za-z .]+\\d{1,2}:\\d{2}\\s*-\\s*([^\\s）)]+)\\s+[A-Za-z .]+\\d{1,2}:\\d{2}")); return a ? `${a[1]} ⭢ ${a[2]}` : ""; };
      const d1 = (t.match(/去程日期[^：:]*[：:]\s*(\d{4})\/(\d{2})\/(\d{2})/) || []);
      const legs = [leg("去程"), leg("回程")].filter(Boolean);
      if (!rid2 || !amt || !legs.length || !d1[1]) return null;
      return { rid: rid2, amount: +amt.replace(/,/g, ""), legs, x: { id: rid(), at: Date.now(), type: "高鐵車票", date: `${d1[1]}-${d1[2]}-${d1[3]}`, vendor: "高鐵交通", vendorId: "", content: legs.join("、"), number: "-", amount: +amt.replace(/,/g, ""), note: "", photo: "", rid: rid2 } };
    }
    const hdr = (m, n) => ((m.payload.headers || []).find(h => h.name.toLowerCase() === n) || {}).value || "";
    async function gmailImport() {
      const G = T.google;
      if (!G.hasGmail()) { await G.login("gmail", G.GMAIL_SCOPE); return; }
      const old = $("exNew").querySelector(".ex-gm"); if (old) old.remove();
      const el = document.createElement("div"); el.className = "ex-card ex-gm";
      el.innerHTML = `<div style="font-weight:700;margin-bottom:6px">Gmail 裡的發票 PDF、高鐵車票</div>
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;font-size:14px">找最近 <select id="gmDays"><option value="14">14</option><option value="30">30</option><option value="60" selected>60</option><option value="120">120</option></select> 天
        <button type="button" id="gmGo" style="margin-left:auto;border:1.5px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:6px 12px;font-weight:700">重新搜尋</button></div>
        <div id="gmBody"></div><div class="ex-btn"><button type="button" data-a="no">關閉</button><button type="button" id="gmClear" disabled>取消所有勾選</button><button type="button" class="pri" id="gmOk" disabled>匯入選取的</button></div>`;
      $("exNew").prepend(el);
      const body = el.querySelector("#gmBody"), okb = el.querySelector("#gmOk"); let found = [];
      const clr = el.querySelector("#gmClear"); clr.onclick = () => { el.querySelectorAll(".r input:checked").forEach(i => { i.checked = false; }); upd(); };
      const upd = () => { const n = el.querySelectorAll(".r input:checked").length; okb.disabled = !n; clr.disabled = !n; okb.textContent = n ? `匯入 ${n} 張` : "匯入選取的"; };
      async function search() {
        okb.disabled = true; body.innerHTML = `<div class="ex-empty">搜尋信箱中…</div>`;
        try {
          const days = el.querySelector("#gmDays").value;
          const qs = `has:attachment filename:pdf newer_than:${days}d (發票 OR 電子發票 OR 證明聯 OR invoice OR receipt OR 收據)`;
          const lst = await G.api("https://gmail.googleapis.com/gmail/v1/users/me/messages?" + new URLSearchParams({ q: qs, maxResults: "30" }));
          const ids = (lst.messages || []).map(m => m.id);
          const msgs = []; for (let i = 0; i < ids.length; i += 6) msgs.push(...await Promise.all(ids.slice(i, i + 6).map(id => G.api(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`))));
          found = []; const thsrPdfs = [];
          msgs.sort((a, b) => (+b.internalDate || 0) - (+a.internalDate || 0)).forEach(m => pdfParts(m.payload).forEach(p => {
            if (/thsrc\.com\.tw/i.test(hdr(m, "from"))) { thsrPdfs.push({ mid: m.id, aid: p.body.attachmentId, name: p.filename }); return; }   // 高鐵電子車票證明（有密碼）：之後用訂位代號對到付款通知
            const no = (p.filename.match(/[A-Z]{2}\d{8}/) || [])[0] || "";
            const dup = !!no && list.some(y => String(y.number || "").toUpperCase() === no);
            const inv = /發票|invoice|證明聯|receipt|收據/i.test(p.filename + " " + hdr(m, "subject"));
            found.push({ mid: m.id, aid: p.body.attachmentId, name: p.filename, subject: hdr(m, "subject"), from: hdr(m, "from").replace(/<.*$/, "").trim(), date: new Date(+m.internalDate || 0), dup, on: inv && !dup });
          }));
          // 2026-12-21：高鐵「付款成功通知」（信件內文，沒有附件）：內容＝出發站 ⭢ 抵達站、發票號碼＝-、廠商＝高鐵交通
          try {
            const l2 = await G.api("https://gmail.googleapis.com/gmail/v1/users/me/messages?" + new URLSearchParams({ q: `from:eticket@thsrc.com.tw subject:付款成功 newer_than:${days}d`, maxResults: "30" }));
            const m2 = []; const i2 = (l2.messages || []).map(m => m.id);
            for (let i = 0; i < i2.length; i += 6) m2.push(...await Promise.all(i2.slice(i, i + 6).map(id => G.api(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`))));
            m2.forEach(m => { const t = thsrOf(m); if (t) found.push({ kind: "thsr", rid: t.rid, name: "高鐵 " + t.legs.join("、"), subject: `訂位代號 ${t.rid}・$${t.amount}`, from: "台灣高鐵", date: new Date(+m.internalDate || 0), dup: list.some(y => y.rid === t.rid), x: t.x }); });
          } catch (e) { /* 高鐵搜尋失敗不影響發票 PDF */ }
          // 電子車票證明檔名前 8 碼＝訂位代號：對到付款通知；找不到通知的另外列一筆（日期、金額自己填）
          const gp = {}; thsrPdfs.forEach(q => (gp[q.name.slice(0, 8)] = gp[q.name.slice(0, 8)] || []).push(q));
          found.forEach(f => { if (f.kind === "thsr" && gp[f.rid]) { f.pdfs = gp[f.rid]; delete gp[f.rid]; } });
          Object.keys(gp).forEach(k => found.push({ kind: "thsr", rid: k, name: "高鐵電子車票證明（找不到付款通知）", subject: `訂位代號 ${k}・日期、金額請自己填`, from: "台灣高鐵", date: new Date(), dup: list.some(y => y.rid === k), pdfs: gp[k], x: { id: rid(), at: Date.now(), type: "高鐵車票", date: "", vendor: "高鐵交通", vendorId: "", content: "", number: "-", amount: "", note: "", photo: "", rid: k } }));
          found.sort((a, b) => b.date - a.date);
          body.innerHTML = found.length ? found.map((f, i) => `<label class="r${f.dup ? " dup" : ""}"><input type="checkbox" data-i="${i}"><span><b>${esc(f.name)}</b><small>${esc(f.subject)}</small><small>${f.date.getFullYear()}/${f.date.getMonth() + 1}/${f.date.getDate()}・${esc(f.from)}${f.dup ? "・這張已經記過了" : ""}</small></span></label>`).join("")
            : `<div class="ex-empty">這段時間沒找到有 PDF 附件的發票信。<br>可以把天數拉長再搜尋。</div>`;
          body.querySelectorAll("input").forEach(i => i.onchange = upd); upd();
        } catch (e) {
          const msg = String(e.message || e);
          body.innerHTML = `<div class="ex-empty">搜尋失敗：${esc(msg)}${/not been used|disabled|insufficient|forbidden/i.test(msg) || e.code === "forbidden" ? "<br>可能是 Gmail 權限沒開，請重新授權。" : ""}</div>`;
        }
      }
      el.querySelector("#gmGo").onclick = search;
      el.querySelector('[data-a="no"]').onclick = () => el.remove();
      okb.onclick = async () => {
        const pick = [...el.querySelectorAll(".r input:checked")].map(i => found[+i.dataset.i]);
        okb.disabled = true; okb.textContent = "下載中…";
        const files = [], tcards = [];
        try {
          for (const f of pick) {
            if (f.kind === "thsr") {
              const pdfs = [];
              for (const q of (f.pdfs || [])) { const a = await G.api(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${q.mid}/attachments/${q.aid}`); pdfs.push({ blob: new Blob([b64u(a.data)], { type: "application/pdf" }), name: q.name }); }
              tcards.push({ f, pdfs }); continue;
            }
            const a = await G.api(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${f.mid}/attachments/${f.aid}`);
            files.push(new File([b64u(a.data)], f.name, { type: "application/pdf" }));
          }
        } catch (e) { alert("下載附件失敗：" + (e.message || e)); okb.disabled = false; upd(); return; }
        el.remove(); handle(files, true);
        tcards.forEach(({ f, pdfs }) => openCard({ x: Object.assign({}, f.x, { id: rid(), at: Date.now() }), thsr: true, pdfs }, false));
      };
      search();
    }
    $("exMail").onclick = () => gmailImport().catch(e => alert("Gmail 匯入失敗：" + (e.message || e)));
    ["exCam", "exPick"].forEach(id => $(id).onchange = (e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) handle(fs); });
  }

  T.expense = { mount, listFor, dirUrl, sheetRow, recognize, parseInvoice, syncSheet, TYPES };
})();
