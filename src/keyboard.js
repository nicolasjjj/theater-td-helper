// 2026-12-23：打字、搜尋時版面不要被鍵盤擋住。
// iPhone 的鍵盤是蓋在網頁上面的，固定在畫面上的面板不會自己縮。這裡統一量鍵盤上方剩下多高，讓所有面板縮到那個範圍裡。
(() => {
  const vv = window.visualViewport; if (!vv) return;
  const root = document.documentElement;
  const SEL = "html.tdh-kb ";
  const css = document.createElement("style");
  css.textContent = `
  ${[".ak-ov", ".mg-modal", ".ak-cf", ".mg-cfm", ".tdh-ov", ".mg", ".mg.embed", ".mg.embed.d", ".tdh-home"].map(s => SEL + s).join(",")}{top:var(--kbt)!important;height:var(--kbh)!important;bottom:auto!important}
  ${SEL}.mg-modal:not(.mg-pk){padding:8px 14px!important}
  ${SEL}.ak-sh{max-height:100%!important;overflow-y:auto;padding-bottom:10px!important}
  ${SEL}.mg-pk .mg-dlg{max-height:100%!important;padding-bottom:0!important}
  ${SEL}.ak-sh>.ak-sub{display:none}
  ${SEL}.ak-sh>.ak-done:not(#mpCopy){margin-top:8px;padding:9px}
  ${SEL}.ak-body{min-height:96px}
  ${SEL}.tdh-tabbar,${SEL}.mg-add{display:none!important}`;
  document.head.appendChild(css);

  const isField = (el) => !!el && !el.classList.contains("kb-proxy") && !el.readOnly && (el.tagName === "TEXTAREA" || el.isContentEditable ||
    (el.tagName === "INPUT" && !/^(checkbox|radio|button|submit|reset|file|range|color|hidden|date|time|month|week|datetime-local)$/i.test(el.type)));
  let full = 0, open = false, timer = 0;

  // 把正在打字的格子捲到看得到的地方；搜尋框捲到上面，下面的結果才看得到
  function reveal() {
    const el = document.activeElement; if (!open || !isField(el)) return;
    let sc = el.parentElement;
    while (sc && sc !== document.body && !(/(auto|scroll)/.test(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight + 1)) sc = sc.parentElement;
    if (!sc || sc === document.body) return;
    const a = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
    if (a.height > b.height && a.top < b.bottom - 40 && a.bottom > b.top + 40) return;   // 很長的文字框：游標位置交給手機自己處理
    const isSearch = /搜尋/.test(el.placeholder || "");
    if (isSearch || a.top < b.top) sc.scrollTop += a.top - b.top - 8;
    else if (a.bottom > b.bottom) sc.scrollTop += Math.min(a.bottom - b.bottom + 12, a.top - b.top - 8);
  }
  function update() {
    const h = vv.height * (vv.scale || 1), typing = isField(document.activeElement);
    const now = Math.max(root.clientHeight, window.innerHeight);
    if (!typing || now > full) full = now;
    const was = open;
    open = typing && full - h > 120;
    if (open) { root.style.setProperty("--kbt", vv.offsetTop + "px"); root.style.setProperty("--kbh", vv.height + "px"); }
    root.classList.toggle("tdh-kb", open);
    if (open && !was) { clearTimeout(timer); timer = setTimeout(reveal, 120); }
  }
  vv.addEventListener("resize", update); vv.addEventListener("scroll", update);
  window.addEventListener("orientationchange", () => { full = 0; });
  document.addEventListener("focusin", () => { update(); clearTimeout(timer); timer = setTimeout(reveal, 350); });
  document.addEventListener("focusout", () => setTimeout(update, 60));
  // 從下面滑上來的面板：鍵盤開著時點名字、按鈕，鍵盤不要先收（面板一移位，那一下就點不到了）
  document.addEventListener("mousedown", (e) => { if (open && e.target.closest && e.target.closest(".ak-ov button")) e.preventDefault(); }, true);
})();
