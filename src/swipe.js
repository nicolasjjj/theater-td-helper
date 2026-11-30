// 從螢幕最左邊往右滑 = 回上一頁（關掉最上面的小視窗、編輯框、設定，或從案子回到清單）
(function () {
  const T = window.__tdh = window.__tdh || {};
  const EDGE = 26, GO = 70;
  const vis = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden";
  const q = (s) => [...document.querySelectorAll(s)].filter(vis);

  function closeIn(el) {
    const b = [...el.querySelectorAll('.shx, #shClose, .mg-x, [data-x], [aria-label="關閉"], .tdh-back, #closeModal')].find(vis)
      || [...el.querySelectorAll("button")].find(x => vis(x) && /^(關閉|取消)$/.test(x.textContent.trim()));
    if (b) { b.click(); return true; }
    if (el.classList.contains("show")) { el.classList.remove("show"); return true; }
    return false;
  }

  // 由上往下找「最上層」可以關的東西
  function backTarget() {
    const shot = document.getElementById("shotLayer");
    if (shot && shot.classList.contains("show")) return () => shot.click();
    const modal = q(".modal.show, .modal.on")[0];
    if (modal) return () => closeIn(modal);
    const mgm = q(".mg-modal").pop();
    if (mgm) return () => closeIn(mgm);
    const sheet = q(".psheet.show, .show:has(> .sh-in)").pop();
    if (sheet) return () => closeIn(sheet);
    const ie = q(".ie-ed.open").pop();
    if (ie) return () => closeIn(ie);
    const ov = q(".tdh-ov").pop();
    if (ov) return () => closeIn(ov);
    const dr = q(".tdh-drawer.open")[0];
    if (dr) return () => { const sh = dr.querySelector(".sh"); if (sh) sh.click(); else dr.classList.remove("open"); };
    const hb = document.getElementById("mgHBack");
    if (hb && !hb.hidden && vis(hb)) return () => hb.click();
    // 已經在最上層：打開左邊選單
    if (T.openDrawer && !document.querySelector(".tdh-intro, .tdh-setup")) return () => T.openDrawer();
    return null;
  }

  const css = document.createElement("style");
  css.textContent = `.tdh-swipe{position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:var(--card,#fff);color:var(--accent,#2f5d50);
    box-shadow:0 3px 14px rgba(0,0,0,.18);display:flex;align-items:center;justify-content:center;z-index:100000;pointer-events:none;opacity:0;transition:background .15s,color .15s}
    .tdh-swipe.go{background:var(--accent,#2f5d50);color:#fff}
    .tdh-swipe svg{width:22px;height:22px}`;
  document.head.appendChild(css);
  let tip = null;
  const getTip = () => { if (!tip) { tip = document.createElement("div"); tip.className = "tdh-swipe"; tip.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>'; document.body.appendChild(tip); } return tip; };

  let x0 = null, y0 = 0, dx = 0, lock = null;
  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    x0 = (e.touches.length === 1 && t.clientX <= EDGE) ? t.clientX : null; y0 = t.clientY; dx = 0; lock = null;
  }, { passive: true, capture: true });
  document.addEventListener("touchmove", (e) => {
    if (x0 === null) return;
    const t = e.touches[0]; dx = t.clientX - x0; const dy = t.clientY - y0;
    if (lock === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) lock = dx > Math.abs(dy) ? "x" : "y";
    if (lock !== "x") return;
    if (e.cancelable) e.preventDefault();
    const p = Math.min(dx, 110), el = getTip();
    el.style.transform = `translate(${p * 0.55}px, ${y0}px) scale(${0.6 + 0.4 * Math.min(1, dx / GO)})`;
    el.style.opacity = Math.min(1, dx / 40);
    el.classList.toggle("go", dx >= GO);
  }, { passive: false, capture: true });
  const end = () => {
    if (x0 !== null && lock === "x") {
      if (tip) { tip.style.transition = "opacity .18s, transform .18s"; tip.style.opacity = 0; setTimeout(() => { if (tip) tip.style.transition = ""; }, 200); }
      if (dx >= GO) { const go = backTarget(); if (go) go(); }
    }
    x0 = null; lock = null; dx = 0;
  };
  document.addEventListener("touchend", end, { capture: true });
  document.addEventListener("touchcancel", end, { capture: true });
  T.swipeBack = () => { const go = backTarget(); if (go) go(); return !!go; };
})();
