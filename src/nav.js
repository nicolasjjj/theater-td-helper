// 劇場幫幫｜整體框架（可以在設定切換，方便比較）
//   C ：下方五個分頁（案子・Call 人・打卡・結案・名單）
//   D1：下方只有三個主功能（Call 人・打卡・結案，純文字），其他收進左上角選單
//   D2：首頁就是手上的案子，每檔依階段給一個主要按鈕；其他收進左上角選單
// Call 人／打卡／結案 是原本的三個模式；案子、Crew、場館、劇團 是資料庫畫面（嵌在頁面裡）
(() => {
  const T = window.__tdh;
  const UIS = ["D1", "D2", "C"];
  // 正式介面是 D1；?ui=C／D2 只給測試比較用（只在這個分頁有效）
  try { const u = new URLSearchParams(location.search).get("ui"); if (u && UIS.includes(u.toUpperCase())) { sessionStorage.setItem("tdh.ui", u.toUpperCase()); localStorage.removeItem("tdh.tab"); history.replaceState(null, "", location.pathname + location.hash); } } catch (e) {}
  const ui = () => { let u = ""; try { u = sessionStorage.getItem("tdh.ui") || ""; } catch (e) {} return UIS.includes(u) ? u : "D1"; };
  T.ui = ui;
  const UI = ui();
  const I = (d, w = 24) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const MENU = I('<path d="M4 7h16M4 12h16M4 17h10"/>', 26);
  const CHEV = I('<path d="M9 6l6 6-6 6"/>', 16);

  const css = `
  .tdh-toprow{display:none!important}
  .tdh-tabbar{position:fixed;left:0;right:0;bottom:0;z-index:15;background:color-mix(in srgb,var(--card) 92%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-top:1px solid var(--line);padding-bottom:env(safe-area-inset-bottom)}
  /* 案子頁（自己有捲動區）：整頁不能動，否則 iPhone 會把底部分頁推到畫面外，只剩圖示 */
  html.tdh-lock,html.tdh-lock body{overflow:hidden!important;height:100%;overscroll-behavior:none}
  html,body{overscroll-behavior-y:none}
  .tdh-tabbar>div{max-width:560px;margin:0 auto;display:flex;height:var(--tab-h)}
  .tdh-tabbar button{flex:1;border:0;background:transparent;color:var(--muted);font:inherit;font-family:"Noto Sans TC",-apple-system,sans-serif;font-size:11px;font-weight:500;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer;-webkit-tap-highlight-color:transparent}
  .tdh-tabbar button.on{color:var(--accent);font-weight:700}
  .tdh-tabbar button.on svg{stroke-width:2.3}
  .tdh-tabbar.text button{font-size:15px;letter-spacing:.08em}
  .tdh-tabbar.text button{position:relative;transition:color .25s ease,transform .12s}
  .tdh-tabbar.text button::after{content:"";position:absolute;top:0;left:30%;right:30%;height:3px;border-radius:0 0 3px 3px;background:var(--accent);transform:scaleX(0);transition:transform .32s cubic-bezier(.2,.8,.2,1)}
  .tdh-tabbar.text button.on::after{transform:scaleX(1)}
  .tdh-tabbar button:active{transform:scale(.94)}
  .tdh-close-ph #pSum{display:none!important}
  .tdh-tabbar.cl{background:color-mix(in srgb,var(--bg) 94%,transparent);border-top:.5px solid var(--line)}
  .tdh-tabbar.cl button{gap:4px;padding-top:2px;color:color-mix(in srgb,var(--muted) 85%,transparent);font-size:10.5px;font-weight:500;letter-spacing:.02em;transition:color .2s ease,transform .12s}
  .tdh-tabbar.cl button svg{width:25px;height:25px;stroke-width:1.6;transition:stroke-width .2s}
  .tdh-tabbar.cl button.on{color:var(--ink);font-weight:600}
  .tdh-tabbar.cl button.on svg{stroke-width:1.9}
  @keyframes tdhViewIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  .tdh-vin{animation:tdhViewIn .32s cubic-bezier(.2,.8,.2,1) backwards}
  .mg.embed{animation:tdhViewIn .3s cubic-bezier(.2,.8,.2,1) backwards}
  .tdh-sheet-open .mg.embed{bottom:0}
  .toast{top:calc(env(safe-area-inset-top) + 64px)!important;bottom:auto!important;z-index:9600!important;transform:translateX(-50%) translateY(-14px) scale(.96)!important;transition:opacity .22s ease,transform .3s cubic-bezier(.2,.8,.2,1)!important;box-shadow:0 8px 24px -8px rgba(0,0,0,.35)}
  .toast.show{transform:translateX(-50%) translateY(0) scale(1)!important}
  button,.card,.chip{-webkit-tap-highlight-color:transparent}
  .tdh-sx{position:relative;display:block}.tdh-sx>input{padding-right:38px!important}
  .tdh-sxc{position:absolute;right:9px;top:50%;transform:translateY(-50%);width:22px;height:22px;border-radius:11px;border:0;background:color-mix(in srgb,var(--muted) 45%,var(--bg));color:var(--card);font-size:11px;font-weight:700;line-height:22px;padding:0;cursor:pointer;margin-top:-1px}
  .casesel{appearance:none;-webkit-appearance:none;font-size:16px!important;font-weight:800;letter-spacing:.01em;padding:9px 40px 9px 14px!important;border-radius:13px!important;border:1.5px solid var(--line)!important;background:var(--card)!important;box-shadow:0 4px 14px -10px rgba(0,0,0,.35);cursor:pointer;margin:2px 0 6px!important;text-overflow:ellipsis;transition:border-color .2s}
  .casesel:focus{outline:none;border-color:var(--accent)!important}
  .pstick::before{content:"";position:absolute;right:18px;top:20px;width:8px;height:8px;border-right:2.4px solid var(--muted);border-bottom:2.4px solid var(--muted);transform:rotate(45deg);pointer-events:none;z-index:1}
  .more>summary{list-style:none}.more>summary::-webkit-details-marker{display:none}
  .more>summary::before{content:"";flex:0 0 auto;width:6px;height:6px;border-right:2px solid currentColor;border-top:2px solid currentColor;transform:rotate(45deg);margin:0 2px 0 1px;transition:transform .25s cubic-bezier(.2,.8,.2,1)}
  .more[open]>summary::before{transform:rotate(135deg)}
  .pstick .sum{padding:10px 14px!important;border-radius:14px!important;margin:0 0 8px!important;align-items:flex-end}
  .pstick .sum-n{font-size:28px!important}
  .pstick .sum-l{display:flex;align-items:center}
  .pstick .sum-r{font-size:11px!important;line-height:1.5!important}
  .pstick .prog{margin-top:8px}.pstick .prog-t{font-size:11px;margin-bottom:4px}.pstick .prog-b{height:6px}
  /* 2026-12-16：打卡頁單張卡片壓緊一點（小螢幕 iPhone 8：上方固定列 + 下方分頁列中間只剩 ~386px，卡片原本 422px 會被擋住） */
  #punchView .day{padding:10px 12px}
  #punchView .dtop{margin-bottom:6px}
  #punchView .times input{padding:6px 8px}
  #punchView .qrow{margin-top:6px}
  #punchView .day .qrow + .more{margin-top:10px;padding-top:6px}
  #punchView .more{margin:4px 0}
  #punchView .day .more + .crew{margin-top:6px}
  #punchView .crew{padding-top:6px;gap:5px}
  #punchView .pchip{padding:4px 10px}
  #punchView .dfoot{margin-top:2px}
  #punchView .clearDay{padding:2px}
  .tdh-drawer [hidden]{display:none!important}
  .tdh-drawer .dv{height:1px;background:var(--line);margin:2px 6px 10px}
  .tdh-drawer .acct{margin:0 2px 6px;border-top:1px solid var(--line);padding-top:8px}
  .tdh-drawer .acc{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;color:var(--ink);font:inherit;text-align:left;padding:8px 10px;border-radius:12px;cursor:pointer;transition:background .2s}
  .tdh-drawer .acc:active,.tdh-drawer .acct.open .acc{background:var(--sel)}
  .tdh-drawer .acc img,.tdh-drawer .acc i{width:36px;height:36px;border-radius:50%;flex:0 0 auto;object-fit:cover}
  .tdh-drawer .acc i{display:flex;align-items:center;justify-content:center;background:var(--accent);color:var(--accent-ink,#fff);font-style:normal;font-weight:800;font-size:16px}
  .tdh-drawer .acc span{flex:1;min-width:0}.tdh-drawer .acc b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tdh-drawer .acc small{display:block;font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .tdh-drawer .acc em{width:7px;height:7px;border-right:2px solid var(--muted);border-top:2px solid var(--muted);transform:rotate(-45deg);transition:transform .25s;flex:0 0 auto;margin-right:4px}
  .tdh-drawer .acct.open .acc em{transform:rotate(135deg)}
  .tdh-drawer .accm{display:none}.tdh-drawer .acct.open .accm{display:block;animation:tdhViewIn .25s backwards}
  .tdh-drawer .acc-note{font-size:12px;color:var(--muted);line-height:1.6;padding:6px 10px 4px}
  .tdh-drawer #drOut{border:0;background:transparent;color:#c0392b;font:inherit;font-weight:700;font-size:14.5px;text-align:left;padding:8px 10px;cursor:pointer}
  .tdh-drawer .donate{display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:center;text-align:left;margin:0 6px 8px;padding:10px 12px;border-radius:12px;border:1px dashed var(--line);background:transparent;color:var(--ink);font:inherit;cursor:pointer;transition:background .2s,transform .12s}
  .tdh-drawer .donate span{grid-row:span 2;font-size:20px}.tdh-drawer .donate b{font-size:14px}.tdh-drawer .donate small{font-size:11.5px;color:var(--muted)}
  .tdh-drawer .donate.comm{border-style:solid;border-color:var(--accent);background:color-mix(in srgb,var(--accent) 8%,transparent)}
  .tdh-drawer .donate:active{transform:scale(.98);background:var(--sel)}
  .tdh-noload .stage.st-裝車,.tdh-noload .stage.st-卸車{display:none!important}
  .mine-rate label{display:flex;flex-direction:column;gap:6px;font-weight:700}.mine-rate input{font-size:18px!important;font-weight:700}
  .tdh-solo .day .crew,.tdh-solo .day .crewx{display:none!important}
  .mine-lead{font-size:14px;color:var(--muted);margin:4px 2px 8px}.mine-lead b{color:var(--ink)}
  .mine-card{font-size:14px;margin:4px 0 12px}.mine-card .shot-card{box-shadow:0 6px 22px -12px rgba(0,0,0,.35)}
  .sum.tap{flex-wrap:wrap;cursor:pointer;transition:transform .15s}.sum.tap:active{transform:scale(.985)}
  .sum-go{display:inline-flex;align-items:center;gap:4px;margin-left:8px;font-size:11px;padding:1px 8px;border-radius:9px;border:1px solid currentColor;opacity:.9}
  .sum-go::after{content:"";width:5px;height:5px;border-right:1.5px solid currentColor;border-top:1.5px solid currentColor;transform:rotate(45deg)}
  .prog{flex:0 0 100%;margin-top:12px}
  .prog-t{display:flex;justify-content:space-between;font-size:12px;opacity:.85;margin-bottom:6px}
  .prog-t span:last-child{font-weight:700;opacity:1}
  .prog-b{height:8px;border-radius:4px;background:color-mix(in srgb,var(--bg) 22%,transparent);overflow:hidden}
  .prog-b i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,#7fd1a8,#f2c46d,#ef8a5b);background-size:max(100%,260px) 100%;position:relative;overflow:hidden;transition:width 1.1s cubic-bezier(.2,.8,.2,1)}
  .prog-b i::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.45) 50%,transparent 70%);transform:translateX(-100%);animation:progShine 2.6s ease-in-out infinite}
  @keyframes progShine{to{transform:translateX(100%)}}
  .bk-new{margin-top:12px}
  .bk-newbtn{width:100%;padding:11px;border-radius:12px;border:1.5px dashed var(--line);background:transparent;color:var(--accent);font:inherit;font-weight:700;cursor:pointer}
  .bk-newrow{display:flex;gap:8px}.bk-newrow input{flex:1}
  .bk-newrow button{border:0;border-radius:10px;padding:0 16px;background:var(--accent);color:var(--accent-ink,#fff);font:inherit;font-weight:700;cursor:pointer}
  .shx,.mg-x{position:relative;width:38px!important;height:38px!important;border:0!important;border-radius:10px!important;background:transparent!important;color:var(--ink)!important;font-size:0!important;cursor:pointer;flex:none}
  .shx::before,.shx::after,.mg-x::before,.mg-x::after{content:"";position:absolute;left:50%;top:50%;width:20px;height:2.4px;border-radius:2px;background:currentColor;transform:translate(-50%,-50%) rotate(45deg)}
  .shx::after,.mg-x::after{transform:translate(-50%,-50%) rotate(-45deg)}
  .shx:active,.mg-x:active{background:var(--sel)!important}
  @media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
  body.tdh-sheet-open .tdh-tabbar{display:none}
  .wrap{padding-bottom:calc(170px + var(--tab-h))!important}
  .bar{bottom:calc(var(--tab-h) + env(safe-area-inset-bottom))!important;padding-bottom:10px!important;z-index:13}
  .tdh-menu{flex:0 0 auto;width:38px;height:38px;margin:0 4px 0 -8px;border:0;background:transparent;color:var(--ink);border-radius:10px;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}
  .tdh-menu:active{background:var(--line)}
  .tdh-drawer .dr-fb{display:flex;align-items:center;gap:10px;border-top:1px solid var(--line)!important;border-radius:0;margin-top:6px;padding-top:12px;font-weight:500!important;font-size:15px!important}.tdh-drawer .acc svg,.tdh-drawer .acc .car,.tdh-drawer .acc em{display:none}.tdh-drawer .dr-fb{border-radius:0!important}.tdh-drawer .dr-fb span:not(.car){flex:1;text-align:left}.tdh-drawer .dr-fb svg{flex:0 0 auto;color:var(--muted)}
  #drSync,.tdh-drawer .accm{display:none!important}.tdh-drawer .acct{border-top:0;margin-top:2px}.tdh-drawer .acc{cursor:default;padding:6px 10px}.tdh-drawer .acc img,.tdh-drawer .acc i{width:28px!important;height:28px!important;font-size:13px}.tdh-drawer .acc b{font-size:13.5px}.tdh-drawer .acct.open .acc{background:transparent}   /* 2026-12-03：選單最下面只簡單顯示 Google 帳號（登出在設定）；不放「資料更新於」 */
  .tdh-gearh{flex:0 0 auto;width:38px;height:38px;margin:0 -4px 0 8px;border:0;background:transparent;color:var(--ink);border-radius:10px;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}.tdh-gearh:active{background:var(--line)}.tdh-gearh.fb-inb{margin-right:0}.mg-row .mg-gear{margin-left:8px}
  body.tdh-d header{justify-content:flex-start!important;gap:2px}
  body.tdh-d header h1{flex:1;min-width:0}
  body.tdh-d #refresh,body.tdh-d #pRefresh{display:none!important}
  .tdh-drawer{position:fixed;inset:0;z-index:9500;pointer-events:none}
  .tdh-drawer .sh{position:absolute;inset:0;background:rgba(0,0,0,0);transition:background .3s,backdrop-filter .3s}
  .tdh-drawer .pn{position:absolute;top:0;bottom:0;left:0;width:min(80vw,320px);background:var(--bg);box-shadow:4px 0 24px rgba(0,0,0,.18);transform:translateX(-102%);transition:transform .34s cubic-bezier(.2,.8,.2,1);display:flex;flex-direction:column;padding:calc(18px + env(safe-area-inset-top)) 12px calc(14px + env(safe-area-inset-bottom));font-family:"Noto Sans TC",-apple-system,sans-serif;color:var(--ink)}
  .tdh-drawer.open{pointer-events:auto}.tdh-drawer.open .sh{background:rgba(0,0,0,.38);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)}.tdh-drawer.open .pn{transform:none}
  .tdh-drawer h2{font-size:20px;font-weight:700;margin:2px 10px 14px}
  .tdh-drawer .new{display:flex;align-items:center;justify-content:center;gap:8px;width:calc(100% - 8px);box-sizing:border-box;margin:0 4px 12px;border:0;border-radius:12px;background:var(--accent);color:var(--accent-ink);font:inherit;font-size:15px;font-weight:700;padding:12px 14px;cursor:pointer}
  .tdh-drawer .grp{font-size:12px;color:var(--muted);font-weight:600;margin:14px 10px 4px}
  .tdh-drawer .it{display:flex;align-items:center;width:100%;border:0;background:transparent;color:var(--ink);font:inherit;font-size:16px;text-align:left;padding:11px 10px;border-radius:10px;cursor:pointer}
  .tdh-drawer .it.on{background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent);font-weight:700}
  .tdh-drawer .sp{flex:1}
  .tdh-drawer .db .car{display:inline-flex;color:var(--muted);transition:transform .32s cubic-bezier(.2,.8,.2,1)}.tdh-drawer .db.open .car{transform:rotate(90deg)}
  .tdh-drawer .scr{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;margin:0 -12px;padding:0 12px 10px}
  .tdh-drawer .dbl{display:grid;grid-template-rows:0fr;transition:grid-template-rows .34s cubic-bezier(.2,.8,.2,1)}
  .tdh-drawer .dbl>div{min-height:0;overflow:hidden}
  .tdh-drawer .dbl.open{grid-template-rows:1fr}
  .tdh-drawer .dbl .it.sub,.tdh-drawer .dbl .none{opacity:0;transform:translateX(-10px);transition:opacity .22s ease,transform .3s cubic-bezier(.2,.8,.2,1)}
  .tdh-drawer .dbl.open .it.sub,.tdh-drawer .dbl.open .none{opacity:1;transform:none}
  .tdh-drawer .dbl.open>div>*:nth-child(2){transition-delay:.04s}.tdh-drawer .dbl.open>div>*:nth-child(3){transition-delay:.08s}.tdh-drawer .dbl.open>div>*:nth-child(4){transition-delay:.12s}.tdh-drawer .dbl.open>div>*:nth-child(5){transition-delay:.16s}.tdh-drawer .dbl.open>div>*:nth-child(n+6){transition-delay:.2s}
  .tdh-beta{display:inline-block;margin-right:8px;padding:1px 7px;border-radius:999px;border:1.2px solid var(--accent);color:var(--accent);font-size:10.5px;font-weight:800;letter-spacing:.06em;line-height:1.5;font-family:-apple-system,sans-serif}
  .tdh-drawer .it{transition:background .18s,transform .12s}.tdh-drawer .it:active{transform:scale(.98);background:var(--sel)}
  .tdh-drawer .new{transition:transform .12s,filter .2s}.tdh-drawer .new:active{transform:scale(.97)}
  .tdh-drawer .it,.tdh-drawer .it.sub{font-weight:700}
  .tdh-drawer .sync{font-size:11.5px;color:var(--muted);margin:6px 10px 8px;line-height:1.5}
  .tdh-drawer .it.sub{font-size:14.5px;padding:6px 10px 6px 22px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}.tdh-drawer .it.sub.on{color:var(--accent);font-weight:700}
  .tdh-drawer .dbl>div{padding-bottom:2px}
  .tdh-drawer .it.sub.up{display:flex;align-items:baseline;gap:8px}.tdh-drawer .it.sub.up .dt{flex:0 0 auto;font-size:12px;font-weight:600;color:var(--muted);min-width:44px}.tdh-drawer .it.sub.up .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
  .tdh-drawer .it.sub.up .lv{flex:0 0 auto;font-size:10.5px;font-weight:700;color:var(--accent);border:1px solid currentColor;border-radius:999px;padding:0 6px}.tdh-drawer .none{font-size:13px;color:var(--muted);padding:4px 22px 6px}
  .tdh-drawer .ic{display:inline-flex;margin-right:10px;color:var(--muted)}
  .tdh-drawer .foot{border-top:1px solid var(--line);padding-top:8px}
  .tdh-drawer .ver{font-size:11px;color:var(--muted);margin:6px 10px 0}
  .tdh-ptr{position:fixed;left:50%;top:env(safe-area-inset-top);z-index:9400;width:42px;height:42px;margin-left:-21px;border-radius:50%;background:var(--card);border:1px solid var(--line);box-shadow:0 6px 20px rgba(0,0,0,.14);display:flex;align-items:center;justify-content:center;transform:translateY(-70px) scale(.6);opacity:0;pointer-events:none;color:var(--accent)}
  .tdh-ptr.spring{transition:transform .45s cubic-bezier(.2,1.3,.35,1),opacity .3s,background .25s,border-color .25s}
  .tdh-ptr svg{position:absolute;width:30px;height:30px;overflow:visible}
  .tdh-ptr .trk{fill:none;stroke:var(--line);stroke-width:2.4}
  .tdh-ptr .arc{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-dasharray:75.4;stroke-dashoffset:75.4;transform:rotate(-90deg);transform-origin:15px 15px}
  .tdh-ptr .arw{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transform-origin:15px 15px;transition:opacity .2s}
  .tdh-ptr .chk{fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:20;stroke-dashoffset:20;opacity:0}
  .tdh-ptr.ready .ring{animation:ptrPop .32s cubic-bezier(.3,1.6,.5,1)}
  .tdh-ptr.loading .arw{opacity:0}
  .tdh-ptr.loading .arc{stroke-dashoffset:52;animation:ptrSpin .75s linear infinite}
  .tdh-ptr.done{background:var(--accent);border-color:var(--accent)}
  .tdh-ptr.done .ring{opacity:0}.tdh-ptr.done .chk{opacity:1;animation:ptrChk .38s .05s ease-out forwards}
  .tdh-ptr.done{animation:ptrPop .4s cubic-bezier(.3,1.6,.5,1)}
  @keyframes ptrSpin{to{transform:rotate(270deg)}}
  @keyframes ptrPop{0%{scale:1}45%{scale:1.16}100%{scale:1}}
  @keyframes ptrChk{to{stroke-dashoffset:0}}
  .tdh-home{position:fixed;inset:0;z-index:14;background:var(--bg);color:var(--ink);overflow:auto;-webkit-overflow-scrolling:touch;font-family:"Noto Sans TC",-apple-system,"PingFang TC",sans-serif}
  .tdh-home .in{max-width:560px;margin:0 auto;padding:calc(14px + env(safe-area-inset-top)) 14px calc(40px + env(safe-area-inset-bottom))}
  .tdh-home .hd{display:flex;align-items:center;gap:2px;margin-bottom:4px}.tdh-home .hd h1{font-size:24px;font-weight:700;margin:0;flex:1}
  .tdh-home .sub{font-size:12px;color:var(--muted);margin:0 2px 14px}
  .tdh-home .hm-stg{font-size:12px;color:var(--muted);font-weight:600;margin:18px 2px 8px;letter-spacing:.02em}
  .tdh-home .cd{background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:13px 14px;margin-bottom:10px}
  .tdh-home .cd .t{display:flex;align-items:baseline;gap:8px}.tdh-home .cd .t b{font-size:16px;flex:1}
  .tdh-home .pill{font-size:12px;font-weight:700;border-radius:999px;padding:2px 9px;white-space:nowrap}
  .tdh-home .p-find{background:var(--yellow);color:var(--yellow-ink)}.tdh-home .p-live{background:var(--sel);color:var(--accent)}.tdh-home .p-close{background:var(--blue);color:var(--blue-ink)}.tdh-home .p-ok{background:var(--line);color:var(--muted)}
  .tdh-home .cd small{display:block;color:var(--muted);font-size:12.5px;margin-top:4px;line-height:1.6}
  .tdh-home .tg{display:inline-block;font-size:12px;border-radius:6px;padding:1px 7px;margin:6px 4px 0 0;background:var(--yellow);color:var(--yellow-ink)}
  .tdh-home .bt{display:flex;gap:8px;margin-top:11px}
  .tdh-home .bt button{flex:1;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:9px 6px;font:inherit;font-size:14px;cursor:pointer}
  .tdh-home .bt button.pri{flex:1.6;background:var(--accent);border-color:var(--accent);color:var(--accent-ink);font-weight:700}
  .tdh-home .empty{background:var(--card);border:1px dashed var(--line);border-radius:14px;text-align:center;color:var(--muted);padding:26px 12px;font-size:14px;line-height:1.7}
  .tdh-home .add{display:block;width:100%;margin-top:16px;border:1px dashed var(--accent);background:transparent;color:var(--accent);border-radius:14px;padding:13px;font:inherit;font-size:15px;font-weight:700;cursor:pointer}
  .card.tdh-flash{animation:tdhFlash 1.8s cubic-bezier(.2,.8,.2,1);position:relative;z-index:1}
  @keyframes tdhFlash{0%{transform:scale(1);box-shadow:0 0 0 0 color-mix(in srgb,var(--accent) 60%,transparent)}18%{transform:scale(1.035);box-shadow:0 0 0 4px var(--accent),0 14px 30px -12px rgba(0,0,0,.35)}36%{transform:scale(.99)}52%{transform:scale(1.015);box-shadow:0 0 0 4px var(--accent)}75%{transform:scale(1)}100%{box-shadow:0 0 0 0 transparent}}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  document.documentElement.style.setProperty("--tab-h", UI === "C" ? "58px" : UI === "D1" ? "56px" : "0px");

  // ---------- 切換畫面 ----------
  let cur = null;
  const MODES = ["find", "live", "close"];
  const fb = () => document.getElementById("findBar");
  function later(fn, n = 0) { if (!fn() && n < 40) setTimeout(() => later(fn, n + 1), 200); }
  function goMode(m, opt = {}) {
    if (T.closeManage && T.closeManage(m)) return;
    closeHome();
    const b = document.querySelector(`.mode[data-m="${m}"]`); if (b) b.click();
    window.scrollTo(0, 0);
    const w = document.querySelector(".wrap"); if (w) { w.classList.remove("tdh-vin"); void w.offsetWidth; w.classList.add("tdh-vin"); }
    const pickTab = () => { if (!opt.ptab) return true; const t = document.querySelector(`.ptabs button[data-t="${opt.ptab}"]`); if (t) { t.click(); return true; } return false; };
    if (opt.caseId && m !== "find") setTimeout(() => later(() => {   // 選到那個案子
      const sel = document.getElementById("caseSel");
      const o = sel && [...sel.options].find(x => x.value.replace(/-/g, "").includes(opt.caseId));
      if (!o) return false;
      if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event("change", { bubbles: true })); }
      setTimeout(() => later(pickTab), 150); return true;
    }), 60);
    else if (opt.ptab) setTimeout(() => later(pickTab), 60);
    if (opt.caseId && m === "find") setTimeout(() => later(() => {   // Call 人：捲到那個案子並閃一下
      const cid = String(opt.caseId).replace(/-/g, "");
      const all = [...document.querySelectorAll("#list .card")];
      let cs = all.filter(x => (x.dataset.url || "").replace(/-/g, "").includes(cid));
      if (!cs.length) { const ch = document.querySelector('#findView .tab[data-f="all"]'); if (ch && !ch.classList.contains("on")) ch.click(); return false; }
      cs[0].scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => cs.forEach(c => { c.classList.remove("tdh-flash"); void c.offsetWidth; c.classList.add("tdh-flash"); }), 350); return true;
    }), 60);
  }
  function show(view, opt = {}) {
    const prev = cur;
    cur = view;
    try { localStorage.setItem("tdh.tab", view); } catch (e) {}
    document.querySelectorAll(".tdh-tabbar button").forEach(b => b.classList.toggle("on", b.dataset.t === view));
    setTimeout(() => document.dispatchEvent(new CustomEvent("tdh:view", { detail: view })), 0);
    closeDrawer();
    if (MODES.includes(view)) return goMode(view, opt);
    if (view === "home") { if (T.closeManage && T.closeManage("home")) return; openHome(); return; }
    closeHome();
    if (fb()) fb().hidden = true;
    if (UI === "C") { T.openManage({ section: view === "lists" ? "lists" : "cases", caseId: opt.caseId, scrollTo: opt.scrollTo, from: opt.caseId && prev !== view ? prev : null }); return; }
    T.openManage({ only: view, caseId: opt.caseId, add: opt.add, scrollTo: opt.scrollTo, from: opt.caseId && prev !== view ? prev : null });
  }
  T.showTab = (v, opt) => show(v === "lists" && UI !== "C" ? "crew" : v, opt);
  T.currentTab = () => cur;

  // ---------- 左側選單（D1、D2） ----------
  let drawer = null;
  const SOLO = !!(T.solo && T.solo()) && UI !== "C";
  T.DISCORD_URL = "https://discord.gg/R6HhEq8rZn";   // 劇場幫幫 Discord 社群（永久邀請）
  const DONATE_URL = "";   // 贊助連結：之後填上就會生效
  function buildDrawer() {
    drawer = document.createElement("div"); drawer.className = "tdh-drawer";
    const main = UI === "D2" ? [["home", "首頁"], ["find", "Call 人"], ["live", "每日打卡"], ["close", "結案"]] : [];
    drawer.innerHTML = `<div class="sh"></div><div class="pn"><h2>劇場幫幫</h2><div class="scr">
      <button class="new" data-new="1">＋ 新增案子</button>
      <div class="dv"></div>
      ${main.map(([v, t]) => `<button class="it" data-v="${v}">${t}</button>`).join("")}
      ${UI === "D1" ? "" : `<button class="it" data-v="cases">我的案子</button>`}
      <button class="it" data-fill="1" hidden><span class="tdh-beta">Beta</span>自動填寫製作表單</button>
      <div class="dv" data-mev hidden></div>
      <button class="it db" id="dbTog" ${SOLO ? "hidden" : ""}><span style="flex:1">資料庫</span><span class="car">${CHEV}</span></button>
      <div class="dbl" id="dbWrap" ${SOLO ? "hidden" : ""}><div id="dbList">${[["troupe", "劇團"], ["crew", "Crew"], ["venue", "場館"]].map(([v, t]) => `<button class="it sub" data-v="${v}">${t}</button>`).join("")}</div></div>
      </div>
      <div class="sync" id="drSync"></div>
      <button class="it dr-fb" id="drComm"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/></svg><span>有問題、想改什麼，跟我說</span><span class="car">${CHEV}</span></button>   <!-- 2026-12-03：簡單的一列＋簡約圖示 -->
      ${DONATE_URL ? `<button class="donate" id="drDonate"><span>☕</span><b>支持劇場幫幫</b><small>維護需要時間和成本，喜歡的話請我喝杯咖啡</small></button>` : ""}
      ${T.cfg.mode === "google" && T.cfg.gEmail ? `<div class="acct"><button class="acc" id="drAcct">${T.cfg.gPic ? `<img src="${T.cfg.gPic}" alt="" referrerpolicy="no-referrer">` : `<i>${(T.cfg.gName || T.cfg.tdName || T.cfg.gEmail || "?").trim().slice(0, 1).toUpperCase()}</i>`}<span><b>${(T.cfg.gName || T.cfg.tdName || "Google 帳號").replace(/</g, "&lt;")}</b><small>${T.cfg.gEmail.replace(/</g, "&lt;")}</small></span><em></em></button>
        <div class="accm" id="drAcctM"><div class="acc-note">資料和設定都存在這個 Google 帳號的雲端硬碟。換手機、刪掉主畫面圖示，用同一個帳號登入就會回來。</div><button type="button" id="drOut">登出</button></div></div>` : ""}
      <div class="foot">${UI !== "D1" ? `<div class="ver">介面 ${UI}（測試）</div>` : ""}</div></div>`;   /* 2026-12-03：設定改到右上角齒輪 */
    document.body.appendChild(drawer);
    drawer.querySelector(".sh").onclick = closeDrawer;
    drawer.querySelectorAll("[data-v]").forEach(b => b.onclick = () => show(b.dataset.v));
    drawer.querySelector("[data-fill]").onclick = () => { closeDrawer(); T.forms && T.forms.hub(); };
    drawer.querySelector("[data-new]").onclick = () => show("cases", { add: true });
    if (drawer.querySelector("#drAcct")) {
      drawer.querySelector("#drAcct").onclick = () => {};   // 只顯示，不展開
      drawer.querySelector("#drOut").onclick = () => T.logout && T.logout();
      const im = drawer.querySelector("#drAcct img"); if (im) im.onerror = () => { im.replaceWith(Object.assign(document.createElement("i"), { textContent: (T.cfg.gName || T.cfg.gEmail || "?").slice(0, 1).toUpperCase() })); };
    }
    drawer.querySelector("#drComm").onclick = () => { closeDrawer(); T.feedback ? T.feedback.open() : window.open(T.DISCORD_URL, "_blank", "noopener"); };   // 2026-12-03：直接寫回報（不再連到 Discord）
    if (drawer.querySelector("#drDonate")) drawer.querySelector("#drDonate").onclick = () => { if (DONATE_URL) window.open(DONATE_URL, "_blank", "noopener"); else if (T.toast) T.toast("贊助連結準備中，謝謝你！"); };
    [["#dbTog", "#dbWrap"]].forEach(([t, l]) => drawer.querySelector(t).onclick = () => { const el = drawer.querySelector(l), on = !el.classList.contains("open"); el.classList.toggle("open", on); drawer.querySelector(t).classList.toggle("open", on); });
    if (drawer.querySelector("[data-set]")) drawer.querySelector("[data-set]").onclick = () => { T.openSettings && T.openSettings(() => openDrawer()); setTimeout(() => drawer.classList.remove("open"), 250); };
    let x0 = null, y0 = 0, lk = null, dx = 0, w = 300, h = [];   // 往左滑關閉：選單跟著手指
    drawer.addEventListener("touchstart", e => { if (!drawer.classList.contains("open")) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; lk = null; dx = 0; h = []; }, { passive: true });
    drawer.addEventListener("touchmove", e => {
      if (x0 === null) return;
      const t = e.touches[0]; dx = Math.min(0, t.clientX - x0);
      if (lk === null && (Math.abs(t.clientX - x0) > 8 || Math.abs(t.clientY - y0) > 8)) { lk = (x0 - t.clientX) > Math.abs(t.clientY - y0) ? "x" : "y"; if (lk === "x") { w = T.drawerDrag.width(); T.drawerDrag.begin(); } }
      if (lk !== "x") return;
      if (e.cancelable) e.preventDefault();
      h.push([t.clientX, e.timeStamp]); if (h.length > 5) h.shift();
      T.drawerDrag.move(Math.max(0, 1 + dx / w));
    }, { passive: false });
    const dEnd = () => {
      if (x0 !== null && lk === "x") { let v = 0; if (h.length > 1) v = (h[h.length - 1][0] - h[0][0]) / Math.max(1, h[h.length - 1][1] - h[0][1]); T.drawerDrag.end(!(dx < -w * 0.35 || (v < -0.45 && dx < -24))); }
      x0 = null; lk = null;
    };
    drawer.addEventListener("touchend", dEnd); drawer.addEventListener("touchcancel", dEnd);
  }
  const OWNER = ["u_a9fe15041ac9b9aa475ecd2e"];
  T.isOwner = async () => { try { if (localStorage.getItem("tdh.ph.me")) return true; const raw = (T.cfg || {}).cloud || ""; if (!raw) return false;
    const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tdh:" + raw)); return OWNER.includes("u_" + Array.from(new Uint8Array(h)).slice(0, 12).map(x => x.toString(16).padStart(2, "0")).join("")); } catch (e) { return false; } };
  function openDrawer() {
    if (!drawer) buildDrawer();
    drawer.querySelectorAll(".it[data-v]").forEach(b => b.classList.toggle("on", b.dataset.v === cur));
    if (["troupe", "crew", "venue"].includes(cur)) { drawer.querySelector("#dbWrap").classList.add("open"); drawer.querySelector("#dbTog").classList.add("open"); }
    const at = T.snap ? T.snap.syncAt() : 0, sy = drawer.querySelector("#drSync");
    if (sy) { const d = new Date(at); sy.textContent = at ? `資料更新於 ${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}・往下拉可重新整理` : ""; }
    // 2026-12-03：自動填寫製作表單先只開放給冠佑（這台有 ?ph=me 標記，或是他的雲端帳號）
    T.isOwner().then(ok => drawer.querySelectorAll("[data-fill],[data-mev]").forEach(b => b.hidden = !ok));
    requestAnimationFrame(() => drawer.classList.add("open"));
  }
  function closeDrawer() { if (drawer) drawer.classList.remove("open"); }
  // 即將到來：今天起一個月內會有的案子（進場中的也算），依日期排
  async function fillUpcoming(rl) {
    if (!rl.children.length) rl.innerHTML = `<div class="none">換景中，請稍候…</div>`;
    let cases = [];
    try { cases = await T.store().list("cases"); } catch (e) { rl.innerHTML = `<div class="none">讀取失敗</div>`; return; }
    const today = T.isoDay(new Date()), lim = new Date(); lim.setDate(lim.getDate() + 30); const til = T.isoDay(lim);
    const sd = (iso) => { const d = new Date(iso + "T00:00:00"); return `${d.getMonth() + 1}/${d.getDate()}`; };
    const rows = cases.filter(c => !c["封存"] && c["進場日期"] && c["進場日期"].start).map(c => {
      const s = c["進場日期"].start, e = c["進場日期"].end || s, l = (c["裝車時間"] || {}).start || s;
      return { c, first: l < s ? l : s, e };
    }).filter(r => r.e >= today && r.first <= til).sort((a, b) => a.first.localeCompare(b.first));
    rl.innerHTML = rows.length ? rows.map(({ c, first, e }) => `<button class="it sub up" data-rc="${esc(c.id)}"><span class="dt">${sd(first)}</span><span class="nm">${esc(c["案名"] || "（沒有案名）")}</span>${first <= today ? `<span class="lv">進場中</span>` : ""}</button>`).join("")
      : `<div class="none">接下來一個月沒有案子</div>`;
    rl.querySelectorAll("[data-rc]").forEach(b => b.onclick = () => show("cases", { caseId: b.dataset.rc }));
  }
  // 選單跟著手指：從左邊拉出來（swipe.js 用）、往左推回去
  T.drawerDrag = {
    start() { if (UI === "C" || !document.querySelector(".tdh-menu")) return false; openDrawer(); this.begin(); return true; },
    begin() { const pn = drawer.querySelector(".pn"), sh = drawer.querySelector(".sh"); drawer.classList.add("open"); pn.style.transition = sh.style.transition = "none"; },
    width() { return drawer ? drawer.querySelector(".pn").offsetWidth || 300 : 300; },
    move(p) { const pn = drawer.querySelector(".pn"), sh = drawer.querySelector(".sh"); pn.style.transform = `translateX(${(p - 1) * 100}%)`; sh.style.background = `rgba(0,0,0,${(0.38 * p).toFixed(3)})`; },
    end(open) {
      const pn = drawer.querySelector(".pn"), sh = drawer.querySelector(".sh");
      pn.style.transition = sh.style.transition = "";
      pn.style.transform = ""; sh.style.background = "";
      if (!open) closeDrawer();
    },
  };
  T.openDrawer = () => { if (UI !== "C" && document.querySelector(".tdh-menu")) openDrawer(); };
  const GEAR = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 8.9 4.6 1.7 1.7 0 0 0 9.97 3.04V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9c.26.6.85 1 1.51 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15z"/></svg>`;
  T.menuButton = () => { const b = document.createElement("button"); b.className = "tdh-menu"; b.type = "button"; b.setAttribute("aria-label", "選單"); b.innerHTML = MENU; b.onclick = openDrawer; return b; };

  // ---------- D2 首頁：手上的案子 ----------
  let home = null;
  const WK = "日一二三四五六";
  const md = (iso) => { if (!iso) return ""; const d = new Date(iso + "T00:00:00"); return `${d.getMonth() + 1}/${d.getDate()}(${WK[d.getDay()]})`; };
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function closeHome() { if (home) { home.remove(); home = null; document.documentElement.style.overflow = ""; document.documentElement.classList.remove("tdh-lock"); } }
  async function openHome() {
    closeHome(); if (fb()) fb().hidden = true;
    home = document.createElement("div"); home.className = "tdh-home";
    home.innerHTML = `<div class="in"><div class="hd"><span id="hmMenu"></span><h1>我的案子</h1></div><div class="sub" id="hmSub">換景中，請稍候…</div><div id="hmList"></div><button class="add" id="hmAdd">＋ 新增案子</button></div>`;
    document.body.appendChild(home); document.documentElement.style.overflow = "hidden"; document.documentElement.classList.add("tdh-lock"); window.scrollTo(0, 0);
    home.querySelector("#hmMenu").replaceWith(T.menuButton());
    home.querySelector("#hmAdd").onclick = () => show("cases", { add: true });
    const me = home;
    try {
      const [cases, troupes, venues] = await Promise.all(["cases", "troupe", "venue"].map(k => T.store().list(k)));
      if (home !== me) return;
      const nm = (arr, id, f) => { const r = arr.find(x => x.id === id); return r ? r[f] : ""; };
      const today = T.isoDay(new Date()), back = new Date(); back.setDate(back.getDate() - 21); const cut = T.isoDay(back);
      const rows = cases.filter(c => !c["封存"] && (!c["職位"] || T.LEAD.includes(c["職位"])) && c["進場日期"] && (c["進場日期"].end || c["進場日期"].start) >= cut).map(c => {
        const s = c["進場日期"].start, e = c["進場日期"].end || s, l = (c["裝車時間"] || {}).start || s;
        const first = l < s ? l : s;
        return { c, s, e, l, stage: today < first ? "find" : today <= e ? "live" : "close" };
      }).sort((a, b) => a.s.localeCompare(b.s));
      let h = "";
      [["live", "進場中"], ["find", "還沒進場"], ["close", "等結案"]].forEach(([stg, label]) => {
        const g = rows.filter(r => r.stage === stg); if (!g.length) return;
        h += `<div class="hm-stg">${label}</div>` + g.map(({ c, s, e, l, stage }) => {
          const tr = (c["劇團"] || []).map(id => nm(troupes, id, "劇團名稱")).filter(Boolean).join("、");
          const vn = (c["進場地點"] || []).map(id => nm(venues, id, "場館名稱")).filter(Boolean).join("、");
          const tags = c["Crew 狀態"] || [], done = tags.includes("全部完成"), need = tags.filter(x => /缺/.test(x));
          const pill = stage === "find" ? (done ? `<span class="pill p-ok">全部找齊</span>` : `<span class="pill p-find">Call 人中</span>`) : stage === "live" ? `<span class="pill p-live">進場中</span>` : `<span class="pill p-close">等結案</span>`;
          const btn = stage === "find" ? `${done ? "" : `<button class="pri" data-go="find">Call 人</button>`}<button data-go="case">排班表</button>`
            : stage === "live" ? `<button class="pri" data-go="live">今天收工，打卡</button><button data-go="case">排班表</button>`
            : `<button class="pri" data-go="sheet">時段表</button><button data-go="give">對帳卡</button>`;
          return `<div class="cd" data-id="${c.id}"><div class="t"><b>${esc(tr ? `${tr}《${c["案名"]}》` : c["案名"])}</b>${pill}</div>
            <small>${l < s ? md(l) + " 裝車・" : ""}${md(s)}${e !== s ? " – " + md(e) : ""}${vn ? "　@" + esc(vn) : ""}</small>
            ${stage === "find" && !done ? need.map(x => `<span class="tg">${esc(x)}</span>`).join("") : ""}
            <div class="bt">${btn}</div></div>`;
        }).join("");
      });
      me.querySelector("#hmSub").textContent = rows.length ? `手上 ${rows.length} 檔` : "";
      me.querySelector("#hmList").innerHTML = h || `<div class="empty">最近沒有案子。<br>按下面的「＋ 新增案子」開始。</div>`;
      me.querySelectorAll(".cd [data-go]").forEach(b => b.onclick = () => {
        const id = b.closest(".cd").dataset.id, g = b.dataset.go;
        if (g === "case") show("cases", { caseId: id });
        else if (g === "find") show("find", { caseId: id });
        else if (g === "live") show("live", { caseId: id, ptab: "punch" });
        else show("close", { caseId: id, ptab: g });
      });
    } catch (e) { if (home === me) me.querySelector("#hmSub").textContent = "讀取失敗：" + (e.message || e); }
  }

  // ---------- 往下拉重新整理、回到 app 時自動更新 ----------
  T.refreshNow = () => refreshNow();
  async function refreshNow() {
    try { const m = await window.claude.use("mcp"); await m.invalidate("Notion"); } catch (e) { if (T.gstore) T.gstore.invalidate(); }
    // Call 人、打卡在背景也要更新，切過去才不會是舊的
    const bgRefresh = () => { const b = document.getElementById("refresh"); if (b) b.click(); if (window.__punch && window.__punch.refresh) window.__punch.refresh(); };
    const mg = document.querySelector(".mg.embed");
    if (mg && mg.offsetParent !== null) {
      if (T.manageRefresh) await T.manageRefresh();
      bgRefresh(); return;
    }
    if (home) { bgRefresh(); await openHome(); return; }
    // Call 人、打卡兩邊都重新讀（打卡在背景也要更新，切過去才不會是舊的）
    const b = document.getElementById("refresh"); if (b) b.click();
    if (window.__punch && window.__punch.refresh) window.__punch.refresh();
  }
  T.refreshNow = refreshNow;
  // 輕微震動：Android 用 vibrate；iPhone（iOS 17.4 以後）借用「開關」元件被點時的系統觸覺回饋
  function haptic() {
    try { if (navigator.vibrate) { navigator.vibrate(8); return; } } catch (e) {}
    try {
      const lb = document.createElement("label"), inp = document.createElement("input");
      inp.type = "checkbox"; inp.setAttribute("switch", ""); lb.setAttribute("aria-hidden", "true"); lb.style.display = "none";
      // 2026-12-28：這個「按一下」是程式自己按的，不要讓 PostHog 記成點擊（之前每次震動都記一筆，連續震動還被算成「連按」）
      lb.className = "ph-no-capture"; inp.className = "ph-no-capture"; lb.dataset.tdhHaptic = "1";
      lb.appendChild(inp); document.head.appendChild(lb); lb.click(); lb.remove();
    } catch (e) {}
  }
  T.haptic = haptic;
  // 2026-12-02：Call 人頁拿掉「資料更新於…來自劇場幫幫雲端」那行和「排序」，固定照日期排
  try { localStorage.removeItem("tdh.findSort"); } catch (e) {}
  { const st = document.createElement("style"); st.textContent = "#fresh{display:none!important}.fsort{display:none!important}#findBar.has-sel #all{display:none!important}#findView .tabs{display:none!important}"
    + ".fnote{margin:10px 0 6px;font-size:13px;font-weight:600;color:var(--ink)}"
    + ".fsteps{display:flex;flex-wrap:wrap;gap:6px 14px;margin:0 0 14px;font-size:12.5px;color:var(--muted)}.fsteps span{display:inline-flex;align-items:center;gap:5px}.fsteps b{width:17px;height:17px;border-radius:50%;background:var(--accent);color:var(--accent-ink,#fff);font-size:11px;display:inline-flex;align-items:center;justify-content:center}"
    + "#list .card .msgl{font-size:12px;font-weight:600;color:var(--muted);margin:10px 0 5px}#list .card pre{background:var(--sel,rgba(0,0,0,.04));border:1.5px dashed var(--line);border-radius:12px;padding:10px 12px}#list .card.sel pre{border-style:solid;border-color:var(--accent)}"
    + "#list .card.sel{background:var(--card)!important}#list .card.sel pre{background:var(--card);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 22%,transparent)}#list .card.sel>.meta,#list .card.sel>.csum,#list .card.sel>.cact{opacity:.4;transition:opacity .2s}"
    + "#list .card .meta{display:flex;align-items:center;gap:6px;flex-wrap:nowrap;min-width:0}#list .card .meta .case{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + "#list .card{position:relative}#list .card .tblBtn.go{position:absolute;right:6px;top:53px;transform:translateY(-50%);width:34px;height:44px;padding:0;border:0;border-radius:10px;background:transparent;color:var(--muted);font-size:24px;line-height:1;margin:0}#list .card .meta,#list .card .csum,#list .card .cact{margin-right:30px}"
    + "#list .card .csum{margin-top:6px;font-size:13.5px;color:var(--muted);min-width:0}#list .card .csum .when{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#list .card .cact{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;min-height:26px}"
    + "#list .card .peekBtn{flex:0 0 auto;border:0;background:transparent;color:var(--accent);font:inherit;font-size:12.5px;font-weight:700;padding:2px 0;cursor:pointer}"
    + "#list .card .ak-row.mini{flex:0 0 auto;margin:0;padding:2px 9px;border-radius:999px;font-size:12px;background:var(--bg)}#list .card .ak-row.mini .go{display:none}"
    + "#list .card pre,#list .card .cardBtns{display:none}#list .card.sel pre,#list .card.peek pre{display:block;margin-top:10px}#list .card.sel .cardBtns,#list .card.peek .cardBtns{display:flex;justify-content:flex-end;margin-top:6px}"
    + "#list .card .bookBar{flex:0 0 auto;width:auto;margin:0;padding:3px 4px;background:transparent;color:var(--accent);font-size:13px;font-weight:700}#list .card .msgl{display:none}#list .card .info:empty{display:none}#list .card.sel .peekBtn{display:none}#list .card .bk-h{color:var(--accent)!important;font-size:13px}"; /* 2026-12-02：選了之後只亮會複製的那段，其他變暗 */ document.head.appendChild(st); }
  // 2026-12-02：iPhone 會把 App 裡的欄位誤認成登入欄位，跳出「要使用密碼登入…嗎？」
  // ① 所有輸入框都標成不要自動填寫 ② 欄位已經看不到（編輯框關掉、截圖）就把游標拿掉
  const noFill = (el) => { if (el.dataset.nofill) return; el.dataset.nofill = "1"; if (!el.hasAttribute("autocomplete") || el.getAttribute("autocomplete") === "on") el.setAttribute("autocomplete", "off"); el.setAttribute("data-lpignore", "true"); el.setAttribute("data-1p-ignore", ""); };
  const scanFill = (root) => { try { (root.querySelectorAll ? root : document).querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea").forEach(noFill); } catch (e) {} };
  document.addEventListener("DOMContentLoaded", () => { scanFill(document); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (/^(INPUT|TEXTAREA)$/.test(n.tagName)) noFill(n); else scanFill(n); } }))).observe(document.body, { childList: true, subtree: true }); });
  const dropHiddenFocus = () => { const ae = document.activeElement; if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && (!ae.offsetParent || ae.closest(".ie-ed:not(.open)"))) ae.blur(); };
  document.addEventListener("click", () => setTimeout(dropHiddenFocus, 0), true);
  // 2026-12-03：還是會跳：點到輸入框以外的地方（按鈕、加減、勾選）就先把游標拿掉，畫面上沒有正在打字的欄位，截圖就不會跳密碼
  document.addEventListener("touchstart", (e) => { const ae = document.activeElement, t = e.target;
    if (!ae || !/^(INPUT|TEXTAREA)$/.test(ae.tagName) || !t || !t.closest || t === ae) return;
    if (t.closest("input,textarea,select,label,.cb,.cb-list")) return;   // 下拉選單（場館、劇團）要靠游標還在才選得到
    ae.blur(); }, { passive: true, capture: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") { const ae = document.activeElement; if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) ae.blur(); } });
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-shot], .shotBtn, #shotLayer")) { const ae = document.activeElement; if (ae && ae.blur) ae.blur(); } }, true);
  // 常按的按鈕：點下去輕輕震一下（iPhone 只在「點一下」時允許）。之後要加，往這裡加選擇器
  const HAPTIC_SEL = [
    ".tdh-tabbar button",                         // 底部分頁
    "#copy", "[data-copy]", "button.primary",     // 複製訊息、主要按鈕
    ".qrow button", ".mini.same", ".offbtn", ".segc button", ".slot", ".pchip",      // 打卡：常用時間、同前一天、沒上班
    ".ie-btns .pri", "[data-ok]",                 // 編輯完按「好」存檔
    ".mg-tag", ".me-chips button",                // 選標籤（缺幾、不吃的）
    ".fm-go",                                      // 自動填寫、傳表單
    ".mg-tabs button", ".mg-sub button",          // 上方頁籤：案子、資料庫、篩選
    ".tabs button", ".ptabs button", ".fsort button",              // Call 人（全部／全程／裝拆）、時段費／時段表…
    ".tdh-chips button", ".tdh-seg button", "#tdhSave", ".tdh-st button",   // 設定：職稱／組別選項、外觀切換、儲存
    ".cf-slot button", ".ak-c", ".ak-st button", ".ak-done", ".ak-hd button", ".ak-row",  // 只來某幾段、問人
  ].join(",");
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(HAPTIC_SEL); if (b && !b.disabled) haptic(); }, true);
  function setupPull() {
    const tip = document.createElement("div"); tip.className = "tdh-ptr";
    tip.innerHTML = `<svg viewBox="0 0 30 30" class="ring"><circle class="trk" cx="15" cy="15" r="12"/><circle class="arc" cx="15" cy="15" r="12"/><path class="arw" d="M15 9.5v11M10.8 16.3l4.2 4.2 4.2-4.2"/></svg><svg viewBox="0 0 30 30"><path class="chk" d="M9.5 15.5l3.8 3.8 7.2-7.6"/></svg>`;
    document.body.appendChild(tip);
    const arc = tip.querySelector(".arc"), arw = tip.querySelector(".arw");
    const TH = 78, REST = 64;   // 拉超過 TH 放開就更新；更新時畫面停在 REST
    let y0 = null, x0 = 0, dy = 0, busy = false, ready = false, kids = [], dir = null;
    // 畫面跟著手指往下（固定在畫面上的東西不動）
    const viewOf = () => {
      const emb = document.querySelector(".mg.embed");
      if (emb && emb.offsetParent !== null) return emb.querySelector("#mgBody") ? [emb.querySelector("#mgBody")] : [];
      const v = [home, document.getElementById("findView"), document.getElementById("punchView")].find(x => x && x.offsetParent !== null && getComputedStyle(x).display !== "none");
      return v ? [...v.children].filter(c => !["fixed", "absolute"].includes(getComputedStyle(c).position)) : [];
    };
    const move = (y, spring) => kids.forEach(k => { k.style.transition = spring ? "transform .45s cubic-bezier(.2,1,.3,1)" : "none"; k.style.transform = y ? `translateY(${y}px)` : ""; });
    const place = (y, sc, op) => { tip.style.transform = `translateY(${Math.max(y / 2 - 21, -60)}px) scale(${sc})`; tip.style.opacity = op; };
    const reset = () => { tip.classList.add("spring"); tip.classList.remove("ready", "loading", "done"); tip.style.transform = ""; tip.style.opacity = ""; arc.style.strokeDashoffset = ""; arw.style.transform = ""; move(0, true); };
    document.addEventListener("touchstart", e => {
      if (busy || e.target.closest(".cc-sc, .cc-chk")) { y0 = null; return; }   // 行事曆自己上下滑
      const emb = document.querySelector(".mg.embed");
      if (document.querySelector(".mg:not(.embed), .tdh-ov, .tdh-drawer.open, .mg-modal, .ak-ov, .psheet.show, .tdh-tour") || document.body.classList.contains("tdh-sheet-open")) { y0 = null; return; }
      const sc = emb ? emb.querySelector("#mgScroll") : null;
      const top = sc ? sc.scrollTop : home ? home.scrollTop : window.scrollY;
      y0 = top <= 0 ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; dy = 0; dir = null; ready = false; kids = y0 === null ? [] : viewOf();
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (y0 === null) return; dy = e.touches[0].clientY - y0;
      // 2026-12-03：先看手指往哪個方向：橫的（左滑刪除）就不算下拉更新
      if (dir === null) { const mx = Math.abs(e.touches[0].clientX - x0); if (mx + Math.abs(dy) < 10) return; dir = mx > Math.abs(dy) * 0.7 ? "x" : "y"; }
      if (dir === "x") { if (tip.style.opacity) reset(); y0 = null; return; }
      if (dy <= 6) { if (tip.style.opacity) reset(); return; }
      tip.classList.remove("spring");
      const p = Math.min(dy / TH, 1);
      const y = 118 * (1 - Math.exp(-dy / 150));   // 越拉越緊的橡皮筋
      place(y, .6 + .4 * Math.min(dy / 40, 1), Math.min(dy / 30, 1)); move(y);
      arc.style.strokeDashoffset = 75.4 * (1 - p);
      arw.style.transform = `rotate(${p >= 1 ? 180 : 0}deg)`;   // 到門檻才翻成往上：放開就更新
      arw.style.transition = p >= 1 ? "transform .25s cubic-bezier(.3,1.5,.5,1)" : "none";
      if (p >= 1 && !ready) { ready = true; tip.classList.add("ready"); if (navigator.vibrate) haptic(); }   // Android：到門檻就震
      else if (p < 1 && ready) { ready = false; tip.classList.remove("ready"); }
    }, { passive: true });
    document.addEventListener("touchend", async () => {
      if (y0 === null) return;
      const go = dy >= TH; y0 = null; dy = 0;
      if (!go) { reset(); return; }
      // iPhone 只有「點一下」才允許網頁觸發震動，拖曳放開不算，所以下拉更新在 iPhone 上不震
      busy = true; document.documentElement.classList.add("tdh-ptr-on");   // 更新中：各頁不要再跳「讀取中」
      tip.classList.add("spring", "loading"); arc.style.strokeDashoffset = ""; place(REST, 1, 1); move(REST, true);
      const t0 = Date.now();
      try { await Promise.race([refreshNow(), new Promise(r => setTimeout(r, 8000))]); } catch (e) {}
      await new Promise(r => setTimeout(r, Math.max(0, 900 - (Date.now() - t0))));
      tip.classList.remove("loading", "ready"); tip.classList.add("done");
      await new Promise(r => setTimeout(r, 750));
      tip.classList.add("spring"); place(-30, .5, 0); kids = viewOf(); move(0, true);   // 畫面可能重畫過，重新抓
      await new Promise(r => setTimeout(r, 450));
      reset(); kids.forEach(k => k.style.transition = ""); tip.classList.remove("spring"); busy = false; document.documentElement.classList.remove("tdh-ptr-on");
    });
    // 不再自動更新：資料先用手機裡存的，想看最新就往下拉
  }

  // ---------- 啟動 ----------
  document.addEventListener("DOMContentLoaded", () => {
    if (UI !== "C") {
      document.body.classList.add("tdh-d");
      document.querySelectorAll("#findView header, #punchView header").forEach(h => h.insertBefore(T.menuButton(), h.firstChild));
      // 2026-12-03：設定的齒輪放右上角（左邊選單不放設定）
      setTimeout(() => document.querySelectorAll("#findView header, #punchView header").forEach(h => { if (h.querySelector(".tdh-gearh")) return; const g = document.createElement("button"); g.type = "button"; g.className = "tdh-gearh"; g.setAttribute("aria-label", "設定"); g.innerHTML = GEAR; g.onclick = () => T.openSettings && T.openSettings(); h.appendChild(g); }), 400);
      setupPull();
    }
    const TABS = UI === "C" ? [
      ["cases", "案子", I('<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>')],
      ["find", "Call 人", I('<circle cx="10" cy="8" r="3.5"/><path d="M3.5 19c.8-3.4 3.4-5.2 6.5-5.2 1.4 0 2.7.4 3.8 1.1"/><path d="M18 14v6M15 17h6"/>')],
      ["live", "打卡", I('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 2.8h5"/>')],
      ["close", "結案", I('<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9h17M9 9v11"/>')],
      ["lists", "名單", I('<path d="M16 19v-1.2a3.8 3.8 0 0 0-3.8-3.8H7.8A3.8 3.8 0 0 0 4 17.8V19"/><circle cx="10" cy="7.5" r="3.5"/><path d="M20 19v-1.2a3.8 3.8 0 0 0-2.8-3.6M15.5 4.2a3.6 3.6 0 0 1 0 6.6"/>')],
    ] : UI === "D1" ? (() => {
      const CASE = ["cases", "我的案子", I('<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.75" cy="6.5" r=".9"/><circle cx="4.75" cy="12" r=".9"/><circle cx="4.75" cy="17.5" r=".9"/>')];
      const FIND = ["find", "Call 人", I('<rect x="9.5" y="7" width="9" height="14" rx="2"/><path d="M14.5 7V5a2 2 0 0 0-2-2h-5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"/>')];
      const LIVE = ["live", "打卡", I('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>')];
      const CLOSE = ["close", SOLO ? "我的明細" : "結案", SOLO ? I('<path d="M6.5 3.5h11v17l-2.2-1.4-1.9 1.4-1.4-1.1-1.4 1.1-1.9-1.4-2.2 1.4z"/><path d="M9.5 8h5M9.5 11.5h5M9.5 15h3"/>') : I('<path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z"/><path d="M14 3.5v5h5"/><path d="M9 14.2l2.1 2.1 4-4.2"/>')];
      return SOLO ? [CASE, LIVE, CLOSE] : [CASE, FIND, LIVE, CLOSE];
    })() : [];
    if (TABS.length) {
      const bar = document.createElement("nav"); bar.className = "tdh-tabbar" + (UI === "D1" ? " cl" : "");
      bar.innerHTML = `<div>${TABS.map(([k, n, ic]) => `<button type="button" data-t="${k}">${ic}<span>${n}</span></button>`).join("")}</div>`;
      document.body.appendChild(bar);
      bar.querySelectorAll("button").forEach(b => b.onclick = () => show(b.dataset.t));
    }
    const sheets = ["pSheet", "shotLayer"].map(id => document.getElementById(id)).filter(Boolean);
    const sync = () => document.body.classList.toggle("tdh-sheet-open", sheets.some(el => getComputedStyle(el).display !== "none") || !!document.querySelector(".modal.on,.mg-modal"));
    // 所有搜尋欄右邊都有 ✕ 可以一鍵清除
    const decorate = () => document.querySelectorAll('input[placeholder^="搜尋"]:not([data-sx]):not(.cb-q)').forEach(inp => {
      inp.dataset.sx = "1";
      if (inp.parentElement && inp.parentElement.querySelector(".mg-clr")) return;
      const w = document.createElement("span"); w.className = "tdh-sx";
      inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
      const b = document.createElement("button"); b.type = "button"; b.className = "tdh-sxc"; b.setAttribute("aria-label", "清除"); b.textContent = "✕"; w.appendChild(b);
      const syncB = () => { b.style.display = inp.value ? "" : "none"; w.style.display = inp.style.display === "none" ? "none" : ""; };
      inp.addEventListener("input", syncB); syncB();
      b.onclick = () => { inp.value = ""; inp.dispatchEvent(new Event("input", { bubbles: true })); syncB(); inp.focus(); };
    });
    let pend = false; const tick = () => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; sync(); decorate(); }); };
    new MutationObserver(tick).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["style", "class"], childList: true });
    let first = UI === "D2" ? "home" : "find"; try { first = localStorage.getItem("tdh.tab") || first; } catch (e) {}
    const ok = UI === "C" ? ["cases", "find", "live", "close", "lists"] : UI === "D1" ? ["find", "live", "close", "cases", "crew", "venue", "troupe"] : ["home", "find", "live", "close", "cases", "crew", "venue", "troupe"];
    { const tm = String((T.cfg && T.cfg.team) || "").trim(); if (tm && !/舞台/.test(tm)) document.documentElement.classList.add("tdh-noload"); }
    // 舊使用者：把個人設定也存一份到雲端資料表
    try { if (T.cfg.mode === "google" && T.cfg.named && T.gstore && !localStorage.getItem("tdh.prefsSynced")) T.gstore.prefsSet(T.cfg).then(() => localStorage.setItem("tdh.prefsSynced", "1")).catch(() => {}); } catch (e) {}
    if (SOLO) { const i = ok.indexOf("find"); if (i >= 0) ok.splice(i, 1); document.documentElement.classList.add("tdh-solo"); }
    if (!ok.includes(first)) first = UI === "D2" ? "home" : SOLO ? "live" : "find";
    setTimeout(() => show(first), 0);
  });
})();
