// 從螢幕最左邊往右滑 = 回上一頁：整個畫面跟著手指移動（沒有箭頭），放開時超過一定距離或滑得夠快就回去
//   最上面的小視窗／編輯框／設定 → 整片跟著手指滑走
//   案子 → 內容跟著手指滑走，回到清單
//   已經在最上層 → 左邊選單跟著手指拉出來
(function () {
  const T = window.__tdh = window.__tdh || {};
  const EDGE = 30;
  const vis = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden";
  const q = (s) => [...document.querySelectorAll(s)].filter(vis);

  function closeIn(el) {
    const b = [...el.querySelectorAll('.shx, #shClose, .mg-x, [data-x], [aria-label="關閉"], .tdh-back, #closeModal')].find(vis)
      || [...el.querySelectorAll("button")].find(x => vis(x) && /^(關閉|取消)$/.test(x.textContent.trim()));
    if (b) { b.click(); return true; }
    if (el.classList.contains("show")) { el.classList.remove("show"); return true; }
    return false;
  }

  // 由上往下找「最上層」可以關的東西：{ els: 要跟著手指動的元素, go: 真的回上一頁, inst: 回去後馬上歸位 }
  function backTarget() {
    const L = (el, go) => ({ els: [el], go });
    const shot = document.getElementById("shotLayer");
    if (shot && shot.classList.contains("show")) return L(shot, () => shot.click());
    const modal = q(".modal.show, .modal.on")[0];
    if (modal) return L(modal, () => closeIn(modal));
    const mgm = q(".mg-modal").pop();
    if (mgm) return L(mgm, () => closeIn(mgm));
    const sheet = q(".psheet.show, .show:has(> .sh-in)").pop();
    if (sheet) return L(sheet, () => closeIn(sheet));
    const ie = q(".ie-ed.open").pop();
    if (ie) return L(ie, () => closeIn(ie));
    const ov = q(".tdh-ov").pop();
    if (ov) return L(ov, () => closeIn(ov));
    if (document.querySelector(".tdh-drawer.open, .tdh-tour")) return null;
    const hb = document.getElementById("mgHBack");
    if (hb && !hb.hidden && vis(hb)) {
      const mg = hb.closest(".mg");
      return { els: mg ? [...mg.children].filter(e => !e.classList.contains("mg-add")) : [], go: () => hb.click(), inst: true };
    }
    // 已經在最上層：左邊選單跟著手指拉出來
    if (T.drawerDrag && !document.querySelector(".tdh-intro, .tdh-setup")) return { drawer: true };
    return null;
  }

  let x0 = null, y0 = 0, dx = 0, lock = null, tg = null, W = 1, hist = [];
  const ease = "cubic-bezier(.2,.8,.2,1)";
  function setX(x, anim) {
    tg.els.forEach(el => {
      el.style.transition = anim ? `transform ${anim}ms ${ease}` : "none";
      el.style.transform = x ? `translateX(${x}px)` : "";
      el.style.boxShadow = x ? "-10px 0 28px rgba(0,0,0,.18)" : "";
      el.style.willChange = x ? "transform" : "";
    });
  }
  function clear(t) { t.els.forEach(el => { el.style.transition = ""; el.style.transform = ""; el.style.boxShadow = ""; el.style.willChange = ""; }); }

  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    const inSheet = e.target && e.target.closest && e.target.closest(".ak-ov, .psheet.show, .tdh-tour");   // 彈出視窗裡的左右滑是給視窗用的
    x0 = (e.touches.length === 1 && t.clientX <= EDGE && !inSheet) ? t.clientX : null; y0 = t.clientY; dx = 0; lock = null; tg = null; hist = [];
  }, { passive: true, capture: true });

  document.addEventListener("touchmove", (e) => {
    if (x0 === null) return;
    const t = e.touches[0]; dx = Math.max(0, t.clientX - x0); const dy = t.clientY - y0;
    if (lock === null && (Math.abs(t.clientX - x0) > 8 || Math.abs(dy) > 8)) {
      lock = (t.clientX - x0) > Math.abs(dy) ? "x" : "y";
      if (lock === "x") {
        tg = backTarget(); W = window.innerWidth || 390;
        if (!tg) lock = "none";
        else if (tg.drawer) { if (!T.drawerDrag.start()) { tg = null; lock = "none"; } else W = T.drawerDrag.width(); }
      }
    }
    if (lock !== "x") return;
    if (e.cancelable) e.preventDefault();
    hist.push([t.clientX, e.timeStamp]); if (hist.length > 5) hist.shift();
    if (tg.drawer) T.drawerDrag.move(Math.min(1, dx / W));
    else setX(dx);
  }, { passive: false, capture: true });

  const end = () => {
    if (x0 !== null && lock === "x" && tg) {
      let v = 0; if (hist.length > 1) { const a = hist[0], b = hist[hist.length - 1]; v = (b[0] - a[0]) / Math.max(1, b[1] - a[1]); }
      const go = dx > W * 0.35 || (v > 0.45 && dx > 24);
      const t = tg;
      if (t.drawer) T.drawerDrag.end(go);
      else if (go) {
        setX(W, 200);
        setTimeout(() => {
          t.go();
          if (t.inst) clear(t); else setTimeout(() => clear(t), 420);
        }, 190);
      } else { setX(0, 220); setTimeout(() => clear(t), 240); }
    }
    x0 = null; lock = null; dx = 0; tg = null;
  };
  document.addEventListener("touchend", end, { capture: true });
  document.addEventListener("touchcancel", end, { capture: true });
  T.swipeBack = () => { const t = backTarget(); if (!t) return false; if (t.drawer) T.openDrawer && T.openDrawer(); else t.go(); return true; };
})();
