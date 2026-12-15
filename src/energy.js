// 劇場幫幫｜打卡能量粒子（2026-12-15）：今天打卡完成 → 粒子從今天那格右上角的段數噴出、匯入上方的累積段數，數字跟著漲縮
// 測試中：只有冠佑（T.isOwner）看得到
(() => {
  const T = window.__tdh = window.__tdh || {};
  const COLORS = ["#2fae78", "#eea928", "#ea6a38"];   // 實心顆粒，不發光
  const MORE = ["#f5c518", "#4aa3ff", "#d65bd6", "#ffffff"];   // 誤餐加碼：第 1、2、3、4 次起多一種顏色
  const BEAT = 170, POP = 260;   // 上方累積段數：一次漲縮、最後鼓一下的毫秒數
  const HOLD = 850;   // 今天那格右上角的段數：放大後停留的毫秒數，停留結束粒子才飛過去
  const levels = {};   // 每一天加碼過幾次（打卡完 0，之後每多選一次誤餐 +1，效果一次比一次華麗）
  let srcEl = null, srcTimer = 0;
  let running = null;

  const out = (t) => 1 - Math.pow(1 - t, 3);
  const inn = (t) => t * t * t;
  const fmt = (n) => String(Math.round(n * 4) / 4);
  const num = () => { const el = document.querySelector("#pSum .sum-n"); return el && el.firstChild; };
  // 漲縮：上方只有累積段數這個數字在動
  const pulse = (w) => {
    const big = document.querySelector("#pSum .sum-n");
    if (big) { big.style.transformOrigin = "left bottom"; big.style.width = "max-content"; big.style.transform = w ? `scale(${1 + .4 * w})` : ""; }
  };

  // 收尾：數字縮回後，暗示一下「再撐幾天」那一行和進度條（只有跑完整段才會）
  const nudge = () => {
    if (!document.getElementById("tdhNudgeCss")) {
      const s = document.createElement("style"); s.id = "tdhNudgeCss";
      s.textContent = `@keyframes tdhNudgeT{0%,100%{transform:scale(1)}12%{transform:scale(1.4)}24%{transform:scale(1)}36%{transform:scale(1.32)}48%{transform:scale(1)}60%{transform:scale(1.25)}72%{transform:scale(1)}84%{transform:scale(1.18)}}
        @keyframes tdhNudgeB{0%,100%{box-shadow:0 0 0 0 transparent}40%{box-shadow:0 0 10px 2px var(--accent)}}
        #pSum .prog-t span:last-child.tdh-nudge{display:inline-block;transform-origin:right center;animation:tdhNudgeT 1.8s ease-in-out}
        #pSum .prog-b i.tdh-nudge{animation:tdhNudgeB 1.3s ease-in-out 2}`;
      document.head.appendChild(s);
    }
    setTimeout(() => {
      document.querySelectorAll("#pSum .prog-t span:last-child, #pSum .prog-b i").forEach(e => {
        e.classList.add("tdh-nudge"); setTimeout(() => e.classList.remove("tdh-nudge"), 3200);
      });
    }, 150);
  };

  // day：今天那一格的 index；from／to：打卡前後的累積段數
  async function go(day, from, to, level) {
    try {
      if (!T.isOwner || !(await T.isOwner())) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      play(day, from, to, level);
    } catch (e) { console.warn(e); }
  }
  // 第一次打卡（上下班選好）：從頭算起
  function punched(day, from, to, key) { levels[key] = 0; return go(day, from, to, 0); }
  // 之後每多選一次誤餐（段數變多）：再來一次，一次比一次華麗
  function more(day, from, to, key) { levels[key] = (levels[key] || 0) + 1; return go(day, from, to, levels[key]); }

  // 來源那格的段數可能被上方黏住的「我目前累積」或下方卡片擋住：先捲到看得到的位置，捲完再開始噴
  const reveal = (el) => {
    const sticks = [...document.querySelectorAll(".pstick")].map(e => e.getBoundingClientRect()).filter(b => b.height && b.top < 200);
    const topLim = Math.max(70, ...sticks.map(b => b.bottom + 14)), botLim = innerHeight - 110, r = el.getBoundingClientRect();
    if (r.top < topLim) { window.scrollBy({ top: r.top - topLim - 24, behavior: "smooth" }); return true; }
    if (r.bottom > botLim) { window.scrollBy({ top: r.bottom - botLim + 24, behavior: "smooth" }); return true; }
    return false;
  };

  function play(day, from, to, L) {
    if (running) running();
    const source = document.querySelector(`#punchView .day[data-i="${day}"] .big`), first = num();
    if (!source || !first) return;
    first.nodeValue = fmt(from); pulse(0);
    if (reveal(source)) { const stop0 = () => { clearTimeout(tm); running = null; const n = num(); if (n) n.nodeValue = fmt(to); }; const tm = setTimeout(() => { running = null; launch(source, from, to, L); }, 420); running = stop0; return; }
    launch(source, from, to, L);
  }

  function star(g, x, y, r) {   // 四角星
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * .38 : r * 1.5; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }

  function launch(source, from, to, L) {
    const first = num(); if (!first) return;
    const lv = Math.min(L || 0, 5), N = Math.min(60 + 40 * lv, 260);
    const PAL = COLORS.concat(MORE.slice(0, lv)), SCALE = Math.min(2.4, 1.5 + .15 * lv), HOLDMS = HOLD;
    const RINGS = 1 + Math.min(lv, 3), SWELL = 1.3 + .22 * lv, SPARKS = lv ? 14 + 8 * lv : 0, SPARK_MS = 650;

    const cv = document.createElement("canvas"), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;z-index:9400`;
    document.body.appendChild(cv);
    const g = cv.getContext("2d"); g.scale(dpr, dpr);
    const box = source.getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    // 來源那格的段數：放大、停住，粒子噴完才慢慢縮回
    clearTimeout(srcTimer); if (srcEl && srcEl !== source) srcEl.style.transform = "";
    srcEl = source; source.style.transition = "transform .25s cubic-bezier(.2,.8,.2,1)"; source.style.transformOrigin = "right top"; source.style.transform = `scale(${SCALE})`;
    srcTimer = setTimeout(() => { source.style.transition = "transform .45s ease-in-out"; source.style.transform = ""; }, HOLDMS);

    const ps = Array.from({ length: N }, (_, i) => {
      const x = box.left + Math.random() * box.width, y = box.top + Math.random() * box.height;
      const a = Math.atan2(y - cy, x - cx) + (Math.random() - .5);
      const d = (20 + Math.random() * 50) * (1 + .3 * lv);
      return {
        x, y, mx: x + Math.cos(a) * d, my: y + Math.sin(a) * d,
        wait: Math.random() * 80, burst: 180 + Math.random() * 100,
        fs: HOLDMS + (i / N) * 200,   // 停留結束才出發，一顆接一顆
        go: 260 + (i / N) * 500 + Math.random() * 80, ph: Math.random() * 6.28,
        bend: (Math.random() - .5) * 90, size: 2.5 + Math.random() * 3, color: PAL[i % PAL.length], hit: false, star: lv >= 2 && i % 3 === 0,
      };
    });

    let hits = 0, shown = 0, t0 = null, raf = 0, last = null, firstHit = null, doneAt = null, sparks = null, lastTx = 0, lastTy = 0;
    const stop = () => {
      cancelAnimationFrame(raf); cv.remove(); running = null;
      pulse(0);
      const n = num(); if (n) n.nodeValue = fmt(to);
    };
    running = stop;

    const frame = (now) => {
      if (t0 === null) t0 = last = now;
      const t = now - t0, dt = Math.min(50, now - last); last = now;
      const el = document.querySelector("#pSum .sum-n");   // 畫面中途可能重畫，每一格重新抓
      if (!el || !el.offsetParent) return stop();
      const goal = el.getBoundingClientRect();
      const tx = goal.left + goal.width * .35, ty = goal.top + goal.height / 2;   // 匯入段數這個數字
      lastTx = tx; lastTy = ty;

      g.clearRect(0, 0, W, H);
      // 來源標記：段數那一格先有一圈往外擴散的圓環，就算數字被擋住，也看得出粒子從哪裡來
      for (let r = 0; r < RINGS; r++) {   // 加碼越多次，圓環越多圈
        const tt = t - r * 140; if (tt < 0 || tt >= 420) continue;
        const u = tt / 420, r0 = Math.max(box.width, box.height) / 2 + 4;
        g.save(); g.globalAlpha = 1 - u; g.lineWidth = 3 * (1 - u) + 1; g.strokeStyle = PAL[r % PAL.length];
        g.beginPath(); g.arc(cx, cy, r0 + out(u) * (26 + 8 * lv), 0, Math.PI * 2); g.stroke();
        if (!r) { g.globalAlpha = .28 * (1 - u); g.fillStyle = COLORS[0]; g.beginPath(); g.arc(cx, cy, r0 + 4, 0, Math.PI * 2); g.fill(); }
        g.restore();
      }
      let alive = 0;
      for (const p of ps) {
        if (p.hit) continue;
        alive++;
        const k = t - p.wait; if (k < 0) continue;
        let x, y, s = p.size;
        if (k < p.burst) { const e = out(k / p.burst); x = p.x + (p.mx - p.x) * e; y = p.y + (p.my - p.y) * e; }
        else if (t < p.fs) { x = p.mx + Math.sin(t / 150 + p.ph) * 3; y = p.my + Math.cos(t / 170 + p.ph) * 3; }   // 停留期間在原地閃動
        else {
          const u = (t - p.fs) / p.go;
          if (u >= 1) { p.hit = true; hits++; continue; }
          const e = inn(u);
          x = p.mx + (tx - p.mx) * e + Math.sin(u * Math.PI) * p.bend; y = p.my + (ty - p.my) * e;
          s *= 1 - .55 * e;
        }
        g.fillStyle = p.color;
        if (p.star) star(g, x, y, s * 1.1); else { g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill(); }
      }
      // 加碼過的：粒子全部進完時，在累積段數那裡再迸出一圈火花
      if (!alive && SPARKS && !sparks) sparks = { at: t, list: Array.from({ length: SPARKS }, (_, i) => ({ a: Math.random() * 6.28, d: 28 + Math.random() * (40 + 14 * lv), s: 1.6 + Math.random() * 2.4, c: PAL[i % PAL.length], st: i % 2 === 0 })) };
      if (sparks) {
        const u = (t - sparks.at) / SPARK_MS;
        if (u < 1) for (const q of sparks.list) {
          g.globalAlpha = 1 - u; g.fillStyle = q.c;
          const px = lastTx + Math.cos(q.a) * q.d * out(u), py = lastTy + Math.sin(q.a) * q.d * out(u);
          if (q.st && lv >= 2) star(g, px, py, q.s); else { g.beginPath(); g.arc(px, py, q.s * (1 - .4 * u), 0, Math.PI * 2); g.fill(); }
        }
        g.globalAlpha = 1;
      }

      shown += (hits / N - shown) * Math.min(1, dt / 80);
      // 粒子進來的期間一漲一縮；全部進完再鼓一下收尾
      if (hits && firstHit === null) firstHit = t;
      if (!alive && doneAt === null) doneAt = t;
      let swell = 0;
      if (doneAt !== null) swell = SWELL * Math.sin(Math.PI * Math.min(1, (t - doneAt) / (POP + 60 * lv)));
      else if (firstHit !== null) swell = .5 - .5 * Math.cos((t - firstHit) / BEAT * Math.PI * 2);
      pulse(swell);
      const n = num(); if (n) n.nodeValue = fmt(from + (to - from) * shown);

      if (alive || shown < .995 || t - doneAt < POP + 60 * lv || (sparks && t - sparks.at < SPARK_MS)) raf = requestAnimationFrame(frame); else { stop(); if (!lv) nudge(); }   // 「再撐幾天」只有第一次打卡才暗示，誤餐加碼不用
    };
    raf = requestAnimationFrame(frame);
  }

  T.energy = { punched, more };
})();
