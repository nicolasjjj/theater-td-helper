// 劇場幫幫｜原位輸入（2026-12-07）：點一列，就在那一列的位置直接輸入（不往下展開）
// 用法：T.inl.open(row, 輸入框的 html, (值) => { 存起來、更新畫面 })
// 離開的方式：按 Enter、點別的地方、點別一列、右邊叉叉（時間／日期清掉後直接收起）。選單選好就收起。
(() => {
  const T = window.__tdh = window.__tdh || {};
  const css = document.createElement("style");
  css.textContent = `
  .kv.ie.ie-inl .pen{display:none}.kv.ie.ie-inl>b{min-width:0}.ie-w{display:block}
  .kv.ie.ie-inl>b input,.kv.ie.ie-inl>b textarea,.kv.ie.ie-inl>b select{width:calc(100% + 11.5px);box-sizing:border-box;font:inherit;font-weight:500;line-height:1.6;color:var(--ink);background:var(--bg);border:1.5px solid var(--accent);border-radius:10px;padding:6px 10px;margin:-7.5px 0 -7.5px -11.5px;outline:0;-webkit-appearance:none;appearance:none;display:block;resize:none;overflow:hidden;height:calc(1.6em + 15px);text-align:left}
  .kv.ie.ie-inl>b textarea{height:auto}.kv.ie.ie-inl>b input::-webkit-date-and-time-value{text-align:left;margin:0}
  .kv.ie.ie-inl>b select{padding-right:28px;background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);background-position:calc(100% - 14px) 55%,calc(100% - 9px) 55%;background-size:5px 5px;background-repeat:no-repeat}
  .ie-clr{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:22px;height:22px;border:0;border-radius:50%;background:var(--line);color:var(--muted);font:inherit;font-size:16px;line-height:20px;padding:0;cursor:pointer;text-align:center}`;
  document.head.appendChild(css);
  let cur = null;
  function close(commit) {
    if (!cur) return; const c = cur; cur = null;
    const val = c.f.value; c.row.classList.remove("on", "ie-inl");
    try { c.f.blur(); } catch (e) {}
    c.b.innerHTML = c.prev; if (c.x) c.x.remove();
    if (commit !== false) c.done(val);
  }
  function open(row, html, done) {
    close(true);
    const b = row.querySelector(":scope > b"); if (!b) return null;
    const prev = b.innerHTML; b.innerHTML = html; row.classList.add("on", "ie-inl");
    const f = b.querySelector("input,textarea,select");
    cur = { row, b, f, prev, done, x: null };
    if (f.tagName === "SELECT") f.addEventListener("change", () => close(true));
    else {
      const w = document.createElement("span"); w.className = "ie-w"; f.parentNode.insertBefore(w, f); w.appendChild(f);
      const x = document.createElement("button"); x.type = "button"; x.className = "ie-clr"; x.setAttribute("aria-label", "清除"); x.innerHTML = "&times;"; row.appendChild(x); cur.x = x;
      const sync = () => { x.style.display = f.value ? "" : "none"; }; sync(); f.addEventListener("input", sync);
      x.addEventListener("pointerdown", (ev) => ev.preventDefault());   // 不要讓輸入框失去焦點（鍵盤才不會收起來）
      x.addEventListener("click", (ev) => { ev.stopPropagation(); f.value = ""; sync(); f.dispatchEvent(new Event("input", { bubbles: true })); if (/^(time|date)$/.test(f.type)) close(true); else f.focus(); });
      if (f.tagName === "TEXTAREA") { f.rows = 1; const fit = () => { f.style.height = "auto"; f.style.height = (f.scrollHeight + 3) + "px"; }; f.addEventListener("input", fit); fit(); }
      else f.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) close(true); });
      f.addEventListener("blur", () => setTimeout(() => { if (cur && cur.f === f && document.activeElement !== f) close(true); }, 150));
    }
    f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) {}   // 要在點下去的當下 focus，iPhone 才會馬上跳出鍵盤
    return f;
  }
  // 點到這一列：還在輸入中的話，點輸入框本身不要收起來，點別處就收起來（回傳 true 代表這次點擊已經處理完）
  const handled = (row, e) => { if (!cur || cur.row !== row) return false; if (!e.target.closest("input,textarea,select,.ie-clr")) close(true); return true; };
  T.inl = { open, close, handled, has: (row) => !!cur && cur.row === row };
})();
