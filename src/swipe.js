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

// ---------- 列表左右滑（2026-12-03）：案子卡片、問人紀錄共用 ----------
// 參考 Claude App：手指在哪、卡片就在哪（不會一開始先跳一下）；放開時看位置和手指速度，用彈簧曲線滑到定位。
// 彩色底一直鋪在後面不改寬度，只有卡片和圖示在動，才不會一抖一抖。
// o = { wrap, row, W, right: { el }, left: { el } }（按按鈕才動作，滑到底不會自動執行）；el 裡面放 <i class="sw-ic">圖示</i>
(function () {
  const T = window.__tdh = window.__tdh || {};
  const EASE = "cubic-bezier(.25,.8,.3,1)";   // 很快出發、慢慢停下（接近 iOS 的彈簧）
  let current = null;   // 同時只開一列
  T.swipeRow = (o) => {
    const { wrap, row } = o, W = o.W || 88, R = o.right, L = o.left;
    const icR = R && R.el.querySelector(".sw-ic"), icL = L && L.el.querySelector(".sw-ic");
    let x = 0, x0 = null, y0 = 0, base = 0, lock = null, raf = 0, want = 0, hist = [], suppress = 0, endT = 0;
    const width = () => wrap.offsetWidth || 360;
    const paint = (v, dur) => {
      x = v; const tr = dur ? `transform ${dur}s ${EASE}` : "none";
      row.style.transition = tr; row.style.transform = v ? `translate3d(${v}px,0,0)` : "translate3d(0,0,0)";
      if (icR) { icR.style.transition = tr; icR.style.transform = `translate3d(${Math.max(0, (W + v) / 2)}px,0,0)`; }   // 圖示待在露出來那塊的正中間
      if (icL) { icL.style.transition = tr; icL.style.transform = `translate3d(${Math.min(0, (v - W) / 2)}px,0,0)`; }
      clearTimeout(endT);
      if (v < 0) { wrap.classList.add("sw-r"); wrap.classList.remove("sw-l"); }
      else if (v > 0) { wrap.classList.add("sw-l"); wrap.classList.remove("sw-r"); }
      else if (!dur) wrap.classList.remove("sw-r", "sw-l");
      else endT = setTimeout(() => { if (!x) wrap.classList.remove("sw-r", "sw-l"); }, dur * 1000 + 40);   // 滑回去的途中顏色還要在
    };
    const dur = (from, to) => { const d = Math.abs(to - from); return d ? Math.min(0.45, Math.max(0.32, d / 260)) : 0.001; };   // 固定的柔和速度，不跟著手指速度衝
    const settle = (to, v) => { const d = dur(x, to, v || 0); wrap.classList.toggle("open", to === -W); wrap.classList.toggle("openL", to === W); paint(to, d); current = to ? api : current === api ? null : current; };
    const api = { close: (v) => settle(0, v), open: (side) => settle(side === "left" ? W : -W), get x() { return x; } };
    wrap._sw = api;
    paint(0);
    row.addEventListener("touchstart", (e) => {
      if (current && current !== api) current.close();
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; lock = null; hist = [];
      // 還在滑的途中又按住：從畫面上的位置接著滑
      const m = getComputedStyle(row).transform; base = m && m !== "none" ? new DOMMatrixReadOnly(m).m41 : 0;
      if (Math.abs(base - x) > 1) paint(base);
    }, { passive: true });
    row.addEventListener("touchmove", (e) => {
      if (x0 === null) return;
      const t = e.touches[0], mx = t.clientX - x0, my = t.clientY - y0;
      if (lock === null) {
        if (Math.abs(mx) + Math.abs(my) < 6) return;
        lock = Math.abs(mx) > Math.abs(my) ? "x" : "y";
        if (lock === "x") { x0 = t.clientX; base = x; wrap.classList.add("sw-drag"); }   // 從這裡開始算，卡片不會先跳一段
      }
      if (lock !== "x") return;
      if (e.cancelable) e.preventDefault();
      let v = base + (t.clientX - x0);
      if (!R) v = Math.max(0, v); if (!L) v = Math.min(0, v);
      // 2026-12-03：快到按鈕寬度就開始變緊、慢慢停下：前一半跟著手指，之後越來越慢，最多只超過按鈕寬度 4px
      const S = W * 0.5, C = W + 4 - S;   // 從 S 開始減速，最遠停在 S＋C；接得很順（減速一開始速度跟手指一樣）
      const soft = (a) => a <= S ? a : S + C * (1 - Math.exp(-(a - S) / C));
      v = v < 0 ? -soft(-v) : soft(v);
      if (!R && !L) v = 0;
      want = v; const now = performance.now(); hist.push([now, t.clientX]); while (hist.length > 2 && now - hist[0][0] > 90) hist.shift();
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(follow); }
    }, { passive: false });
    // 卡片不是直接跳到手指位置，而是每一格畫面追上一段（像有一點重量），手指的小抖動就不會傳到畫面上
    let last = 0;
    function follow(now) {
      raf = 0; if (lock !== "x") return;
      const k = 1 - Math.pow(1 - 0.38, Math.min(4, (now - last) / 16.7)); last = now;   // 每 1/60 秒追上 38%
      const nx = Math.abs(want - x) < 0.3 ? want : x + (want - x) * k;
      paint(nx);
      if (Math.abs(want - x) > 0.3) raf = requestAnimationFrame(follow);
    }
    const end = () => {
      if (x0 === null) return; x0 = null;
      if (lock !== "x") return;
      lock = null; wrap.classList.remove("sw-drag");
      if (raf) { cancelAnimationFrame(raf); raf = 0; }   // 從畫面上現在的位置柔和滑到定位，不先跳到手指那裡
      suppress = Date.now();
      const a = hist[0], b = hist[hist.length - 1], vel = a && b && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0;   // px/ms，負的是往左
      // 不再「滑到底直接執行」：只會停在按鈕露出來的位置，要按按鈕才動作
      let to = 0;
      if (Math.abs(vel) > 1) {   // 明顯用甩的才看方向（降低敏感度）
        if (vel < 0) to = want > 0 ? 0 : (R ? -W : 0);
        else to = want < 0 ? 0 : (L ? W : 0);
      } else to = want < -W * 0.5 && R ? -W : want > W * 0.5 && L ? W : 0;   // 用手指的位置判斷，不是畫面上還在追的位置
      settle(to, vel);
    };
    row.addEventListener("touchend", end); row.addEventListener("touchcancel", end);
    // 剛滑完不算點擊；已經滑開時點卡片 = 收回去
    row.addEventListener("click", (e) => {
      if (Date.now() - suppress < 400) { e.stopPropagation(); e.preventDefault(); return; }
      if (x !== 0) { e.stopPropagation(); e.preventDefault(); api.close(); }
    }, true);
    return api;
  };
  const css = document.createElement("style");
  css.textContent = `.sw-ic{flex:0 0 auto;width:88px;height:100%;display:flex;align-items:center;justify-content:center;font-style:normal;will-change:transform;pointer-events:none}`;
  document.head.appendChild(css);
})();
