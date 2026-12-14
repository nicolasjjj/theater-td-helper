// 劇場幫幫｜打卡能量粒子（2026-12-15）：今天打卡完成 → 粒子從今天的卡片散出、匯入上方進度條，慢慢灌滿
// 測試中：只有冠佑（T.isOwner）看得到
(() => {
  const T = window.__tdh = window.__tdh || {};
  const COLORS = ["#7fd1a8", "#f2c46d", "#ef8a5b"];
  const N = 90;
  let running = null;

  const sprite = (color) => {
    const c = document.createElement("canvas"); c.width = c.height = 48;
    const g = c.getContext("2d"), r = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    r.addColorStop(0, "#fff"); r.addColorStop(.18, color); r.addColorStop(.45, color + "66"); r.addColorStop(1, color + "00");
    g.fillStyle = r; g.fillRect(0, 0, 48, 48); return c;
  };
  const out = (t) => 1 - Math.pow(1 - t, 3);
  const inn = (t) => t * t * t;
  const fmt = (n) => String(Math.round(n * 2) / 2);
  const bar = () => document.querySelector("#pSum .prog-b i");
  const num = () => { const el = document.querySelector("#pSum .sum-n"); return el && el.firstChild; };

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
    const sprites = COLORS.map(sprite);
    const box = card.getBoundingClientRect();

    const ps = Array.from({ length: N }, (_, i) => {
      const x = box.left + Math.random() * box.width, y = box.top + Math.random() * box.height;
      const a = Math.atan2(y - (box.top + box.height / 2), x - (box.left + box.width / 2)) + (Math.random() - .5);
      const d = 30 + Math.random() * 70;
      return {
        x, y, mx: x + Math.cos(a) * d, my: y + Math.sin(a) * d,
        wait: Math.random() * 250, burst: 420 + Math.random() * 200,
        go: 650 + (i / N) * 1100 + Math.random() * 200,   // 一顆接一顆出發 → 慢慢灌
        bend: (Math.random() - .5) * 160, size: 8 + Math.random() * 12, s: sprites[i % 3], hit: false,
      };
    });

    let hits = 0, shown = 0, t0 = null, raf = 0, last = null;
    const stop = () => {
      cancelAnimationFrame(raf); cv.remove(); running = null;
      const f = bar(), n = num();
      if (f) { f.style.transition = ""; f.style.width = end * 100 + "%"; f.style.filter = ""; }
      if (n) n.nodeValue = fmt(to);
    };
    running = stop;

    const frame = (now) => {
      if (t0 === null) t0 = last = now;
      const t = now - t0, dt = Math.min(50, now - last); last = now;
      const f = bar();   // 畫面中途可能重畫，每一格重新抓
      if (!f || !f.offsetParent) return stop();
      const track = f.parentElement.getBoundingClientRect();
      const tx = track.left + track.width * (start + (end - start) * shown), ty = track.top + track.height / 2;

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
        g.drawImage(p.s, x - s, y - s, s * 2, s * 2);
      }

      shown += (hits / N - shown) * Math.min(1, dt / 140);
      f.style.transition = "none";
      f.style.width = (start + (end - start) * shown) * 100 + "%";
      f.style.filter = `brightness(${1 + .35 * Math.min(1, shown * 2)})`;
      const n = num(); if (n) n.nodeValue = fmt(from + (to - from) * shown);
      if (hits && alive) { g.globalAlpha = .55 + .25 * Math.sin(t / 70); g.drawImage(sprites[1], tx - 16, ty - 16, 32, 32); g.globalAlpha = 1; }

      if (alive || shown < .995) raf = requestAnimationFrame(frame); else stop();
    };
    raf = requestAnimationFrame(frame);
  }

  T.energy = { punched };
})();
