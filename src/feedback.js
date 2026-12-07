// 劇場幫幫｜回報問題・調整功能（2026-12-03）
// 使用者：打字＋附截圖／螢幕錄影，直接送給冠佑。冠佑：右上角收件匣看大家的回報。
(() => {
  const T = window.__tdh = window.__tdh || {};
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const PART = 900 * 1024, MAX_VIDEO = 60 * 1024 * 1024;
  const ok = () => T.cfg && T.cfg.mode === "google" && T.google;
  async function call(path, body, raw) {
    for (let i = 0; i < 2; i++) {
      const tok = await T.google.session(i > 0);
      const r = await fetch("/api/feedback" + path, { method: body === undefined ? "GET" : "POST", headers: Object.assign({ Authorization: "Bearer " + tok }, body === undefined ? {} : { "Content-Type": "application/json" }), body: body === undefined ? undefined : JSON.stringify(body) });
      if (r.status === 401 && i === 0) continue;
      if (raw) { if (!r.ok) throw new Error("讀不到檔案"); return r; }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail || j.error || ("錯誤 " + r.status));
      return j;
    }
  }
  const b64 = (buf) => { let s = ""; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  // 截圖縮小一點再送（長邊 1800px）
  const shrink = (file) => new Promise((res) => {
    if (!/^image\/(png|jpeg|webp|heic|heif)/.test(file.type)) return res(file);
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 1800 / Math.max(img.width, img.height)); if (k >= 1 && file.size < 1.5e6) { URL.revokeObjectURL(u); return res(file); }
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(bl => res(bl ? new File([bl], (file.name || "screenshot").replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file), "image/jpeg", 0.85); };
    img.onerror = () => { URL.revokeObjectURL(u); res(file); };
    img.src = u;
  });
  const sheet = (inner) => {
    const ov = document.createElement("div"); ov.className = "ak-ov fb-ov";
    ov.innerHTML = `<div class="ak-sh"><div class="ak-grab"></div>${inner}</div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add("in"));
    const close = () => { ov.classList.remove("in"); setTimeout(() => ov.remove(), 250); };
    ov.onclick = (e) => { if (e.target === ov) close(); };
    const sh = ov.querySelector(".ak-sh"); let y0 = null, dy = 0;
    sh.addEventListener("touchstart", (e) => { if (!e.target.closest(".ak-grab,.ak-hd") || e.target.closest("button")) return; y0 = e.touches[0].clientY; dy = 0; sh.style.transition = "none"; }, { passive: true });
    sh.addEventListener("touchmove", (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); }, { passive: false });
    sh.addEventListener("touchend", () => { if (y0 === null) return; y0 = null; sh.style.transition = ""; if (dy > 110) { sh.style.transform = "translateY(100%)"; close(); } else sh.style.transform = ""; });
    return { ov, close };
  };
  const toast = (m) => { if (T.toast) T.toast(m); };

  // ---------- 使用者：寫回報 ----------
  function open() {
    if (!ok()) { if (T.DISCORD_URL) window.open(T.DISCORD_URL, "_blank", "noopener"); return; }
    const files = [];
    const { ov, close } = sheet(`<div class="ak-hd"><h3>回報問題・調整功能</h3><button type="button" class="fb-x">取消</button></div>
      <div class="ak-body fb-body"><div class="fb-t" contenteditable="plaintext-only" role="textbox" aria-multiline="true" spellcheck="false" data-ph="遇到什麼問題、哪裡怪怪的、想要怎麼改，都可以直接寫。&#10;例如：在「進場日期」按完成之後，Call Time 表格沒有更新。"></div>
      <div class="fb-files"></div>
      <label class="fb-add"><input type="file" accept="image/*,video/*" multiple hidden>＋ 附上截圖或螢幕錄影</label>
      <div class="fb-note">會一起送出：App 版本、目前在哪一頁、手機型號，方便我找問題。</div></div>
      <button type="button" class="ak-done fb-go">送出</button>`);
    // 2026-12-03：iPhone 只要畫面上有 textarea 在打字，截圖就會跳「要使用密碼登入…嗎？」→ 改用可編輯的 div，iPhone 不會把它當成登入欄位
    const ta = ov.querySelector(".fb-t"), list = ov.querySelector(".fb-files"), go = ov.querySelector(".fb-go");
    if (ta.contentEditable !== "plaintext-only") ta.contentEditable = "true";   // 舊瀏覽器不支援純文字模式
    const txt = () => (ta.innerText || "").replace(/\u00a0/g, " ");
    const syncPh = () => ta.classList.toggle("has", !!txt().trim());
    ta.addEventListener("input", syncPh);
    ta.addEventListener("paste", (e) => { if (ta.contentEditable === "plaintext-only" || !e.clipboardData) return; e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); });
    const draw = () => { list.innerHTML = files.map((f, i) => `<div class="fb-f">${/^image/.test(f.type) ? `<img src="${f.url}" alt="">` : `<span class="fb-vid">▶</span>`}<small>${esc(f.name || (/^video/.test(f.type) ? "螢幕錄影" : "截圖"))}・${(f.size / 1048576).toFixed(1)} MB</small><button type="button" data-i="${i}" aria-label="拿掉">✕</button></div>`).join("");
      list.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { const f = files.splice(+b.dataset.i, 1)[0]; if (f && f.url) URL.revokeObjectURL(f.url); draw(); }); };
    ov.querySelector(".fb-add input").onchange = async (e) => {
      for (const f0 of [...e.target.files]) {
        if (files.length >= 10) { toast("最多 10 個檔案"); break; }
        if (/^video/.test(f0.type) && f0.size > MAX_VIDEO) { toast("影片太大了（上限 60MB），可以剪短一點再傳"); continue; }
        const f = await shrink(f0); f.url = URL.createObjectURL(f); files.push(f);
      }
      e.target.value = ""; draw();
    };
    ov.querySelector(".fb-x").onclick = close;
    go.onclick = async () => {
      const text = txt().trim();
      if (!text && !files.length) { ta.focus(); toast("寫一點內容，或附上截圖"); return; }
      go.disabled = true; go.textContent = "送出中…";
      try {
        const meta = { ver: (document.querySelector("meta[name=tdh-version]") || {}).content || T.VERSION || "", view: (T.curView && T.curView()) || location.hash || "", ua: navigator.userAgent, w: innerWidth, h: innerHeight, dark: matchMedia("(prefers-color-scheme: dark)").matches };
        const desc = files.map(f => ({ name: f.name || "", mime: f.type || "application/octet-stream", size: f.size, parts: Math.max(1, Math.ceil(f.size / PART)) }));
        const r = await call("", { text, meta, files: desc, name: (T.cfg && (T.cfg.gName || T.cfg.tdName)) || "" });
        let done = 0; const total = desc.reduce((a, d) => a + d.parts, 0);
        for (let i = 0; i < files.length; i++) {
          const buf = await files[i].arrayBuffer();
          for (let p = 0; p < desc[i].parts; p++) {
            await call("/part", { id: r.id, idx: i, part: p, data: b64(buf.slice(p * PART, (p + 1) * PART)) });
            done++; go.textContent = `上傳中… ${Math.round(done / total * 100)}%`;
          }
        }
        files.forEach(f => f.url && URL.revokeObjectURL(f.url));
        close(); toast("收到了，謝謝你！");
        try { T.track && T.track("feedback_sent", { files: files.length, chars: text.length }); } catch (e) {}
      } catch (e) { go.disabled = false; go.textContent = "送出"; toast("沒有送出去：" + ((e && e.message) || e)); }
    };
    // 不自動跳鍵盤：打開時常常是要先截圖，畫面上沒有游標就不會跳密碼
  }

  // ---------- 冠佑：收件匣 ----------
  const fmt = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  async function inbox() {
    const { ov } = sheet(`<div class="ak-hd"><h3>收件匣</h3><button type="button" class="fb-x">關閉</button></div><div class="ak-body fb-inbox"><div class="fb-note">換景中，請稍候…</div></div>`);
    ov.querySelector(".fb-x").onclick = () => { ov.classList.remove("in"); setTimeout(() => ov.remove(), 250); };
    const box = ov.querySelector(".fb-inbox");
    try {
      const { items } = await call("/list");
      box.innerHTML = items.length ? items.map(x => `<div class="fb-m${x.done ? " done" : ""}${x.seen ? "" : " new"}" data-id="${x.id}">
        <div class="fb-mh"><b>${esc(x.name || x.email)}</b><span>${fmt(x.created)}</span></div>
        <div class="fb-mt">${esc(x.text || "（沒有文字）")}</div>
        ${(x.files || []).length ? `<div class="fb-ma">${x.files.map((f, i) => `<button type="button" class="fb-open" data-id="${x.id}" data-i="${i}" data-mime="${esc(f.mime)}">${/^video/.test(f.mime) ? "▶ 錄影" : "🖼 截圖"} ${(f.size / 1048576).toFixed(1)}MB</button>`).join("")}</div><div class="fb-mv"></div>` : ""}
        <div class="fb-mf"><small>${esc(x.email)}${x.meta && x.meta.ver ? "・" + esc(x.meta.ver) : ""}${x.meta && x.meta.view ? "・" + esc(x.meta.view) : ""}</small><button type="button" class="fb-done">${x.done ? "改回未處理" : "處理好了"}</button></div></div>`).join("") : `<div class="fb-note">還沒有人回報</div>`;
      box.querySelectorAll(".fb-open").forEach(b => b.onclick = async () => {
        const v = b.closest(".fb-m").querySelector(".fb-mv"); b.disabled = true; b.textContent = "換景中，請稍候…";
        try { const r = await call(`/file?id=${b.dataset.id}&idx=${b.dataset.i}`, undefined, true); const u = URL.createObjectURL(await r.blob());
          v.insertAdjacentHTML("beforeend", /^video/.test(b.dataset.mime) ? `<video src="${u}" controls playsinline></video>` : `<a href="${u}" target="_blank"><img src="${u}" alt=""></a>`); b.remove(); }
        catch (e) { b.disabled = false; b.textContent = "讀不到，再試一次"; }
      });
      box.querySelectorAll(".fb-done").forEach(b => b.onclick = async () => { const m = b.closest(".fb-m"), done = !m.classList.contains("done"); m.classList.toggle("done", done); b.textContent = done ? "改回未處理" : "處理好了"; try { await call("/mark", { id: +m.dataset.id, done }); } catch (e) {} });
      call("/mark", { seenAll: true }).then(() => badge(0)).catch(() => {});
    } catch (e) { box.innerHTML = `<div class="fb-note">讀不到：${esc((e && e.message) || e)}</div>`; }
  }
  // 右上角收件匣（只有冠佑）：有沒讀的就顯示數字
  const ICON = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>';
  let admin = false, unread = 0;
  function badge(n) { unread = n; document.querySelectorAll(".fb-inb i").forEach(i => { i.textContent = n > 99 ? "99+" : n; i.hidden = !n; }); }
  function placeInbox() {
    if (!admin) return;
    document.querySelectorAll(".tdh-gearh:not(.fb-inb), #mgGear").forEach(g => {
      if (g.previousElementSibling && g.previousElementSibling.classList.contains("fb-inb")) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "fb-inb " + (g.id === "mgGear" ? "mg-gear" : "tdh-gearh"); b.setAttribute("aria-label", "收件匣"); b.innerHTML = ICON + `<i ${unread ? "" : "hidden"}>${unread}</i>`;
      b.onclick = (e) => { e.stopPropagation(); inbox(); }; g.insertAdjacentElement("beforebegin", b);
    });
  }
  async function check() { if (!ok()) return; try { const r = await call("/check"); admin = !!r.admin; unread = r.unread || 0; placeInbox(); badge(unread); } catch (e) {} }
  document.addEventListener("DOMContentLoaded", () => { setTimeout(check, 3000); new MutationObserver(() => { if (admin) placeInbox(); }).observe(document.body, { childList: true, subtree: true }); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && admin) check(); });
  T.feedback = { open, inbox };

  const css = document.createElement("style");
  css.textContent = `
  .ak-ov.fb-ov{z-index:10060}   /* 在設定頁上面也要蓋得過去 */
  .fb-ov .ak-hd{margin-bottom:8px}
  .fb-body{display:flex;flex-direction:column;gap:10px;overflow:auto;padding:4px 3px 3px;margin:0 -3px}   /* 留一點邊，框框聚焦的外框才不會被切掉 */
  .fb-t{width:100%;box-sizing:border-box;flex:0 0 auto;border:1.5px solid var(--line);border-radius:14px;background:var(--bg);color:var(--ink);font:inherit;font-size:16px;line-height:1.6;padding:12px;min-height:140px;max-height:40vh;overflow-y:auto;white-space:pre-wrap;word-break:break-word;outline:none;-webkit-user-select:text;user-select:text;cursor:text}
  .fb-t:focus{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 22%,transparent)}
  .fb-t{position:relative}.fb-t:not(.has)::before{content:attr(data-ph);position:absolute;left:12px;right:12px;top:12px;color:var(--muted);white-space:pre-wrap;pointer-events:none}
  .fb-add{display:block;text-align:center;border:1.5px dashed var(--line);border-radius:14px;padding:12px;color:var(--accent);font-weight:700;cursor:pointer}
  .fb-files{display:flex;flex-direction:column;gap:8px}.fb-files:empty{display:none}
  .fb-f{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:6px 8px;background:var(--bg)}
  .fb-f img,.fb-vid{width:46px;height:46px;border-radius:8px;object-fit:cover;flex:0 0 auto;display:flex;align-items:center;justify-content:center;background:var(--line);color:var(--ink)}
  .fb-f small{flex:1;color:var(--muted);font-size:12.5px;word-break:break-all}.fb-f button{border:0;background:transparent;color:var(--muted);font-size:16px;cursor:pointer;padding:4px 8px}
  .fb-note{font-size:12.5px;color:var(--muted);line-height:1.5}
  .fb-inbox{display:flex;flex-direction:column;gap:10px;overflow:auto}
  .fb-m{border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--bg)}.fb-m.new{border-color:var(--accent)}.fb-m.done{opacity:.55}
  .fb-mh{display:flex;justify-content:space-between;gap:8px;font-size:14px}.fb-mh span{color:var(--muted);font-size:12.5px}
  .fb-mt{white-space:pre-wrap;font-size:14.5px;line-height:1.6;margin:6px 0}
  .fb-ma{display:flex;flex-wrap:wrap;gap:6px}.fb-open{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:6px 10px;font:inherit;font-size:13px;cursor:pointer}
  .fb-mv img,.fb-mv video{display:block;width:100%;border-radius:10px;margin-top:8px}
  .fb-mf{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}.fb-mf small{color:var(--muted);font-size:11.5px;word-break:break-all}
  .fb-done,.fb-x{border:0;background:transparent;color:var(--accent);font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;white-space:nowrap}
  .fb-inb{position:relative}.fb-inb i{position:absolute;top:2px;right:0;min-width:16px;height:16px;border-radius:8px;background:#e5484d;color:#fff;font-size:10.5px;font-style:normal;font-weight:800;line-height:16px;padding:0 4px;box-sizing:border-box}.fb-inb i[hidden]{display:none}`;
  document.head.appendChild(css);
})();
