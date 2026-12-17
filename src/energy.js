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

  // ===== 結案慶祝：案子最後一天打卡完成 → 全螢幕拉炮、冠軍彩帶、恭喜文字 =====
  const CELE = ["#ffd23f", "#ff5d73", "#2fae78", "#4aa3ff", "#d65bd6", "#ffffff", "#ff9f1c", "#7bdff2"];
  let cele = null;
  const rnd = (a, b) => a + Math.random() * (b - a);

  async function finale(info) {
    try {
      if (!T.isOwner || !(await T.isOwner())) return;
      setTimeout(() => celebrate(info), 2600);   // 等今天打卡的粒子動畫跑完
    } catch (e) { console.warn(e); }
  }

  function celebrate(info) {
    if (cele) cele.close();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.getElementById("tdhCeleCss")) {
      const s = document.createElement("style"); s.id = "tdhCeleCss";
      s.textContent = `@keyframes tdhCeleIn{0%{opacity:0;transform:scale(.4) translateY(30px)}60%{opacity:1;transform:scale(1.12)}100%{opacity:1;transform:scale(1)}}
        @keyframes tdhCeleShine{0%{background-position:0% 50%}100%{background-position:200% 50%}}
        @keyframes tdhCeleUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
        #tdhCele .tx{position:absolute;left:0;right:0;top:50%;transform:translateY(-58%);text-align:center;padding:0 24px;pointer-events:none;color:#fff;text-shadow:0 2px 18px rgba(0,0,0,.45)}
        #tdhCele .t1{font-size:15px;font-weight:700;letter-spacing:.08em;opacity:0;animation:tdhCeleUp .6s .5s forwards}
        #tdhCele .t2{font-size:min(72px,calc((100vw - 48px) / 6.6));white-space:nowrap;font-weight:900;line-height:1.15;margin:8px 0;background:linear-gradient(100deg,#ffe27a,#fff6c9,#ffc93c,#fff6c9,#ffe27a);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;text-shadow:none;filter:drop-shadow(0 3px 14px rgba(0,0,0,.4));opacity:0;animation:tdhCeleIn .9s cubic-bezier(.2,.9,.3,1.2) .35s forwards,tdhCeleShine 3s linear 1.2s infinite}
        #tdhCele .t3{font-size:18px;font-weight:700;opacity:0;animation:tdhCeleUp .6s 1.1s forwards}
        #tdhCele .t4{font-size:13px;opacity:0;margin-top:14px;animation:tdhCeleUp .6s 1.5s forwards;color:rgba(255,255,255,.88)}
        #tdhCele .hint{position:absolute;left:0;right:0;bottom:calc(28px + env(safe-area-inset-bottom));text-align:center;font-size:14px;color:rgba(255,255,255,.85);opacity:0;pointer-events:none;transition:opacity .6s}`;
      document.head.appendChild(s);
    }
    const ov = document.createElement("div"); ov.id = "tdhCele";
    ov.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:9500;background:rgba(14,12,30,0);transition:background .6s,opacity .6s;touch-action:manipulation";
    const cv = document.createElement("canvas"), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none`;
    const tx = document.createElement("div"); tx.className = "tx";
    const mk = (c, t) => { const e = document.createElement("div"); e.className = c; e.textContent = t; tx.appendChild(e); };
    mk("t1", info.name || "");
    mk("t2", "恭喜完成！！");
    mk("t3", "這一檔辛苦了，你是最棒的");
    if (info.days || info.seg) mk("t4", `共 ${info.days} 天・累積 ${fmt(info.seg)} 段`);
    const hint = document.createElement("div"); hint.className = "hint"; hint.textContent = "點一下畫面關閉";
    ov.append(cv, tx, hint); document.body.appendChild(ov);
    requestAnimationFrame(() => { ov.style.background = "rgba(14,12,30,.62)"; });

    const g = cv.getContext("2d"); g.scale(dpr, dpr);
    let raf = 0, closed = false, t0 = null, last = 0, canClose = false;
    const conf = [], stream = [], sparks = [], rings = [];
    const buzz = () => { try { T.haptic && T.haptic(); } catch (e) {} };

    // 一發拉炮：從 (x,y) 朝 ang（弧度）射出彩紙、冠軍彩帶、火花
    const fire = (x, y, ang, n, ribbons, power) => {
      rings.push({ x, y, t: 0 });
      for (let i = 0; i < 12; i++) { const a = ang + rnd(-.9, .9), v = rnd(200, 520); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(.35, .7), c: CELE[i % CELE.length] }); }
      for (let i = 0; i < n; i++) {
        const a = ang + rnd(-.42, .42), v = rnd(700, 1500) * power;
        conf.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: rnd(6, 11), h: rnd(9, 16), rot: rnd(0, 6.3), vr: rnd(-9, 9), fl: rnd(0, 6.3), vf: rnd(5, 12), c: CELE[(Math.random() * CELE.length) | 0], ph: rnd(0, 6.3) });
      }
      for (let i = 0; i < ribbons; i++) {
        const a = ang + rnd(-.38, .38), v = rnd(900, 1500) * power;
        stream.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tr: [], c: i % 3 === 0 ? "#ffd23f" : CELE[(Math.random() * 5) | 0], w: rnd(5, 9), amp: rnd(5, 11), ph: rnd(0, 6.3), acc: 0, dead: 0, max: 46 });
      }
      buzz();
    };
    const left = () => [0, H], right = () => [W, H], midL = () => [0, H * .55], midR = () => [W, H * .55];
    const up = (side) => side ? -Math.PI + rnd(.95, 1.15) : -rnd(.95, 1.15);   // 左下往右上／右下往左上
    // 發射時間表（秒）：一發比一發大，最後一發全場
    const plan = calm ? [] : [
      [.15, () => { fire(0, H, -1.05, 70, 5, 1); fire(W, H, -Math.PI + 1.05, 70, 5, 1); }],
      [1.0, () => { fire(0, H * .55, -.45, 50, 0, 1); fire(W, H * .55, -Math.PI + .45, 50, 0, 1); }],
      [1.9, () => { fire(0, H, -1.0, 90, 0, 1.1); fire(W, H, -Math.PI + 1.0, 90, 0, 1.1); }],
      [2.9, () => { fire(0, H * .4, -.25, 60, 0, 1.1); fire(W, H * .4, -Math.PI + .25, 60, 0, 1.1); fire(W / 2, H, -Math.PI / 2, 80, 0, 1.2); }],
      [4.0, () => { fire(0, H, -.95, 150, 7, 1.3); fire(W, H, -Math.PI + .95, 150, 7, 1.3); fire(W / 2, H, -Math.PI / 2, 120, 0, 1.3); }],
    ];
    let pi = 0, rain = 0;

    const close = () => {
      if (closed) return; closed = true; cancelAnimationFrame(raf); cele = null;
      ov.style.opacity = "0"; ov.style.background = "rgba(14,12,30,0)"; setTimeout(() => ov.remove(), 650);
    };
    cele = { close };
    ov.onclick = () => { if (canClose) close(); };
    setTimeout(() => { canClose = true; }, 1000);
    setTimeout(() => { hint.style.opacity = "1"; }, 3500);
    setTimeout(close, 20000);

    const frame = (now) => {
      if (closed) return;
      if (t0 === null) { t0 = last = now; }
      const t = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
      while (pi < plan.length && t >= plan[pi][0]) plan[pi++][1]();
      if (!calm && t > 2.2 && t < 7.5) { rain += dt * 70; while (rain >= 1) { rain--; conf.push({ x: rnd(0, W), y: -14, vx: rnd(-40, 40), vy: rnd(60, 200), w: rnd(6, 10), h: rnd(9, 15), rot: rnd(0, 6.3), vr: rnd(-6, 6), fl: rnd(0, 6.3), vf: rnd(4, 9), c: CELE[(Math.random() * CELE.length) | 0], ph: rnd(0, 6.3) }); } }

      g.clearRect(0, 0, W, H);
      // 彩帶：頭沿拋物線飛，身後拖出一條左右擺動的長帶
      for (const s of stream) {
        if (!s.dead) {
          s.vy += 760 * dt; const k = Math.exp(-.9 * dt); s.vx *= k; s.vy *= k; s.x += s.vx * dt; s.y += s.vy * dt;
          s.acc += dt; while (s.acc >= .016) { s.acc -= .016; s.tr.push([s.x, s.y]); if (s.tr.length > s.max) s.tr.shift(); }
          if (s.y > H + 60 || s.x < -80 || s.x > W + 80) s.dead = 1;
        } else { s.acc += dt; while (s.acc >= .016) { s.acc -= .016; s.tr.shift(); } }
        if (s.tr.length < 3) continue;
        g.strokeStyle = s.c; g.lineCap = "round"; g.lineJoin = "round";
        const n = s.tr.length;
        for (let i = 1; i < n; i++) {   // 越靠尾巴越細
          const a = s.tr[i - 1], b = s.tr[i], f = i / n, w1 = Math.sin(t * 9 + s.ph + i * .35) * s.amp * f, w2 = Math.sin(t * 9 + s.ph + (i + 1) * .35) * s.amp * f;
          g.lineWidth = s.w * (.25 + .75 * f); g.beginPath(); g.moveTo(a[0] + w1, a[1] + w1 * .6); g.lineTo(b[0] + w2, b[1] + w2 * .6); g.stroke();
        }
      }
      for (let i = stream.length - 1; i >= 0; i--) if (stream[i].dead && stream[i].tr.length < 3) stream.splice(i, 1);
      // 彩紙
      for (let i = conf.length - 1; i >= 0; i--) {
        const p = conf[i];
        p.vy += 520 * dt; const k = Math.exp(-1.8 * dt); p.vx *= k; p.vy *= k;
        p.x += (p.vx + Math.sin(t * 4 + p.ph) * 34) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.fl += p.vf * dt;
        if (p.y > H + 30) { conf.splice(i, 1); continue; }
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.fl)); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
      }
      // 火花與砲口圓環
      for (let i = sparks.length - 1; i >= 0; i--) {
        const q = sparks[i]; q.life += dt; if (q.life > q.max) { sparks.splice(i, 1); continue; }
        q.vy += 300 * dt; q.x += q.vx * dt; q.y += q.vy * dt; g.globalAlpha = 1 - q.life / q.max; g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, 3, 0, 6.3); g.fill();
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]; r.t += dt; if (r.t > .45) { rings.splice(i, 1); continue; }
        const u = r.t / .45; g.globalAlpha = 1 - u; g.strokeStyle = "#fff3b0"; g.lineWidth = 5 * (1 - u) + 1; g.beginPath(); g.arc(r.x, r.y, 12 + out(u) * 110, 0, 6.3); g.stroke();
      }
      g.globalAlpha = 1;

      if (t < 9 || conf.length || stream.length || sparks.length) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  T.energy = { punched, more, finale, celebrate };
})();
