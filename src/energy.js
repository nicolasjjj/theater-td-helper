// 劇場幫幫｜打卡能量粒子（2026-12-15）：今天打卡完成 → 粒子從今天的卡片散出、匯入上方的累積段數，整塊卡片跟著漲縮
// 測試中：只有冠佑（T.isOwner）看得到
(() => {
  const T = window.__tdh = window.__tdh || {};
  const COLORS = ["#2fae78", "#eea928", "#ea6a38"];   // 實心顆粒，不發光
  const N = 90, BEAT = 300, POP = 420;   // 一次漲縮、最後鼓一下的毫秒數
  let running = null;

  const out = (t) => 1 - Math.pow(1 - t, 3);
  const inn = (t) => t * t * t;
  const fmt = (n) => String(Math.round(n * 4) / 4);
  const bar = () => document.querySelector("#pSum .prog-b i");
  const num = () => { const el = document.querySelector("#pSum .sum-n"); return el && el.firstChild; };
  // 漲縮：整塊卡片微微鼓起，累積段數放大得更明顯
  const pulse = (w) => {
    const card = document.querySelector("#pSum .sum"), big = document.querySelector("#pSum .sum-n");
    if (card) card.style.transform = w ? `scale(${1 + .035 * w})` : "";
    if (big) { big.style.transformOrigin = "left bottom"; big.style.width = "max-content"; big.style.transform = w ? `scale(${1 + .4 * w})` : ""; }
  };

  // day：今天那一格的 index；from／to：打卡前後的累積段數
  async function punched(day, from, to) {
    try {
      if (!T.isOwner || !(await T.isOwner())) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      play(day, from, to);
    } catch (e) { console.warn(e); }
  }

  function play(day, from, to) {
    if (running) running();
    const card = document.querySelector(`#punchView .day[data-i="${day}"]`), fill = bar();
    if (!card || !fill) return;
    const end = parseFloat(window.__progW) || 0;
    const days = document.querySelectorAll("#punchView .day").length || 1;
    const start = Math.max(0, end - Math.max(1 / days, .12));   // 至少退 12%，灌注才看得出來

    const cv = document.createElement("canvas"), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;z-index:9400`;
    document.body.appendChild(cv);
    const g = cv.getContext("2d"); g.scale(dpr, dpr);
    const box = card.getBoundingClientRect();

    const ps = Array.from({ length: N }, (_, i) => {
      const x = box.left + Math.random() * box.width, y = box.top + Math.random() * box.height;
      const a = Math.atan2(y - (box.top + box.height / 2), x - (box.left + box.width / 2)) + (Math.random() - .5);
      const d = 30 + Math.random() * 70;
      return {
        x, y, mx: x + Math.cos(a) * d, my: y + Math.sin(a) * d,
        wait: Math.random() * 250, burst: 420 + Math.random() * 200,
        go: 650 + (i / N) * 1100 + Math.random() * 200,   // 一顆接一顆出發 → 慢慢灌
        bend: (Math.random() - .5) * 160, size: 2.5 + Math.random() * 3, color: COLORS[i % 3], hit: false,
      };
    });

    let hits = 0, shown = 0, t0 = null, raf = 0, last = null, firstHit = null, doneAt = null;
    const stop = () => {
      cancelAnimationFrame(raf); cv.remove(); running = null;
      const f = bar(), n = num();
      if (f) { f.style.transition = ""; f.style.width = end * 100 + "%"; }
      pulse(0);
      if (n) n.nodeValue = fmt(to);
    };
    running = stop;

    const frame = (now) => {
      if (t0 === null) t0 = last = now;
      const t = now - t0, dt = Math.min(50, now - last); last = now;
      const f = bar();   // 畫面中途可能重畫，每一格重新抓
      if (!f || !f.offsetParent) return stop();
      const goal = document.querySelector("#pSum .sum-n").getBoundingClientRect();
      const tx = goal.left + goal.width * .35, ty = goal.top + goal.height / 2;   // 匯入段數這個數字

      g.clearRect(0, 0, W, H);
      let alive = 0;
      for (const p of ps) {
        if (p.hit) continue;
        alive++;
        const k = t - p.wait; if (k < 0) continue;
        let x, y, s = p.size;
        if (k < p.burst) { const e = out(k / p.burst); x = p.x + (p.mx - p.x) * e; y = p.y + (p.my - p.y) * e; }
        else {
          const u = (k - p.burst) / p.go;
          if (u >= 1) { p.hit = true; hits++; continue; }
          const e = inn(u);
          x = p.mx + (tx - p.mx) * e + Math.sin(u * Math.PI) * p.bend; y = p.my + (ty - p.my) * e;
          s *= 1 - .55 * e;
        }
        g.fillStyle = p.color; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
      }

      shown += (hits / N - shown) * Math.min(1, dt / 140);
      f.style.transition = "none";
      f.style.width = (start + (end - start) * shown) * 100 + "%";
      // 粒子進來的期間一漲一縮；全部進完再鼓一下收尾
      if (hits && firstHit === null) firstHit = t;
      if (!alive && doneAt === null) doneAt = t;
      let swell = 0;
      if (doneAt !== null) swell = 1.3 * Math.sin(Math.PI * Math.min(1, (t - doneAt) / POP));
      else if (firstHit !== null) swell = .5 - .5 * Math.cos((t - firstHit) / BEAT * Math.PI * 2);
      pulse(swell);
      const n = num(); if (n) n.nodeValue = fmt(from + (to - from) * shown);

      if (alive || shown < .995 || t - doneAt < POP) raf = requestAnimationFrame(frame); else stop();
    };
    raf = requestAnimationFrame(frame);
  }

  T.energy = { punched };
})();
