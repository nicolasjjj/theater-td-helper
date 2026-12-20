// 劇場幫幫｜第一次設定與設定畫面
// 用 Google 帳號登入，資料存在劇場幫幫的雲端資料庫；以前用 Notion 或 Google 試算表的人，登入後可以把資料搬過來。
(() => {
  const T = window.__tdh;
  // 日間／夜間模式：沒選就跟著手機
  function applyTheme() {
    const t = T.cfg.theme || "", r = document.documentElement;
    if (t) r.dataset.theme = t; else delete r.dataset.theme;
    r.style.colorScheme = t || "light dark";
    const m = document.querySelector('meta[name="theme-color"]'); if (m && t) m.content = t === "dark" ? "#171614" : "#f6f4f0";
  }
  applyTheme();
  T.applyTheme = applyTheme;
  T.toast = (m) => toast(m);
  // 職稱是 Crew → 畫面自動精簡成「打卡＋我的時段明細」
  T.solo = () => /^crew$/i.test(String(T.cfg.role || "").trim());
  T.logout = () => {
    const g = T.cfg.mode === "google";
    if (!confirm(g ? "確定要登出？\n你的資料和設定都存在劇場幫幫雲端，下次登入同一個 Google 帳號就會回來。" : "確定要登出並清除這個瀏覽器裡的設定？（你的資料不會被刪除）")) return;
    ["tdh.settings.v1", "tdh.gat", "tdh.tab", "tdh.recent", "tdh.me"].forEach(k => localStorage.removeItem(k)); if (T.snap) T.snap.clear(); location.reload();
  };
  T.leadTitle = (team) => ({ "舞台組": "TD", "燈光組": "ME", "音響組": "PA", "舞監組": "SM", "服裝組": "服管" })[String(team || T.cfg.team || "").trim()] || "";
  // 灰色小問號：點一下跳出說明
  T.help = (text) => `<button type="button" class="tdh-q" data-help="${String(text).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}" aria-label="說明">?</button>`;
  // 2026-12-03：所有「?」說明都用條列：一行一點；一行裡好幾句就照「。」「；」拆開；結尾是「：」的當小標
  const helpList = (t) => { const e = (x) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const out = []; String(t || "").split(/\n+/).forEach(line => { line = line.trim().replace(/^[・•\-]\s*/, ""); if (!line) return;
      if (line[0] === "§") { out.push({ raw: line.slice(1) }); return; }   // 內部寫死的 HTML（例如標籤預覽）
      if (/：$/.test(line)) { out.push({ h: line }); return; }
      line.split(/(?<=[。；！？])/).map(x => x.trim().replace(/[。；]$/, "")).filter(Boolean).forEach(x => out.push({ li: x })); });
    let h = "", open = false; out.forEach(o => { if (o.raw) { if (open) { h += "</ul>"; open = false; } h += `<div class="tdh-popt">${o.raw}</div>`; } else if (o.h) { if (open) { h += "</ul>"; open = false; } h += `<b class="tdh-poph">${e(o.h)}</b>`; } else { if (!open) { h += "<ul>"; open = true; } h += `<li>${e(o.li)}</li>`; } });
    return h + (open ? "</ul>" : ""); };
  document.addEventListener("click", (e) => {
    const q = e.target.closest && e.target.closest(".tdh-q");
    const old = document.querySelector(".tdh-pop");
    if (old && !(e.target.closest && e.target.closest(".tdh-pop"))) old.remove();
    if (!q || (old && old.dataset.for === q.dataset.help)) { if (q) { e.preventDefault(); e.stopPropagation(); } return; }
    e.preventDefault(); e.stopPropagation();
    const pop = document.createElement("div"); pop.className = "tdh-pop"; pop.dataset.for = q.dataset.help; pop.innerHTML = helpList(q.dataset.help);
    document.body.appendChild(pop);
    const r = q.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 24);
    pop.style.width = w + "px";
    pop.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + "px";
    const below = r.bottom + 8 + pop.offsetHeight < window.innerHeight - 12;
    pop.style.top = (below ? r.bottom + 8 : r.top - 8 - pop.offsetHeight) + "px";
    pop.style.setProperty("--ax", (r.left + r.width / 2 - parseFloat(pop.style.left)) + "px");
    pop.classList.add(below ? "dn" : "up");
    requestAnimationFrame(() => pop.classList.add("in"));
  }, true);
  function toast(msg) {
    const b = document.createElement("div"); b.className = "tdh-toast"; b.textContent = msg; document.body.appendChild(b);
    requestAnimationFrame(() => b.classList.add("in")); setTimeout(() => { b.classList.remove("in"); setTimeout(() => b.remove(), 300); }, 1600);
  }
  window.TDN = () => (T.cfg.tdName || "").trim() || "我";
  window.ROLE = () => (T.cfg.role || "").trim() || "負責人";
  window.TEAM = () => (T.cfg.team || "").trim();   // 2026-12-01：組別選填，沒填就不寫組名（標題顯示「人員 Call Time」）
  const ios = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  const notionReady = () => !!T.cfg.token && !!T.cfg.db && ["cases", "crew", "troupe", "venue"].every(k => T.cfg.db[k]);
  const googleReady = () => !!T.cfg.gRefresh && !!T.cfg.cloudReady;
  const dataReady = () => (T.cfg.mode === "google" ? googleReady() : false);   // 舊的 Notion 模式：要先搬家
  const need = () => !dataReady() || !T.cfg.named;
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

  const css = `
  :root{--tdh-field:#fbfaf7;--tdh-field-bd:#ddd7cc;--tdh-soft:#ece8df;--tdh-dan-bg:#fdecea;--tdh-dan:#b3261e;--tdh-tip-bg:#fff4dc;--tdh-tip-bd:#e9c77a;--tdh-tip-ink:#5a4518;--tdh-ok:#2f7a4f;--tdh-no:#b0741f;
    --tg-blue:#e3ecf7;--tg-blue-bd:#9db8dc;--tg-blue-ink:#2c5282;--tg-yellow:#fbf1d6;--tg-yellow-bd:#e2c674;--tg-yellow-ink:#7a5a00;--tg-green:#e4f2e8;--tg-green-bd:#93c8a3;--tg-green-ink:#23784b;
    --tg-orange:#fbe8d8;--tg-orange-bd:#e6aa75;--tg-orange-ink:#9a4f0f;--tg-gray:#ecebe8;--tg-gray-bd:#bdb8ae;--tg-gray-ink:#4a463f;--tg-purple:#efe6f6;--tg-purple-bd:#c0a3d8;--tg-purple-ink:#5f3d82}
  @media (prefers-color-scheme: dark){:root{--tdh-field:#1c1b19;--tdh-field-bd:#403c36;--tdh-soft:#302d29;--tdh-dan-bg:#3a1714;--tdh-dan:#ff8a80;--tdh-tip-bg:#33270f;--tdh-tip-bd:#8a6a2a;--tdh-tip-ink:#f0d9a0;--tdh-ok:#5fe39a;--tdh-no:#ffb04d;
    --tg-blue:#1f2c3d;--tg-blue-bd:#3d5a80;--tg-blue-ink:#9cc0ea;--tg-yellow:#352c16;--tg-yellow-bd:#7a6428;--tg-yellow-ink:#e7c66a;--tg-green:#16301f;--tg-green-bd:#2e6b45;--tg-green-ink:#7fd6a0;
    --tg-orange:#3a2414;--tg-orange-bd:#8a5428;--tg-orange-ink:#f0a868;--tg-gray:#2c2a27;--tg-gray-bd:#55514a;--tg-gray-ink:#cfc9bf;--tg-purple:#2c2137;--tg-purple-bd:#6a4f86;--tg-purple-ink:#cfb2ea}}
  .tdh-ov{position:fixed;inset:0;z-index:9999;background:var(--bg);color:var(--ink);overflow:auto;-webkit-overflow-scrolling:touch;font-family:"Noto Sans TC",-apple-system,"PingFang TC","Microsoft JhengHei",sans-serif;-webkit-tap-highlight-color:transparent}
  .tdh-ov *{box-sizing:border-box}
  .tdh-in{max-width:560px;margin:0 auto;padding:calc(16px + env(safe-area-inset-top)) 14px 60px}
  .tdh-in h1{font-size:24px;font-weight:700;margin:0 0 2px}.tdh-in .sub{color:var(--muted);font-size:12px;margin:0 0 16px;line-height:1.6}
  .tdh-st{background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:14px;margin-bottom:12px}
  .tdh-st summary{color:var(--ink)}.tdh-st summary::marker{color:var(--accent)}
  .tdh-st h2{font-size:15px;font-weight:700;margin:0 0 8px;display:flex;gap:8px;align-items:center}
  .tdh-st h2 b{display:inline-flex;width:20px;height:20px;border-radius:10px;background:var(--accent);color:var(--accent-ink);font-size:12px;align-items:center;justify-content:center}
  .tdh-st ol{margin:6px 0 0;padding-left:20px;font-size:13px;line-height:1.75;color:var(--ink)}
  .tdh-st p{font-size:13px;color:var(--muted);margin:0;line-height:1.65}
  .tdh-lab{display:block;font-size:12.5px;color:var(--muted);margin:14px 2px 5px}.tdh-lab:first-of-type{margin-top:4px}
  .tdh-st a.btn,.tdh-st button{display:inline-block;border:0;border-radius:12px;padding:10px 16px;font:inherit;font-size:14px;font-weight:700;background:var(--accent);color:var(--accent-ink);text-decoration:none;margin-top:10px;cursor:pointer}
  .tdh-st button.ghost{background:transparent;border:1px solid var(--line);color:var(--ink);font-weight:500}
  .tdh-st button.danger{background:#b3261e;color:#fff}
  .tdh-st button.big{display:block;width:100%;text-align:center;padding:13px;font-size:15px}
  .tdh-st input{display:block;width:100%;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:inherit;font-size:16px;margin-top:8px;background:var(--bg);color:var(--ink);outline:none}
  .tdh-st input:focus{border-color:var(--accent)}
  .tdh-res{margin-top:10px;font-size:13px;line-height:1.8}.tdh-res .ok,.tdh-st .ok{color:var(--tdh-ok)}.tdh-res .no,.tdh-st .no{color:var(--tdh-no)}
  .tdh-err{color:var(--tdh-dan);font-size:13px;margin-top:8px}
  .tdh-pop ul{margin:0;padding-left:1.15em}.tdh-pop li{margin:3px 0}.tdh-pop .tdh-poph{display:block;margin:2px 0 2px}.tdh-pop .tdh-popt{margin:2px 0 6px}.tdh-pop .tdh-popt .tg{margin:2px 4px 2px 0!important}.tdh-head{position:relative}.st-info{position:absolute;right:0;top:50%;transform:translateY(-50%);border:0;background:transparent;color:var(--muted,#7a746a);width:40px;height:40px;display:flex;align-items:center;justify-content:center;border-radius:10px;cursor:pointer;padding:0}
  .st-card{background:var(--card,#fff);border:1px solid var(--line,#e6e1d8);border-radius:16px;margin:0 0 14px;overflow:hidden}
  .st-me{display:flex;align-items:center;gap:14px;padding:14px 16px}.st-me b{display:block;font-size:17px}.st-me small{display:block;color:var(--muted,#7a746a);font-size:13px;margin-top:2px;word-break:break-all}
  .st-av{flex:0 0 auto;width:48px;height:48px;border-radius:50%;background:var(--ink,#222);color:var(--bg,#fff);display:flex;align-items:center;justify-content:center;font-size:19px;font-weight:700;overflow:hidden}.st-av img{width:100%;height:100%;object-fit:cover}
  .st-g{font-size:13px;color:var(--muted,#7a746a);margin:18px 4px 8px;font-weight:700}
  .st-row{display:block;width:100%;border:0;background:transparent;color:inherit;font:inherit;text-align:left;padding:0;margin:0}
  .st-row+.st-row{border-top:1px solid var(--line,#e6e1d8)}
  .st-row>summary,.st-act{list-style:none;display:flex;align-items:center;gap:14px;padding:14px 16px;cursor:pointer;font-size:16px}.st-row>summary::-webkit-details-marker{display:none}
  .st-ic{flex:0 0 auto;display:flex;color:var(--ink,#222);opacity:.85}.st-l{flex:1}
  .st-chev{width:8px;height:8px;border-right:2px solid var(--muted,#999);border-bottom:2px solid var(--muted,#999);transform:rotate(45deg);transition:transform .2s;margin-right:4px}.st-chev.r,.st-row:not([open]) .st-chev{transform:rotate(-45deg)}
  .st-row[open]>summary .st-chev{transform:rotate(45deg)}
  .st-body{padding:0 16px 16px}.st-body .tdh-st{margin:0;padding:0;border:0;background:transparent;box-shadow:none}
  .st-link{display:inline-block;margin-top:8px;font-size:14px;color:var(--accent,#2f6b5a)}
  .st-outc .st-act{color:#c0392b}.st-outc .st-ic{color:#c0392b}
  .st-pop{position:absolute;right:12px;top:64px;z-index:5;min-width:250px;background:var(--card,#fff);border:1px solid var(--line,#e6e1d8);border-radius:16px;box-shadow:0 18px 40px -12px rgba(0,0,0,.35);overflow:hidden}
  .st-pop .st-ver{padding:14px 16px;font-size:15px;font-weight:700;border-bottom:6px solid var(--bg,#f4f1ec)}
  .st-pop a,.st-pop button{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:14px 16px;border:0;border-top:1px solid var(--line,#e6e1d8);background:transparent!important;color:var(--ink,#222)!important;border-radius:0!important;margin:0!important;font-weight:500!important;font:inherit;font-size:16px;text-decoration:none;cursor:pointer;text-align:left}
  .st-pop svg{color:var(--muted,#7a746a);flex:0 0 auto}
  .tdh-tip{background:var(--tdh-tip-bg);border:1px solid var(--tdh-tip-bd);border-radius:14px;padding:12px 14px;margin-bottom:12px;font-size:13px;line-height:1.7;color:var(--tdh-tip-ink)}
  .tdh-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}
  .tdh-st .tdh-chips button{margin:0;padding:5px 12px;font-size:13px;font-weight:500;border-radius:999px;background:transparent;border:1px solid var(--line);color:var(--ink)}
  .tdh-st .tdh-chips button.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink);font-weight:700}
  .tdh-who{display:grid;gap:8px;margin:2px 0 6px}
  .tdh-st .tdh-who button{display:block;width:100%;text-align:left;margin:0;padding:12px 14px;border-radius:14px;background:var(--tdh-field);border:1.5px solid var(--tdh-field-bd);color:var(--ink)}
  .tdh-st .tdh-who button b{display:block;font-size:16px}.tdh-st .tdh-who button small{display:block;font-size:13px;font-weight:400;color:var(--muted);margin-top:2px}
  .tdh-st .tdh-who button.on{border-color:var(--accent);background:var(--accent);color:var(--accent-ink)}.tdh-st .tdh-who button.on small{color:inherit;opacity:.85}
  .tdh-whonote{font-size:12.5px;color:var(--muted);margin:0 0 4px}
  .tdh-rec{display:inline-block;font-size:11px;background:var(--accent-ink);color:var(--accent);border-radius:6px;padding:1px 6px;margin-left:6px;vertical-align:1px}
  .tdh-end{margin:22px 0 6px}.tdh-end button{display:block;width:100%;margin:0!important;padding:14px 8px!important;background:#b3261e!important;color:#fff!important;border:0!important;border-radius:14px!important;font-weight:700!important;font-size:16px!important}
  .tdh-toprow{display:flex;gap:8px;align-items:stretch;margin-bottom:14px}.tdh-toprow .modes{flex:1;margin-bottom:0!important;min-width:0}
  .tdh-tools{display:flex;gap:6px}
  .tdh-tools{gap:2px}
  .tdh-gear,.mg-btn{flex:0 0 40px;width:40px;border:0;background:transparent;color:var(--ink);border-radius:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}
  .tdh-gear:active,.mg-btn:active{background:var(--line)}
  .tdh-back{flex:0 0 auto;border:0;background:transparent;color:var(--ink);padding:4px 4px 4px 0;margin-left:-6px;display:flex;align-items:center;cursor:pointer}
  #findView header #refresh{flex:0 0 auto}
  .tdh-ov a{color:var(--accent)}
  .tdh-head{display:flex;align-items:center;gap:6px;margin-bottom:14px}.tdh-head h1{margin:0}
  .tdh-done{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer}
  .tdh-seg{display:flex;background:var(--line);border-radius:12px;padding:3px;gap:2px}
  .tdh-st .tdh-seg button{flex:1;margin:0;border:0;border-radius:9px;background:transparent;color:var(--muted);font-weight:500;padding:8px 0;font-size:14px}
  .tdh-st .tdh-seg button.on{background:var(--card);color:var(--ink);font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.12)}
  /* 切換鈕：白色底塊滑過去 */
  .tdh-seg.anim{position:relative}.tdh-seg.anim .tdh-pill{position:absolute;top:3px;bottom:3px;left:0;border-radius:9px;background:var(--card);box-shadow:0 1px 4px rgba(0,0,0,.14);transition:transform .42s cubic-bezier(.34,1.45,.5,1),width .42s cubic-bezier(.34,1.45,.5,1);pointer-events:none}
  .tdh-st .tdh-seg.anim button{position:relative;z-index:1;transition:color .25s,transform .15s}.tdh-st .tdh-seg.anim button.on{background:transparent;box-shadow:none}
  .tdh-st .tdh-seg.anim button:active{transform:scale(.94)}
  .tdh-st .tdh-seg.anim button.on{animation:tdhSegPop .42s cubic-bezier(.34,1.45,.5,1)}
  @keyframes tdhSegPop{0%{transform:scale(.92)}60%{transform:scale(1.04)}100%{transform:scale(1)}}
  .tdh-toast{position:fixed;left:50%;bottom:calc(var(--tab-h,0px) + 24px + env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;z-index:10001;background:var(--ink);color:var(--bg);border-radius:999px;padding:10px 20px;font-size:14px;font-weight:600;transition:all .2s;pointer-events:none;font-family:"Noto Sans TC",sans-serif}
  .tdh-q,.tdh-ov .tdh-q,.tdh-ov button.tdh-q{display:inline-flex!important;align-items:center;justify-content:center;width:18px!important;height:18px!important;min-width:0!important;min-height:0!important;border-radius:50%!important;border:1.4px solid var(--muted)!important;background:transparent!important;color:var(--muted)!important;font:700 11px/1 -apple-system,sans-serif!important;padding:0!important;margin:0 0 0 6px!important;vertical-align:2px;cursor:pointer;opacity:.75;flex:0 0 auto;box-shadow:none!important;transform:none!important}
  .tdh-pop{position:fixed;z-index:10050;white-space:normal;background:var(--ink);color:var(--bg);font-size:13.5px;line-height:1.65;padding:11px 14px;border-radius:12px;box-shadow:0 10px 30px -8px rgba(0,0,0,.4);opacity:0;transform:translateY(4px);transition:opacity .18s,transform .22s cubic-bezier(.2,.8,.2,1)}
  .tdh-pop.in{opacity:1;transform:none}
  .tdh-pop::before{content:"";position:absolute;left:calc(var(--ax) - 6px);width:12px;height:12px;background:inherit;transform:rotate(45deg);border-radius:2px}
  .tdh-pop.dn::before{top:-5px}.tdh-pop.up::before{bottom:-5px}
  .tdh-warn{margin-top:8px;font-size:13px;line-height:1.6;background:#fff4e0;color:#7a4b12;border-radius:10px;padding:8px 11px}
  .tdh-scope{background:#fff4e0;color:#5c3a0e;border-radius:14px;padding:14px;line-height:1.65;font-size:14px}
  .tdh-scope b{color:#7a3a0e}.tdh-scope p{margin:8px 0;color:inherit}.tdh-scope button{width:100%}
  .tdh-ov .linkbtn{background:transparent!important;border:0!important;color:var(--muted)!important;text-decoration:underline;box-shadow:none!important;width:100%;padding:8px!important;font:inherit;cursor:pointer}
  .tdh-sum{font-weight:700;font-size:15px;cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px}
  .tdh-sum::-webkit-details-marker{display:none}
  .tdh-sum::before{content:"";width:7px;height:7px;border-right:2px solid currentColor;border-top:2px solid currentColor;transform:rotate(45deg);margin:0 3px 0 1px;transition:transform .25s cubic-bezier(.2,.8,.2,1);flex:0 0 auto}
  details[open]>.tdh-sum::before{transform:rotate(135deg)}
  .tdh-toast.in{transform:translate(-50%,0);opacity:1}
  #findView .totop{display:flex;flex-direction:row;white-space:nowrap;width:auto;height:auto;align-items:center;gap:6px;margin:18px auto 0;border:1px solid var(--line);background:var(--card);color:var(--muted);border-radius:999px;padding:9px 16px;font:inherit;font-size:13px;cursor:pointer}
  .tdh-peek-s{font-size:22px;font-weight:800;line-height:1.3;color:var(--accent);margin:4px 0 2px}
  .tdh-peek-s2{font-size:14px;line-height:1.5;color:var(--muted);margin:0 0 10px}
  .tdh-peek{display:flex;gap:10px;overflow-x:auto;margin:0 -14px 14px;padding:2px 14px 6px;scroll-snap-type:x mandatory;scrollbar-width:none}
  .tdh-peek::-webkit-scrollbar{display:none}
  .tdh-peek figure{margin:0;flex:0 0 33%;scroll-snap-align:start}
  .tdh-peek img{width:100%;display:block;border-radius:14px}
  .tdh-peek figcaption{font-size:12px;color:var(--muted);text-align:center;margin-top:6px;font-weight:600;line-height:1.4}
  .tdh-foot{font-size:11.5px;color:var(--muted);line-height:1.6;margin-top:6px;padding:0 4px}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  // ---------- 卡片：選擇資料放哪裡 ----------
  const PRIVACY = "你的案子、Crew、場館、劇團存在劇場幫幫的雲端資料庫（Cloudflare），用你的 Google 帳號辨識身分，只有登入同一個帳號的你讀得到、改得到。劇場幫幫不會拿你的資料做別的用途，也不會給別人。時段表試算表會建在你自己的 Google 雲端硬碟。";
  const chooseCard = () => `<div class="tdh-st" id="tdhChoose"><h2>用 Google 帳號開始</h2>
      <button class="big" id="tdhPickG">登入 Google 帳號</button>
      <p style="margin-top:8px">資料跟著你的 Google 帳號走：換手機、刪掉主畫面圖示，登入同一個帳號就回來。${T.help(PRIVACY)}</p>
      <p class="tdh-warn">💡 Google 登入畫面中，「Google 雲端硬碟檔案」那一項請打勾，之後才能把時段表匯出到你的雲端硬碟。</p>
      </div>`;
  // 第一次來、還沒看過功能預覽的人：登入頁上方放三張 App 畫面（在 LINE／IG 內建瀏覽器看過的人，網址會帶 seen=1，就不再重複）
  const peekSeen = () => {
    try { if (/[?&]seen=1\b/.test(location.search)) localStorage.setItem("tdh.peek.seen", "1"); return !!(window.__tdhPeekSeen || localStorage.getItem("tdh.peek.seen")); }
    catch (e) { return !!window.__tdhPeekSeen; }
  };
  const peekBlock = () => `<div class="tdh-peek-s">一個 App 搞定所有案子管理</div>
      <div class="tdh-peek-s2">Call 人、排班、打卡、時段表、日曆，全部在同一個地方</div>
      <div class="tdh-peek" aria-label="App 畫面預覽">
        <figure><img src="/peek/1.jpg?v=5" alt="Call 人"><figcaption>Call 人：勾案子、複製訊息</figcaption></figure>
        <figure><img src="/peek/2.jpg?v=5" alt="打卡"><figcaption>每天打卡，段數自動算</figcaption></figure>
        <figure><img src="/peek/3.jpg?v=5" alt="時段表"><figcaption>時段表一鍵變 Google 試算表</figcaption></figure>
      </div>`;
  // 以前用 Notion 的人：換新家
  const moveCard = () => `<div class="tdh-st" id="tdhChoose"><h2>劇場幫幫搬新家了 🏠</h2>
      <p>資料改存在劇場幫幫自己的雲端，不用再管 Notion 權杖，也跑得更快。${T.help(PRIVACY)}</p>
      <p style="margin-top:8px">用 Google 帳號登入後，可以一鍵把你在 Notion 的案子、Crew、場館、劇團搬過來（Notion 裡的資料不會被刪掉）。</p>
      <button class="big" id="tdhPickG">登入 Google 帳號，開始搬家</button></div>`;
  const googleCard = (force) => `<div class="tdh-st" id="tdhG"><h2>${force ? "" : "<b>1</b>"}Google 帳號${T.help("用你的 Google 帳號辨識你是誰，資料存在劇場幫幫雲端。匯出時段表時，會在你的雲端硬碟建一個「劇場幫幫」資料夾；劇場幫幫只看得到自己建的檔案，看不到你雲端硬碟裡的其他東西。")}</h2><div id="tdhGBody"><p>換景中，請稍候…</p></div></div>`;
  // 2026-12-01：組別不在第一次設定問（降低上手門檻），放在設定裡、選填
  const TEAM_HELP = "不填也能正常使用。填了之後：\n・Call Time、人員名單截圖和給製作人的訊息，標題會寫成「燈光組人員 Call Time」「燈光組人員名單」（沒填就是「人員 Call Time」）\n・不是舞台組的話，會把「裝車」相關的欄位收起來\n・Crew 會自動帶出你們組的技術頭稱呼（舞台組 TD、燈光組 ME、音響組 PA、舞監組 SM、服裝組服管）";
  const whoCard = (c, force) => `<div class="tdh-st" id="tdhWho">${force ? "" : "<h2><b>2</b>你是誰</h2>"}
        <label class="tdh-lab" for="tdhTd">你的名字${T.help("會用在打卡和時段表上，代表「你自己」那一列。")}</label>
        <input id="tdhTd" value="${esc(c.tdName || "")}" placeholder="例如：王小明">
        ${force ? `        <label class="tdh-lab">你的職稱（也可以手動填寫）${T.help("填你最常當的職稱。TD、ME、PA、SM、服管是各組的負責人：會有Call 人、打卡、結案和資料庫。選 Crew，畫面會精簡成只有打卡和你自己的時段明細。偶爾去當 Crew 或帶人，在那個案子裡把「職位」改掉就好，不用改這裡。之後隨時可以改。")}</label>
        <div class="tdh-chips" data-for="tdhRole">${["TD", "ME", "PA", "SM", "服管", "Crew"].map(x => `<button type="button" class="ghost">${x}</button>`).join("")}</div>
        <input id="tdhRole" value="${esc(c.role || "")}" placeholder="例如：TD、ME、PA、SM、服管、Crew">` : `<label class="tdh-lab">你是哪一種？</label>
        <div class="tdh-who">
          <button type="button" data-who="lead"><b>我是統籌</b><small>要Call 人、排班、打卡、出時段表</small></button>
          <button type="button" data-who="crew"><b>我是 Crew</b><small>被找去上工，記自己的上下班和時段</small></button>
          <button type="button" data-who="punch"><b>試試打卡功能</b><small>用【測試】案子按一次上下班，看段數怎麼自動算</small></button>
          <button type="button" data-who="other"><b>其他身分・先看看</b><small>先看看有哪些功能，之後隨時可以改</small></button>
        </div>
        <input id="tdhRole" type="hidden" value="${esc(c.role || "")}">
        <p class="tdh-whonote">職稱（TD、ME、SM…）和組別之後可以在「設定」補上，不填也能用。</p>`}
        ${force ? `<label class="tdh-lab">你的組別（選填，也可以手動填寫）${T.help(TEAM_HELP)}</label>
        <div class="tdh-chips" data-for="tdhTeam">${["舞台組", "燈光組", "音響組", "舞監組", "服裝組", "製作組"].map(x => `<button type="button" class="ghost">${x}</button>`).join("")}</div>
        <input id="tdhTeam" value="${esc(c.team || "")}" placeholder="不填也可以">
        <p class="tdh-whonote" style="margin-top:6px">不填也能正常使用，只會影響截圖和訊息標題怎麼寫。</p>` : ""}
        <div id="tdhLeadBox" style="display:none"><label class="tdh-lab" for="tdhLead"><span id="tdhLeadL">你的技術頭</span>${T.help("帶你們組的技術負責人，會顯示在你的時段明細上，方便對帳。每個案子可以在案子裡另外填，這裡是沒填時用的預設。舞台組是 TD、燈光組是 ME、音響組是 PA、舞監組是 SM、服裝組是服管。")}</label>
        <input id="tdhLead" value="${esc(c.lead || "")}" placeholder="例如：王大明"></div>
        <button id="tdhSave" class="big">${force ? "儲存" : "開始使用"}</button></div>`;

  let onCloseCb = null;
  function open(force, resume, onClose) {
    onCloseCb = onClose || null;
    if (document.querySelector(".tdh-ov")) return;
    const c = T.cfg, ov = document.createElement("div"); ov.className = "tdh-ov";
    const seen = (() => { try { return localStorage.getItem("tdh.seen") === "1"; } catch (e) { return false; } })();
    const mode = c.mode || "";
    let body;
    if (force) {
      // 2026-12-03：設定照 Claude 的樣子：上面是帳號卡片，下面分組、每一列有 icon，點開才看到內容；右上角 ⓘ 是版本、隱私權政策、使用條款
      const IC = { user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/>', moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>', cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><rect x="9.5" y="10.5" width="5" height="4.5" rx="1"/><path d="M10.5 10.5V9a1.5 1.5 0 0 1 3 0v1.5"/>', book: '<path d="M2 4h7a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h8z"/>', flask: '<path d="M9 2h6M10 2v6L4.5 18.5A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.8-2.5L14 8V2"/><path d="M7 15h10"/>', chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>', out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>' };
      const ic = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
      const row = (k, label, inner, open) => `<details class="st-row"${open ? " open" : ""}><summary><span class="st-ic">${ic(k)}</span><span class="st-l">${label}</span><span class="st-chev"></span></summary><div class="st-body"><div class="tdh-st">${inner}</div></div></details>`;
      const act = (k, label, id) => `<button type="button" class="st-row st-act" id="${id}"><span class="st-ic">${ic(k)}</span><span class="st-l">${label}</span><span class="st-chev r"></span></button>`;
      const nm = (c.gName || c.tdName || "").trim(), em = c.gEmail || "";
      body = `<div class="st-card st-me"><span class="st-av">${c.gPic ? `<img src="${esc(c.gPic)}" alt="" referrerpolicy="no-referrer">` : esc((nm || em || "?").slice(0, 1).toUpperCase())}</span><span><b>${esc(nm || "還沒填名字")}</b><small>${esc(em || (c.role ? c.role : ""))}</small></span></div>
        <div class="st-g">帳戶</div><div class="st-card">
          ${row("user", "個人資料", whoCard(c, true))}
          ${row("moon", "外觀", `<div class="tdh-seg">${[["", "跟著手機"], ["light", "日間模式"], ["dark", "夜間模式"]].map(([v, t]) => `<button type="button" class="${(T.cfg.theme || "") === v ? "on" : ""}" data-theme-v="${v}">${t}</button>`).join("")}</div>`)}
          ${row("cal", "Google 日曆", `<p id="tdhCalSt">${T.cal && T.cal.on() ? "✓ 同步中：Google 日曆裡的「劇場幫幫」" : "還沒開啟"}</p>
          ${T.cal && T.cal.on() ? `<button class="ghost" id="tdhCalNow" style="margin-top:6px">現在全部重新同步</button><button class="ghost" id="tdhCalOff" style="margin-top:6px">關閉同步</button>` : `<button id="tdhCalOn" style="margin-top:6px">同步到 Google 日曆</button>`}
          <p style="margin-top:10px;font-size:14px;color:#6e685f">iPhone 用 Apple 行事曆的話：到 iPhone「設定 → App → 行事曆 → 行事曆帳號」加入同一個 Google 帳號，打開「劇場幫幫」日曆，兩邊就都看得到、都能改。</p>
          <div class="tdh-res" id="tdhCalMsg"></div>`)}
          ${row("shield", "資料與隱私權", `<p>劇場幫幫雲端（只有你的 Google 帳號讀得到）</p>
          <div class="tdh-res" id="tdhImpMsg"></div><p style="margin-top:10px;font-size:14px;color:#6e685f">${esc(PRIVACY)}</p><a class="st-link" href="/privacy.html" target="_blank" rel="noopener">完整的隱私權政策 ↗</a>`)}
        </div>
        <div class="st-g">使用</div><div class="st-card">
          ${act("book", "再看一次使用教學", "tdhTour")}
          ${row("flask", "測試資料", `<p style="font-size:14px;color:#6e685f">第一次使用時放的【測試】劇團、Crew、場館和案子，確定會用了就可以一次刪掉，不會動到你自己的資料。</p><button class="ghost" id="tdhDelSample" style="display:block;margin-top:10px">刪除所有【測試】資料</button><button class="ghost" id="tdhLoadSample" style="display:none;margin-top:10px">載入測試資料（只有你看得到）</button>`)}
          ${act("chat", "回報問題・調整功能", "tdhComm")}
        </div>
        <div class="st-card st-outc">${act("out", "登出", "tdhOut")}</div>`;
    } else if (resume === "google" || (mode === "google" && T.cfg.gRefresh && !T.cfg.cloudReady)) {
      body = `${googleCard(false)}<div id="tdhWhoBox" style="display:none">${whoCard(c, false)}</div>`;
    } else if (mode === "notion") {
      body = moveCard();
    } else if (dataReady()) {
      body = whoCard(c, false);
    } else body = chooseCard();
    const peek = !force && body.includes('id="tdhChoose"') && body.includes("用 Google 帳號開始") && !peekSeen();
    if (peek) { try { (T._phq = T._phq || []).push(["peek_shown", { where: "login" }]); } catch (e) {} }
    ov.innerHTML = `<div class="tdh-in">
      ${force ? `<div class="tdh-head"><button class="tdh-back" id="tdhDone" aria-label="返回"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><h1>設定</h1><button type="button" class="st-info" id="tdhInfo" aria-label="關於劇場幫幫"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-5M12 8h.01"/></svg></button></div>` : `<h1>劇場幫幫</h1>${peek ? peekBlock() : `<div class="sub">一個 App 搞定所有案子管理：Call 人、排班、打卡、時段表</div>`}`}
      ${body}
      <div class="tdh-foot">資料存在劇場幫幫雲端，只有登入同一個 Google 帳號的你看得到。請用 Safari 或 Chrome 打開，LINE、IG 裡面的內建瀏覽器不會記住登入。</div>
    </div>`;
    document.body.appendChild(ov);
    const $ = (id) => ov.querySelector("#" + id);
    const showWho = () => { const w = $("tdhWhoBox"); if (w) { w.style.display = ""; w.scrollIntoView({ behavior: "smooth", block: "start" }); } };

    // 選擇
    if ($("tdhPickG")) $("tdhPickG").onclick = async () => {
      if (!(await T.google.ready())) { alert("這個網站還沒開通 Google 登入，請網站管理者設定。"); return; }
      T.setCfg({ mode: "google" }); T.google.login("setup");
    };

    // Google 區塊
    if ($("tdhGBody")) (async () => {
      const G = T.google, box = $("tdhGBody");
      if (!(await G.ready())) { box.innerHTML = `<p class="no">這個網站還沒開通 Google 登入。</p>`; return; }
      if (!G.signedIn) { box.innerHTML = `<button id="tdhGIn">登入 Google</button>`; $("tdhGIn").onclick = () => G.login(force ? "settings" : "setup"); return; }
      box.innerHTML = `<p class="ok">✓ 已登入 ${esc(G.email)}</p>${force ? `<button class="ghost" id="tdhGOut">登出 Google</button>` : `<div id="tdhGStep" style="font-size:14px;color:#6e685f;margin-top:6px">準備你的資料…</div><div class="tdh-err" id="tdhGErr"></div>`}`;
      if ($("tdhGOut")) $("tdhGOut").onclick = () => { if (T.cfg.mode === "google" && !confirm("登出後要重新登入才能讀到資料，確定嗎？")) return; G.logout(); location.reload(); };
      if (!force) {
        const step = (m) => { const x = $("tdhGStep"); if (x) x.textContent = m; };
        const done = async () => {
          // 換手機、重新加到主畫面：從雲端把之前的設定拿回來，直接進去
          const pf = await T.gstore.prefsGet();
          if (pf) {   // 帳號裡存過設定就是舊使用者（名字、職稱、組別都可以留空），不要再放一次教學
            T.setCfg(Object.assign({}, pf, { named: true }));
            try { ["tdh.tour", "tdh.seeded", "tdh.tour.find", "tdh.tour.live", "tdh.tour.close", "tdh.tour.qhint", "tdh.tour.news"].forEach(k => localStorage.setItem(k, "1")); } catch (e) {}
            $("tdhGStep").innerHTML = `<div class="ok">✓ 歡迎回來${pf.tdName ? "，" + esc(pf.tdName) : ""}！已經找回你的設定</div>`;
            setTimeout(() => location.reload(), 900); return;
          }
          if (T.cfg.named && T.cfg.tdName) { await T.gstore.prefsSet(T.cfg).catch(() => {}); location.reload(); return; }   // 舊使用者搬完家：設定沿用
          $("tdhGStep").innerHTML = `<span class="ok">✓ 已連上劇場幫幫雲端</span>`;
          showWho();
        };
        const doImport = async (src) => {
          $("tdhGErr").textContent = "";
          try {
            const n = await T.gstore.importFrom(src, step);
            try { ["tdh.tour", "tdh.seeded", "tdh.tour.find", "tdh.tour.live", "tdh.tour.close", "tdh.tour.qhint", "tdh.tour.news"].forEach(k => localStorage.setItem(k, "1")); } catch (e) {}
            await T.gstore.addBuiltinVenues(true).catch(() => {});
            $("tdhGStep").innerHTML = `<span class="ok">✓ 搬好了，共 ${n} 筆</span>`;
            await done();
          } catch (e) {
            $("tdhGErr").innerHTML = "搬資料失敗：" + esc(e.message || e) + `<br><button id="tdhGRetry">再試一次</button>`;
            $("tdhGRetry").onclick = () => doImport(src);
          }
        };
        try {
          const c = await T.gstore.ensure(step);
          if (T.gstore.isEmpty(c)) {
            const srcs = [];
            if (notionReady()) srcs.push(["notion", "從 Notion 搬過來"]);
            if (T.cfg.gData) srcs.push(["sheet", "從 Google 試算表搬過來"]);
            if (srcs.length) {
              $("tdhGStep").innerHTML = `<div style="color:inherit;font-size:15px;margin:4px 0 8px">要把以前的資料搬過來嗎？（原本的資料不會被刪掉）</div>` +
                srcs.map(([k, t], i) => `<button class="${i ? "ghost" : ""}" data-src="${k}" style="margin-top:6px">${t}</button>`).join("") +
                `<button class="linkbtn" data-src="" style="margin-top:10px">不用，從頭開始</button>`;
              $("tdhGStep").querySelectorAll("[data-src]").forEach(b => b.onclick = async () => {
                const src = b.dataset.src; $("tdhGStep").textContent = "處理中…";
                if (src) await doImport(src); else { await T.gstore.seedNew(step); await done(); }
              });
              return;
            }
            await T.gstore.seedNew(step);
          }
          await done();
        } catch (e) {
          $("tdhGErr").innerHTML = "連線失敗：" + esc(e.message || e) + `<br><button id="tdhGRetry">再試一次</button><button class="linkbtn" id="tdhGBack0" style="margin-top:8px">登出，回到第一步</button>`;
          $("tdhGRetry").onclick = () => { ov.remove(); open(false, "google"); };
          $("tdhGBack0").onclick = () => { G.logout(); T.setCfg({ mode: "" }); ov.remove(); open(false); };
        }
      }
    })();
    // 設定裡：再搬一次舊資料
    // Google 日曆
    const calRun = async (fn) => {
      const msg = $("tdhCalMsg"); ov.querySelectorAll("#tdhCalOn,#tdhCalNow,#tdhCalOff").forEach(x => x.disabled = true);
      try { const n = await fn((m) => { msg.textContent = m; }); if (n === -1) return; msg.innerHTML = `<div class="ok">✓ 已同步 ${n} 個案子到 Google 日曆</div>`; changed = true; }
      catch (e) { msg.innerHTML = `<div class="no">同步失敗：${esc(e.message || e)}</div>`; ov.querySelectorAll("#tdhCalOn,#tdhCalNow,#tdhCalOff").forEach(x => x.disabled = false); }
    };
    if ($("tdhCalOn")) $("tdhCalOn").onclick = () => calRun((s) => T.cal.enable(s));
    if ($("tdhCalNow")) $("tdhCalNow").onclick = () => calRun((s) => T.cal.pushAll(s));
    if ($("tdhCalOff")) $("tdhCalOff").onclick = () => { if (!confirm("關閉後，App 裡的改動不會再同步到 Google 日曆（日曆上已經有的活動會留著）。")) return; T.cal.disable(); $("tdhCalSt").textContent = "已關閉"; changed = true; };
    const runImp = async (src, tmpTok) => {
      const msg = $("tdhImpMsg"); ov.querySelectorAll("[data-imp],#tdhTokGo").forEach(x => x.disabled = true);
      try { const n = await T.gstore.importFrom(src, (m) => { msg.textContent = m; }); msg.innerHTML = `<div class="ok">✓ 搬好了，共 ${n} 筆</div>`; changed = true; if ($("tdhNTok")) $("tdhNTok").style.display = "none"; }
      catch (e) { msg.innerHTML = `<div class="no">搬資料失敗：${esc(e.message || e)}</div>`; }
      finally { if (tmpTok) T.setCfg({ token: "", db: null }); ov.querySelectorAll("[data-imp],#tdhTokGo").forEach(x => x.disabled = false); }
    };
    ov.querySelectorAll("[data-imp]").forEach(b => b.onclick = () => {
      if (b.dataset.imp === "sheet") return runImp("sheet");
      if (notionReady()) return runImp("notion");
      $("tdhNTok").style.display = ""; setTimeout(() => $("tdhTok").focus(), 50);
    });
    if ($("tdhTokGo")) $("tdhTokGo").onclick = async () => {
      const tok = $("tdhTok").value.trim(), msg = $("tdhImpMsg");
      if (!/^(ntn_|secret_)/.test(tok)) { msg.innerHTML = `<div class="no">權杖看起來不對，應該是 ntn_ 開頭的一串字。</div>`; return; }
      msg.textContent = "連線到 Notion…"; $("tdhTokGo").disabled = true;
      let found;
      try { found = await T.findDatabases(tok); }
      catch (e) { $("tdhTokGo").disabled = false; msg.innerHTML = `<div class="no">${e.status === 401 ? "權杖無效，請回 Notion 重新複製一次。" : "連線失敗：" + esc(e.message || e)}</div>`; return; }
      const miss = Object.entries(T.DB_NAMES).filter(([k]) => !found[k]).map(([, n]) => n);
      if (miss.length) { $("tdhTokGo").disabled = false; msg.innerHTML = `<div class="no">找不到「${miss.map(esc).join("、")}」：請確認 Notion 連接的「內容存取」有勾選放這些資料庫的頁面。</div>`; return; }
      T.setCfg({ token: tok, db: found }); $("tdhTok").value = "";
      await runImp("notion", true);
    };

    // 你是誰
    ov.querySelectorAll(".tdh-chips").forEach(box => {
      const inp = $(box.dataset.for), mark = () => box.querySelectorAll("button").forEach(x => x.classList.toggle("on", x.textContent === inp.value.trim()));
      box.querySelectorAll("button").forEach(b => b.onclick = () => { inp.value = b.textContent; mark(); });
      inp.addEventListener("input", mark); mark();
    });
    const leadSync = () => {
      if (!$("tdhLeadBox")) return;
      const crewLike = /^crew$/i.test($("tdhRole").value.trim());
      $("tdhLeadBox").style.display = crewLike && force ? "" : "none";   // 第一次設定先不問（每次 Call 的人不一樣），之後在設定可以填
      const t = T.leadTitle($("tdhTeam") ? $("tdhTeam").value.trim() : "");
      $("tdhLeadL").textContent = `你的技術頭${t ? `（${t}）` : ""}是誰`;
    };
    ["tdhRole", "tdhTeam"].forEach(id => { if ($(id)) $(id).addEventListener("input", leadSync); });
    // 第一次設定：選「統籌／Crew／其他」，職稱之後再補（2026-12-01：有人找不到符合自己的職稱就沒開始用）
    // 2026-12-04：多一個「試試打卡功能」（who=punch）：教學結束直接帶到【測試】案子的打卡頁（先看看的人多半沒建案子就離開）
    let who = "";
    const whoBtns = ov.querySelectorAll("[data-who]");
    const pickWho = (k) => {
      who = k; whoBtns.forEach(x => x.classList.toggle("on", x.dataset.who === k));
      if ($("tdhRole")) { $("tdhRole").value = k === "crew" ? "Crew" : ""; leadSync(); }
    };
    whoBtns.forEach(b => b.onclick = () => pickWho(b.dataset.who));
    if (whoBtns.length && /^crew$/i.test(String(c.role || "").trim())) pickWho("crew");
    ov.querySelectorAll(".tdh-chips button").forEach(b => b.addEventListener("click", () => setTimeout(leadSync, 0)));
    leadSync();
    if ($("tdhTipOk")) $("tdhTipOk").onclick = () => $("tdhTipOk").parentNode.remove();
    let changed = false;
    const closeOv = () => { ov.remove(); if (changed) { location.reload(); return; } if (onCloseCb) onCloseCb(); };
    // 2026-12-07：錄影看到有人登入後按「開始使用」兩次都沒反應（每按一次就出現一次 Script error），之後就沒用了。
    // 改成：中間不管哪一步出錯都照樣存好、重新整理進到主畫面；出錯時記下錯誤內容（setup_error），下次才知道是哪一行
    if ($("tdhSave")) $("tdhSave").onclick = () => {
      const btn = $("tdhSave"); if (btn.dataset.busy) return; btn.dataset.busy = "1";
      let err = null;
      try {
        const role = ($("tdhRole") ? $("tdhRole").value : "").trim();
        const patch = { tdName: ($("tdhTd") ? $("tdhTd").value : "").trim(), role, team: $("tdhTeam") ? $("tdhTeam").value.trim() : (c.team || ""), lead: $("tdhLead") ? $("tdhLead").value.trim() : "", named: true };
        if (!force) patch.who = who || "other";
        T.setCfg(patch);
        if (T.cfg.mode === "google" && T.gstore) Promise.resolve().then(() => T.gstore.prefsSet(T.cfg)).catch(() => {});
      } catch (e) {
        err = e;
        try { T.track && T.track("setup_error", { where: force ? "settings" : "setup", step: "save", message: String((e && e.message) || e).slice(0, 80) }, { transport: "sendBeacon" }); } catch (e2) {}
      }
      try { localStorage.setItem("tdh.seen", "1"); } catch (e) {}
      if (!force) { btn.textContent = "換景中，請稍候…"; setTimeout(() => location.reload(), 300); return; }   // 留一點時間把事件送出去
      delete btn.dataset.busy;
      if (err) { toast("沒有存成功，再按一次試試"); return; }
      changed = true; toast("已儲存");
    };
    ov.querySelectorAll("[data-ui-v]").forEach(b => b.onclick = () => {
      T.setCfg({ ui: b.dataset.uiV }); try { localStorage.removeItem("tdh.tab"); } catch (e) {} changed = true;
      ov.querySelectorAll("[data-ui-v]").forEach(x => x.classList.toggle("on", x === b)); toast("返回後切換成 " + b.dataset.uiV);
    });
    // 切換鈕的滑動底塊
    ov.querySelectorAll(".tdh-seg").forEach(seg => {
      seg.classList.add("anim"); const pill = document.createElement("i"); pill.className = "tdh-pill"; seg.prepend(pill);
      const move = (now) => { const b = seg.querySelector("button.on"); if (!b) { pill.style.opacity = 0; return; } pill.style.opacity = 1; if (now) { pill.style.transition = "none"; requestAnimationFrame(() => { pill.style.transition = ""; }); } pill.style.width = b.offsetWidth + "px"; pill.style.transform = `translateX(${b.offsetLeft}px)`; };
      requestAnimationFrame(() => move(true));
      new MutationObserver(() => move(false)).observe(seg, { subtree: true, attributes: true, attributeFilter: ["class"] });
    });
    ov.querySelectorAll("[data-use-v]").forEach(b => b.onclick = () => {
      T.setCfg({ use: b.dataset.useV }); if (T.cfg.mode === "google" && T.gstore) T.gstore.prefsSet(T.cfg).catch(() => {}); try { localStorage.removeItem("tdh.tab"); } catch (e) {} changed = true;
      ov.querySelectorAll("[data-use-v]").forEach(x => x.classList.toggle("on", x === b)); toast("關閉設定後切換");
    });
    ov.querySelectorAll("[data-theme-v]").forEach(b => b.onclick = () => {
      T.setCfg({ theme: b.dataset.themeV }); applyTheme();
      ov.querySelectorAll("[data-theme-v]").forEach(x => x.classList.toggle("on", x === b));
    });
    if ($("tdhComm")) $("tdhComm").onclick = () => T.feedback ? T.feedback.open() : window.open(T.DISCORD_URL || "https://discord.gg/R6HhEq8rZn", "_blank", "noopener");
    // 右上角 ⓘ：版本、隱私權政策、使用條款與聲明、使用說明、回報問題
    if ($("tdhInfo")) $("tdhInfo").onclick = (e) => { e.stopPropagation(); const old = ov.querySelector(".st-pop"); if (old) { old.remove(); return; }
      const ext = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
      const p = document.createElement("div"); p.className = "st-pop";
      p.innerHTML = `<div class="st-ver">劇場幫幫 v${esc(window.TDH_VERSION || "")}</div>
        <a href="/privacy.html" target="_blank" rel="noopener">隱私權政策${ext}</a><a href="/terms.html" target="_blank" rel="noopener">使用條款與聲明${ext}</a><a href="/guide/" target="_blank" rel="noopener">使用說明${ext}</a>
        <button type="button" id="stPopFb">回報問題・調整功能${ext}</button>`;
      ov.querySelector(".tdh-in").appendChild(p);
      p.querySelector("#stPopFb").onclick = () => { p.remove(); $("tdhComm") && $("tdhComm").click(); };
      setTimeout(() => document.addEventListener("click", function off(ev) { if (!ev.target.closest(".st-pop")) { p.remove(); document.removeEventListener("click", off, true); } }, true), 0); };
    if ($("tdhTour")) $("tdhTour").onclick = () => { ov.remove(); if (T.showTour) T.showTour(); };
    if ($("tdhDelSample")) $("tdhDelSample").onclick = async () => {
      const b = $("tdhDelSample");
      if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = "再點一次確定刪除"; b._t = setTimeout(() => { b.classList.remove("armed"); b.textContent = "刪除所有【測試】資料"; }, 3000); return; }
      clearTimeout(b._t); b.classList.remove("armed"); b.disabled = true; b.textContent = "刪除中…";
      try { const n = await T.removeSamples((k) => { b.textContent = `刪除中…（${k}）`; }); b.textContent = n ? `已刪除 ${n} 筆測試資料` : "沒有測試資料了"; changed = true; }
      catch (e) { b.disabled = false; b.textContent = "刪除失敗，再試一次"; }
    };
    // 2026-12-03：冠佑自己的帳號：可以直接載入一份新的測試資料來看（舊的測試資料會先清掉，不動自己的資料）
    if ($("tdhLoadSample") && T.isOwner) T.isOwner().then(ok => { if (ok) $("tdhLoadSample").style.display = "block"; });
    if ($("tdhLoadSample")) $("tdhLoadSample").onclick = async () => {
      const b = $("tdhLoadSample"); b.disabled = true; b.textContent = "載入中…";
      try { const ok = await T.seedSamples(true); b.textContent = ok ? "已載入，回到我的案子就能看到" : "沒有載入"; changed = true; if (T.store) await T.store().list("cases", true).catch(() => {}); }
      catch (e) { b.disabled = false; b.textContent = "載入失敗，再試一次"; }
    };
    if ($("tdhClose")) $("tdhClose").onclick = closeOv;
    if ($("tdhDone")) $("tdhDone").onclick = closeOv;
    if ($("tdhOut")) $("tdhOut").onclick = () => T.logout();
  }

  T.openSettings = (cb) => open(true, undefined, cb);
  document.addEventListener("DOMContentLoaded", async () => {
    const g = document.createElement("button"); g.className = "tdh-gear"; g.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 8.9 4.6 1.7 1.7 0 0 0 9.97 3.04V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9c.26.6.85 1 1.51 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15z"/></svg>'; g.title = "設定"; g.setAttribute("aria-label", "設定");
    g.onclick = () => open(true);
    // 上方：模式切換 ｜ ☰ 資料庫、⚙︎ 設定（分開的兩顆按鈕）
    const modes = document.querySelector(".modes");
    if (modes) {
      const row = document.createElement("div"); row.className = "tdh-toprow"; modes.parentNode.insertBefore(row, modes); row.appendChild(modes);
      const tools = document.createElement("div"); tools.className = "tdh-tools"; row.appendChild(tools); tools.appendChild(g);
    } else { g.style.cssText = "position:fixed;right:10px;top:10px;z-index:50"; document.body.appendChild(g); }
    // 舊版使用者：已經設定好 Notion，就不用再填「你是誰」
    if (notionReady() && !T.cfg.named && T.cfg.tdName !== undefined) T.setCfg({ named: true });
    // 舊的 Notion 使用者還沒搬家 → 搬家畫面
    if (T.cfg.mode !== "google" && notionReady()) T.setCfg({ mode: "notion" });
    const r = await T.googleReturn;
    if (r && r.ok && r.after === "setup") { open(false, "google"); return; }
    if (r && r.ok && r.after === "calendar") {
      const b = document.createElement("div");
      b.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:10000;background:#2f5d50;color:#fff;border-radius:14px;padding:12px 14px;font-size:15px;line-height:1.5;box-shadow:0 4px 16px rgba(0,0,0,.2)";
      document.body.appendChild(b);
      if (!T.google.hasCal()) { b.style.background = "#b3261e"; b.textContent = "Google 沒有給日曆權限：登入時「劇場幫幫」日曆那一項要打勾。"; setTimeout(() => b.remove(), 9000); return; }
      b.textContent = "同步到 Google 日曆中…";
      try { const n = await T.cal.enable((m) => { b.textContent = m; }); b.textContent = `✓ 已同步 ${n} 個案子到 Google 日曆的「劇場幫幫」`; }
      catch (e) { b.style.background = "#b3261e"; b.textContent = "日曆同步失敗：" + (e.message || e); }
      b.onclick = () => b.remove(); setTimeout(() => b.remove(), 9000); return;
    }
    if (need()) open(false);
    if (!r) return;
    const b = document.createElement("div");
    b.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:10000;background:" + (r.error ? "#b3261e" : "#2f5d50") + ";color:#fff;border-radius:14px;padding:12px 14px;font-size:15px;line-height:1.5;box-shadow:0 4px 16px rgba(0,0,0,.2)";
    if (!r.error && r.after === "gmail" && !T.google.hasGmail()) { b.style.background = "#b3261e"; b.textContent = "Google 沒有給 Gmail 權限：授權畫面上「檢視你的 Gmail 郵件」那一項要打勾。"; }
    else b.textContent = r.error || (r.after === "gmail" ? "✓ 已授權 Gmail。回到「結案 → 支出」，再按一次「📧 從 Gmail 匯入」。" : String(r.after).startsWith("sheet") ? "✓ 已登入 Google。回到「結案 → 時段表」，再按一次「建立 Google 試算表」。" : "✓ 已登入 Google。");
    b.onclick = () => b.remove(); document.body.appendChild(b); setTimeout(() => b.remove(), 9000);
  });
})();
