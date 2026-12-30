// 劇場幫幫｜管理畫面：不用打開 Notion 或試算表，就能新增、編輯案子、人員、場館、劇團，以及封存做完的案子
(() => {
  const T = window.__tdh;
  const K = { cases: "案子", crew: "Crew", venue: "場館", troupe: "劇團" };
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const WK = "日一二三四五六";
  const md = (iso) => { if (!iso) return ""; const d = new Date(iso + "T00:00:00"); return `${d.getMonth() + 1}/${d.getDate()}(${WK[d.getDay()]})`; };
  const today = () => T.isoDay(new Date());

  const css = `
  .mg{position:fixed;inset:0;z-index:9000;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;font-family:"Noto Sans TC",-apple-system,"PingFang TC","Microsoft JhengHei",sans-serif;-webkit-tap-highlight-color:transparent}
  .mg *{box-sizing:border-box}
  .mg.embed{z-index:14;bottom:calc(var(--tab-h,58px) + env(safe-area-inset-bottom))}
  .mg.embed .mg-body{padding-bottom:96px}
  .mg.embed.d{bottom:calc(var(--tab-h,0px) + env(safe-area-inset-bottom))}
  .mg.embed .mg-add{bottom:calc(var(--tab-h,58px) + env(safe-area-inset-bottom) + 16px)}
  .mg-gear{flex:0 0 40px;width:40px;height:40px;border:0;background:transparent;color:var(--ink);border-radius:10px;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}
  .mg-quick{display:flex;gap:8px;margin:0 0 6px}.mg-quick button{flex:1;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:10px 6px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
  .mg-top{padding:calc(14px + env(safe-area-inset-top)) 14px 0;background:var(--bg)}
  .mg-top>div,.mg-in{max-width:560px;margin:0 auto}
  .mg-row{display:flex;align-items:center;gap:6px;margin-bottom:12px}.mg-row h1{flex:1;font-size:24px;font-weight:700;margin:0}
  .mg-x{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer}
  .mg-tabs{display:flex;gap:6px;margin-bottom:12px}.mg-tabs button{flex:1;border:1px solid var(--line);background:var(--card);border-radius:999px;padding:8px 0;font:inherit;font-size:14px;color:var(--muted);cursor:pointer}
  .mg-tabs button.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
  .mg-body{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:2px 14px calc(96px + env(safe-area-inset-bottom))}
  .mg-search{display:block;width:100%;border:0;border-radius:10px;padding:9px 12px 9px 34px;font:inherit;font-size:16px;color:var(--ink);margin-bottom:10px;outline:none;
    background:color-mix(in srgb,var(--muted) 14%,var(--bg)) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23908a80' stroke-width='2.4' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E") no-repeat 11px 50%}
  .mg-sbox{position:relative}.mg-sbox .mg-search{padding-right:36px}
  .mg-clr{position:absolute;right:8px;top:7px;width:22px;height:22px;border-radius:11px;border:0;background:color-mix(in srgb,var(--muted) 45%,var(--bg));color:var(--card);font-size:11px;font-weight:700;line-height:22px;padding:0;cursor:pointer}
  .mg-search::placeholder{color:var(--muted)}
  .mg-sec{font-size:12px;color:var(--muted);margin:16px 2px 8px;font-weight:600;letter-spacing:.02em}
  .mg-in details>summary{list-style:none}.mg-in details>summary::-webkit-details-marker{display:none}
  .mg-in details>summary::before{content:"▸";display:inline-block;width:14px;transition:transform .15s}.mg-in details[open]>summary::before{transform:rotate(90deg)}
  .mg-sw{position:relative;overflow:hidden;border-radius:14px;margin-bottom:8px;isolation:isolate}
  .mg-sw>.mg-it{margin-bottom:0;position:relative;z-index:2;touch-action:pan-y;will-change:transform;transform:translate3d(0,0,0)}
  .mg-sw>.mg-it:active{transform:none;background:var(--card)}
  .mg-sw>.mg-it::before{content:"";position:absolute;inset:0;border-radius:inherit;background:var(--sel);opacity:0;transition:opacity .2s;pointer-events:none;z-index:-1}
  .mg-sw:not(.sw-drag):not(.sw-r)>.mg-it:active::before{opacity:1;transition:opacity .08s .1s}   /* 按住一下才變色，滑動時不閃 */
  .mg-swdel{position:absolute;inset:0;border:0;border-radius:0;background:#d64545;color:#fff;cursor:pointer;display:flex;align-items:stretch;justify-content:flex-end;padding:0;z-index:1;visibility:hidden;transition:background .15s}
  .mg-sw.sw-r .mg-swdel{visibility:visible}
  .mg-sw.sw-r>.mg-it{border-top-right-radius:0;border-bottom-right-radius:0;border-right-color:transparent}   /* 卡片跟紅色接成一整塊 */
  .mg-swdel svg{width:22px;height:22px;fill:none;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
  .mg-it{display:block;width:100%;text-align:left;background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:11px 14px;margin-bottom:8px;font:inherit;color:inherit;cursor:pointer}
  .mg-it{position:relative;padding-right:40px;transition:transform .15s ease,border-color .2s,background .2s}
  .mg-it::after{content:"";position:absolute;right:17px;top:50%;width:7px;height:7px;border-right:2px solid var(--muted);border-top:2px solid var(--muted);transform:translateY(-50%) rotate(45deg);opacity:.75;transition:right .2s}
  .mg-it:active{transform:scale(.982);background:var(--sel)}
  @media (hover:hover){.mg-it:hover{border-color:var(--accent)}.mg-it:hover::after{right:14px}}
  .mg-gow{display:flex;justify-content:center;margin:26px 0 10px}
  .mg-go{position:relative;display:inline-flex;align-items:center;gap:8px;border:0;background:transparent;color:var(--accent);font:inherit;font-size:17px;font-weight:800;letter-spacing:.06em;padding:8px 4px 6px;cursor:pointer;border-bottom:2px solid currentColor;transition:gap .2s,opacity .15s}
  .mg-go i{display:inline-block;width:8px;height:8px;border-right:2.4px solid currentColor;border-top:2.4px solid currentColor;transform:rotate(45deg);margin-right:3px}
  .mg-go:active{opacity:.6}
  @media (hover:hover){.mg-go:hover{gap:12px}}
  .mg-it b{font-size:15px;font-weight:700;display:block}.mg-it small{color:var(--muted);font-size:12px;display:block;margin-top:3px;line-height:1.5}
  .mg-it .tg,.mg-mc .tg{display:inline-block;font-size:12px;font-weight:500;border-radius:6px;padding:2px 8px;margin:6px 4px 0 0;background:var(--blue);color:var(--blue-ink)}
  .mg-it .tg.ok,.mg-mc .tg.ok{background:var(--sel);color:var(--accent)}.mg-it .tg.w,.mg-mc .tg.w{background:var(--yellow);color:var(--yellow-ink)}
  .tg.nd{display:inline-block;font-size:12px!important;font-weight:700!important;line-height:1.5;padding:2px 8px!important;border-radius:6px!important;color:var(--accent-ink,#fff)!important;white-space:nowrap}
  .kv .tg.nd{margin:2px 4px 2px 0}
  .tg.nd.c-done{background:var(--accent)!important}.tg.nd.c-olive{background:#7a9e2e!important}.tg.nd.c-red{background:#cf3a32!important}
  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .tg.nd.c-red{background:#e5605a!important}}
  :root[data-theme=dark] .tg.nd.c-red{background:#e5605a!important}
  
  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .tg.nd.c-olive{background:#9bbf3c!important}}
  :root[data-theme=dark] .tg.nd.c-olive{background:#9bbf3c!important}
  .tg.nd.c-blue{background:#4a86c5!important}.tg.nd.c-yellow{background:#c99412!important}.tg.nd.c-cyan{background:#0aa3b5!important}.tg.nd.c-orange{background:#d9662b!important}.tg.nd.c-gray{background:#7a746b!important}.tg.nd.c-tea{background:#8a6c55!important}.tg.nd.c-green{background:#3f9a5a!important}.tg.nd.c-purple{background:#7a5aa8!important}
  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .tg.nd.c-cyan{background:#22c3d6!important}:root:not([data-theme=light]) .tg.nd.c-tea{background:#89674a!important;color:#111!important}}
  :root[data-theme=dark] .tg.nd.c-cyan{background:#22c3d6!important}:root[data-theme=dark] .tg.nd.c-tea{background:#89674a!important;color:#111!important}
  .mg-add{position:fixed;left:50%;transform:translateX(-50%);width:calc(100% - 28px);max-width:532px;bottom:calc(14px + env(safe-area-inset-bottom));border:0;border-radius:12px;background:var(--accent);color:var(--accent-ink);font:inherit;font-size:15px;font-weight:700;padding:13px;box-shadow:0 6px 18px rgba(0,0,0,.16);cursor:pointer}
  .mg-empty{background:var(--card);border:1px dashed var(--line);border-radius:14px;text-align:center;color:var(--muted);padding:22px 12px;font-size:14px;line-height:1.7;margin-top:6px}
  .mg-back{border:0;background:none;color:var(--accent);font:inherit;font-size:14px;font-weight:600;padding:4px 0;margin:0 0 6px;cursor:pointer}
  .mg-card{background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:6px 14px 14px;margin-bottom:12px}
  .mg-h{font-size:16px;font-weight:700;color:var(--ink);margin:18px 2px 8px}.mg-f>.mg-h:first-child{margin-top:4px}
  .mg-ct{width:100%;border-collapse:collapse;background:var(--card);table-layout:fixed}
  .mg-ct td{border:1px solid var(--line);padding:0;vertical-align:top}.mg-ct td:first-child{width:34%}
  .mg-f .mg-ct input{border:0;border-radius:0;background:transparent;padding:9px 10px;font-size:15px;min-height:0;height:100%}
  .mg-ct td:first-child{vertical-align:middle}
  .mg-f .mg-ct .ca{font-weight:700}.mg-f .mg-ct input:focus{background:var(--sel)}
  .mg-card h3.big{font-size:16px;font-weight:700;color:var(--ink);letter-spacing:0;margin:12px 0 2px}
  .mg-card h3{font-size:12px;font-weight:600;color:var(--muted);letter-spacing:.02em;margin:10px 0 2px}
  .mg-f label{display:block;font-size:12.5px;color:var(--muted);margin:12px 2px 5px}
  .mg-f input,.mg-f select,.mg-f textarea{display:block;width:100%;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:inherit;font-size:16px;background:var(--bg);color:var(--ink);outline:none;-webkit-appearance:none;appearance:none}
  .mg-f select{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23908a80' stroke-width='3' stroke-linecap='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 12px center;padding-right:32px}
  .mg-f input:focus,.mg-f select:focus,.mg-f textarea:focus{border-color:var(--accent)}
  .mg-f textarea{min-height:76px;line-height:1.6}
  .mg-f .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.mg-f .two>div{min-width:0}
  .mg-f input[type=date]{min-width:0;max-width:100%;min-height:44px;text-align:left}
  .mg-f input::-webkit-date-and-time-value{text-align:left}
  .mg-f label.mg-ck{display:flex;align-items:center;gap:8px;margin:14px 2px 0;font-size:14px;color:var(--ink);cursor:pointer}
  .mg-f .mg-ck input[type=checkbox]{width:17px;height:17px;min-height:0;padding:0;margin:0;flex:0 0 17px;border:0;border-radius:4px;accent-color:var(--accent);-webkit-appearance:auto;appearance:auto}
  .mg-lrow{display:flex;align-items:baseline;justify-content:space-between}.mg-lrow label{margin-bottom:5px}
  .mg-mini{border:0;background:none;color:var(--accent);font:inherit;font-size:13px;font-weight:600;padding:0 2px;cursor:pointer}
  .mg-newrow{display:flex;gap:8px;margin-top:8px}.mg-newrow input{flex:1}.mg-newrow button{flex:0 0 auto;border:0;border-radius:10px;padding:0 14px;font:inherit;font-size:14px;font-weight:700;background:var(--accent);color:var(--accent-ink);cursor:pointer}
  .mg-newrow button.ghost{background:transparent;border:1px solid var(--line);color:var(--muted);font-weight:500}
  .mg-tagrow{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px dashed var(--line)}.mg-tagrow:last-child{border-bottom:0}
  .mg-tagrow>span{flex:0 0 34px;font-size:13px;color:var(--muted);padding-top:9px}.mg-tagrow>div{flex:1;display:flex;flex-wrap:wrap;gap:6px}
  .mg-tag{border:1.5px solid var(--line);border-radius:8px;padding:4px 10px;font:inherit;font-size:13px;background:var(--card);color:var(--muted);cursor:pointer}
  .mg-tag.on{color:var(--accent-ink);font-weight:700}
  .mg-tag.dis{opacity:.35;cursor:default;text-decoration:line-through}
  .mg-tag.on.c-blue{background:#4a86c5;border-color:#4a86c5}.mg-tag.on.c-yellow{background:#c99412;border-color:#c99412}
  .mg-tag.on.c-green{background:#3f9a5a;border-color:#3f9a5a}.mg-tag.on.c-orange{background:#d9662b;border-color:#d9662b}
  .mg-tag.on.c-gray{background:#7a746b;border-color:#7a746b}.mg-tag.on.c-purple{background:#7a5aa8;border-color:#7a5aa8}
  .mg-tag.on.c-red{background:#cf3a32;border-color:#cf3a32}
  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .mg-tag.on.c-red{background:#e5605a;border-color:#e5605a}}
  :root[data-theme=dark] .mg-tag.on.c-red{background:#e5605a;border-color:#e5605a}
  .mg-tag.on.c-olive{background:#7a9e2e;border-color:#7a9e2e}
  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .mg-tag.on.c-olive{background:#9bbf3c;border-color:#9bbf3c}}
  :root[data-theme=dark] .mg-tag.on.c-olive{background:#9bbf3c;border-color:#9bbf3c}
  .mg-tag.on.c-cyan{background:#0aa3b5;border-color:#0aa3b5}.mg-tag.on.c-tea{background:#8a6c55;border-color:#8a6c55}
  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .mg-tag.on.c-cyan{background:#22c3d6;border-color:#22c3d6}:root:not([data-theme=light]) .mg-tag.on.c-tea{background:#89674a;border-color:#89674a;color:#111}}
  :root[data-theme=dark] .mg-tag.on.c-cyan{background:#22c3d6;border-color:#22c3d6}:root[data-theme=dark] .mg-tag.on.c-tea{background:#89674a;border-color:#89674a;color:#111}
  .mg-tag.on.c-default{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
  .mg a{color:var(--accent)}
  .mg-dlg-f.ask{flex-wrap:wrap;align-items:center}
  .mg-askt{flex:1 0 100%;font-size:14px;color:var(--warn,#c0612b);font-weight:700;margin-bottom:8px;animation:mgFade .25s both}
  .mg-views{margin-bottom:4px}
  .cb{position:relative}
  .cb-in{display:flex;align-items:center;gap:8px;border:1.5px solid var(--accent);border-radius:10px;padding:0 10px;background:var(--bg);color:var(--muted)}
  .cb-in input.cb-q{flex:1;min-width:0;border:0!important;background:transparent!important;padding:0!important;height:44px;font:inherit;font-size:16px;color:var(--ink);outline:none}
  .cb-x{border:0;background:transparent;color:var(--muted);font-size:13px;cursor:pointer;padding:6px}
  .cb-list{margin-top:6px;border:1px solid var(--line);border-radius:12px;background:var(--card);overflow:hidden;animation:mgFade .2s both;scroll-margin-bottom:40vh}
  .cb-cap{font-size:12px;color:var(--muted);padding:8px 12px 4px}
  .cb-it,.cb-new{display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;border:0;border-top:1px solid color-mix(in srgb,var(--line) 60%,transparent);background:transparent;color:var(--ink);font:inherit;font-size:15px;padding:11px 12px;cursor:pointer}
  .cb-it:first-of-type{border-top:0}.cb-it:active,.cb-new:active{background:var(--sel)}
  .cb-it.on{color:var(--accent);font-weight:700}.cb-it i{font-style:normal}
  .cb-new{color:var(--accent);font-weight:700}
  .cb.isnew .cb-in::after{content:"新";font-size:11px;font-weight:700;color:var(--accent-ink,#fff);background:var(--accent);border-radius:6px;padding:1px 6px}
  .mg-qn .qn-f{margin-bottom:12px}.mg-qn .qn-f>label{display:block;font-size:13px;color:var(--muted);margin-bottom:5px}
  .mg-qn .qn-f>small{display:block;font-size:12px;color:var(--muted);margin-top:5px}
  .mg-qn .qn-f>input{width:100%;box-sizing:border-box;height:46px;font:inherit;font-size:16px;padding:0 12px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);-webkit-appearance:none;appearance:none;min-width:0;display:block}
  .mg-qn .qn-f>input:focus{border-color:var(--accent);outline:none}
  .mg-qn .qn-f>input[type=date]{text-align:left;font-size:15px}
  .mg-qn .qn-2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mg-qn .qn-2 .qn-f{min-width:0}
  .mg-qn .mg-dlg-h{display:flex;align-items:center;justify-content:space-between}
  .mg-tip{font-size:12px;font-weight:500;color:var(--muted);margin-left:8px}
  .kv.ie{cursor:pointer;position:relative;padding-right:28px!important;transition:background .2s;border-radius:0}
  .kv.ie:active,.kv.ie.on{background:var(--sel)}
  .bk-it{border-top:1px solid var(--line);padding:10px 0}.bk-h{font-size:14px;display:flex;gap:6px;align-items:baseline}.bk-h small{margin-left:auto;color:var(--muted)}
  .bk-rows{margin:6px 0 8px;font-size:13px;line-height:1.7}.bk-rows div{display:flex;gap:10px}.bk-rows span{flex:0 0 100px;color:var(--muted)}.bk-rows em{font-style:normal;flex:1}.bk-it .ak-done{margin-top:0;padding:9px;font-size:14px}
  .kv.ie.ie-inl .pen{display:none}.ie-w{display:block;position:relative}
  .ie-clr{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:22px;height:22px;border:0;border-radius:50%;background:var(--line);color:var(--muted);font:inherit;font-size:16px;line-height:20px;padding:0;cursor:pointer;text-align:center}
  .kv.ie.ie-inl>b{min-width:0}
  .kv.ie.ie-inl>b input,.kv.ie.ie-inl>b textarea,.kv.ie.ie-inl>b select{width:calc(100% + 11.5px);box-sizing:border-box;font:inherit;font-weight:500;line-height:1.6;color:var(--ink);background:var(--bg);border:1.5px solid var(--accent);border-radius:10px;padding:6px 10px;margin:-7.5px 0 -7.5px -11.5px;outline:0;-webkit-appearance:none;appearance:none;display:block;resize:none;overflow:hidden;height:calc(1.6em + 15px);text-align:left}
  .kv.ie.ie-inl>b textarea{height:auto}.kv.ie.ie-inl>b input::-webkit-date-and-time-value{text-align:left;margin:0}
  .kv.ie.ie-inl>b select{padding-right:28px;background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);background-position:calc(100% - 9px) 55%,calc(100% - 4px) 55%;background-size:5px 5px;background-repeat:no-repeat}
  .kv.ie .pen{position:absolute;right:8px;top:50%;width:14px;height:14px;transform:translateY(-50%);opacity:.45;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 20h9'/%3E%3Cpath d='M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 20h9'/%3E%3Cpath d='M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'/%3E%3C/svg%3E") center/contain no-repeat}
  .kv.ie .ph{color:var(--muted);font-weight:400;font-style:normal;opacity:.7}
  .ie-ed{display:grid;grid-template-rows:0fr;transition:grid-template-rows .3s cubic-bezier(.2,.8,.2,1)}
  .ie-ed>div{min-height:0;overflow:hidden}
  .ie-ed.open{grid-template-rows:1fr}
  .ie-ed.open>div{padding:4px 2px 12px}
  .ie-in input,.ie-in select,.ie-in textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 12px;border-radius:10px;border:1.5px solid var(--accent);background:var(--bg);color:var(--ink)}
  .ie-2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ie-2 label{min-width:0;font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:4px}
  .ie-in input,.ie-in select{height:46px;min-width:0;max-width:100%;-webkit-appearance:none;appearance:none;display:block}
  .ie-in input[type=date]{text-align:left;padding:0 10px;font-size:15px;line-height:46px}
  .ie-in input[type=date]::-webkit-date-and-time-value{text-align:left;margin:0}
  .ie-in select{padding-right:34px;background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);background-position:calc(100% - 18px) 50%,calc(100% - 13px) 50%;background-size:5px 5px;background-repeat:no-repeat}
  .ie-newrow{margin-top:8px;display:none}.ie-newrow.on{display:block;animation:mgFade .25s both}
  .ie-newrow small{display:block;font-size:12px;color:var(--muted);margin-top:6px}
  .ie-need .mg-tagrow{margin:4px 0}
  .ie-err{color:#c0392b;font-size:13px;margin-top:6px}.ie-err:empty{display:none}
  .ie-auto{flex:1;align-self:center;font-size:12.5px;color:var(--muted)}
  .ie-btns{display:flex;gap:8px;justify-content:flex-end;margin-top:8px}
  .ie-btns button{border-radius:10px;padding:8px 18px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;border:1.5px solid var(--line);background:transparent;color:inherit}
  .ie-btns .pri{background:var(--accent);color:var(--accent-ink,#fff);border-color:transparent}
  .mg-delw{display:flex;justify-content:center;margin:34px 0 20px}
  .mg-del{border:0;background:transparent;color:#c0392b;font:inherit;font-size:14px;text-decoration:underline;cursor:pointer;padding:8px}
  .mg-dup{border:1.5px solid var(--accent);background:transparent;color:var(--accent);border-radius:12px;font:inherit;font-size:14px;font-weight:700;padding:10px 22px;cursor:pointer}
  .mg-dup:disabled{opacity:.6}
  .mg-delw:has(.mg-dup){margin:26px 0 0}.mg-delw:has(.mg-dup)+.mg-delw{margin-top:14px}
  .mg-del.arm{background:#c0392b;color:#fff;text-decoration:none;border-radius:10px;padding:10px 18px;font-weight:700}
  .mg-rel{margin-top:14px}.mg-rel>summary{font-size:16px}
  .mg-yr{margin:6px 0 4px}
  .mg-yr>summary{list-style:none;display:flex;align-items:center;gap:10px;font-size:19px;font-weight:800;padding:12px 2px;cursor:pointer;color:var(--ink)}
  .mg-yr>summary::-webkit-details-marker{display:none}
  .mg-in details.mg-yr>summary::before,.mg-yr>summary::before{content:"";width:8px;height:8px;border-right:2.4px solid var(--muted);border-top:2.4px solid var(--muted);transform:rotate(45deg);margin:0 4px 0 2px;transition:transform .28s cubic-bezier(.2,.8,.2,1)}
  .mg-in details.mg-yr[open]>summary::before,.mg-yr[open]>summary::before{transform:rotate(135deg)}
  .mg-yr>summary i{font-style:normal;font-size:13px;font-weight:600;color:var(--muted)}
  .mg-yr[open] .mg-yrb{animation:mgFade .3s cubic-bezier(.2,.8,.2,1) both}
  .mg-needw{position:relative;margin-bottom:8px}.mg-needw .mg-it{margin-bottom:0;padding-bottom:46px}
  .mg-gofind{position:absolute;right:14px;left:auto;bottom:10px;display:inline-flex;align-items:center;gap:6px;border:1.5px solid var(--accent);border-radius:10px;padding:5px 10px 5px 12px;background:transparent;color:var(--accent);font:inherit;font-size:13px;font-weight:700;cursor:pointer;transition:transform .12s}
  .mg-gofind:active{transform:scale(.94)}
  .mg-gofind i{width:6px;height:6px;border-right:2px solid currentColor;border-top:2px solid currentColor;transform:rotate(45deg)}
  .mg-hrow{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 10px}
  .mg-addcrew{border:0;border-radius:999px;padding:5px 11px;white-space:nowrap;background:var(--accent);color:var(--accent-ink,#fff);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;transition:transform .12s}.mg-addcrew:active{transform:scale(.94)}
  .mg-nm[data-who],.mg-nm[data-me]{cursor:pointer}
  .mg-nm.me{background:color-mix(in srgb,var(--accent) 22%,transparent);font-weight:700}.mg-nm.me small{font-size:11px;font-weight:700;margin-left:5px;padding:1px 5px;border-radius:6px;background:var(--accent);color:var(--accent-ink,#fff)}
  .mg-nm.me.off{background:transparent;border:1px dashed var(--line);color:var(--muted);font-weight:500}.mg-nm.me.off small{background:var(--line);color:var(--muted)}
  .mg-nm.me.sub{background:transparent;border:1.5px solid var(--accent);font-weight:600;padding:0 9px 0 0;overflow:hidden;align-items:center;color:var(--ink)}
  .mg-nm.me.sub small{margin:0 8px 0 0;padding:3px 7px;align-self:stretch;border-radius:0;background:var(--accent);color:var(--accent-ink,#fff);display:flex;align-items:center;font-size:12px}
  .mg-nm.me.sub{line-height:1.3}
  .mg-nm.me.sub.tbd{border-style:dashed;color:var(--muted);font-weight:600}
  .pk-days{display:flex;flex-direction:column;gap:12px;margin:6px 0 4px}.pk-day b{display:block;font-size:14px;font-weight:700;margin-bottom:6px}.pk-cs{display:flex;flex-wrap:wrap;gap:6px}
  .pk-c{min-height:0;min-width:0;line-height:1.3;border:1.5px solid var(--line);background:transparent;color:var(--ink);font:inherit;font-size:13.5px;font-weight:600;border-radius:999px;padding:5px 12px;cursor:pointer}.pk-c.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)}
  .pk-c.tbd,.pk-c.off{color:var(--muted);border-style:dashed}.pk-c.tbd.on,.pk-c.off.on{background:var(--muted);border-color:var(--muted);border-style:solid;color:var(--card)}
  .pk-subs{display:grid;gap:6px;margin-top:8px}.pk-subs label{display:grid;grid-template-columns:7.2em 1fr;align-items:center;gap:10px;font-size:13.5px}.pk-subs label b{font-weight:600}.pk-subs input{flex:1;min-width:0;min-height:0}
  .mg-nm .mg-sl{font-size:11px;font-weight:700;margin-left:4px;padding:0 5px;border-radius:6px;background:var(--accent);color:var(--accent-ink,#fff);line-height:1.5}
  .cf-row{position:relative;align-items:center!important}
  .cf-tg{margin-left:auto;display:inline-flex;align-items:center;gap:6px;padding:4px 4px 4px 10px;cursor:pointer;pointer-events:auto}
  .cf-tg em{font-style:normal;font-size:12px;font-weight:700;padding:1px 7px;border-radius:6px;background:var(--accent);color:var(--accent-ink,#fff)}
  .cf-tg i{display:inline-block;width:8px;height:8px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg) translateY(-2px);transition:transform .2s}
  .cf-tg.open i{transform:rotate(-135deg) translateY(-2px)}
  .nd-h{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:var(--muted);margin:6px 0 12px}
  .nd-row{display:flex;align-items:center;gap:12px;padding:7px 0;border-bottom:1px solid var(--line)}
  .nd-k{flex:0 0 5.4em;font-weight:700;font-size:14.5px}
  .nd-st{display:inline-flex;align-items:center;border:1.5px solid var(--line);border-radius:999px;overflow:hidden}
  .nd-st button{width:34px;height:30px;border:0;background:transparent;color:var(--ink);font:inherit;font-size:17px;font-weight:700;cursor:pointer;padding:0}
  .nd-st button:active{background:var(--bg)}
  .nd-st b{min-width:38px;text-align:center;font-size:15px;font-variant-numeric:tabular-nums}.nd-st b small{font-size:12px;font-weight:600;margin-left:1px}
  .nd-y{font-size:12.5px;color:var(--muted);white-space:nowrap}
  @media (max-width:360px){.nd-row{gap:7px}.nd-k{flex-basis:4.7em;font-size:13.5px}.nd-st button{width:27px}.nd-st b{min-width:32px}}
  .nd-s{margin-left:auto;font-size:13px;white-space:nowrap;flex:0 0 auto}.nd-s em{font-style:normal;color:var(--muted)}.nd-s .mg-tag{margin:0;cursor:default}
  .nd-pt{margin:8px 0 2px;padding:8px 10px;border-radius:10px;background:color-mix(in srgb,#e0a030 16%,transparent);font-size:12.5px;line-height:1.5}
  .nd-mode{display:flex;border:1.5px solid var(--line);border-radius:999px;overflow:hidden;margin:12px 0 12px}.nd-mode button{flex:1;border:0;background:transparent;font:inherit;font-size:13.5px;font-weight:600;color:var(--muted);padding:7px 0;cursor:pointer}.nd-mode button.on{background:var(--accent);color:var(--accent-ink,#fff)}
  .nd-dk{cursor:pointer;display:flex;flex-direction:column;align-items:flex-start;line-height:1.25;flex-basis:7.6em!important;font-size:13px!important}
  :root{--kc-red:#cf3a32;--kc-blue:#4a86c5;--kc-yellow:#c99412;--kc-olive:#7a9e2e;--kc-tea:#8a6c55;--kc-none:transparent;--kc-ink:#fff}
  @media (prefers-color-scheme: dark){:root:not([data-theme=light]){--kc-red:#e5605a;--kc-olive:#9bbf3c;--kc-tea:#89674a;--kc-ink:#111}}
  :root[data-theme=dark]{--kc-red:#e5605a;--kc-olive:#9bbf3c;--kc-tea:#89674a;--kc-ink:#111}
  .nd-day,.nd-segs{border-left:5px solid var(--kc,transparent);padding-left:13px}
  .nd-sw{display:inline-flex;margin-top:5px;border:1.5px solid var(--line);border-radius:7px;overflow:hidden}.nd-sw button{border:0;background:transparent;color:var(--muted);font:inherit;font-size:11.5px;font-weight:700;padding:2px 7px;cursor:pointer;min-height:0}.nd-sw button.on{background:var(--ink);color:var(--card)}.nd-dk small{font-size:11.5px;font-weight:500;color:var(--muted);display:flex;align-items:center;gap:2px;flex-wrap:wrap}.nd-segt{border:0;background:transparent;color:var(--accent);font:inherit;font-size:11.5px;font-weight:700;padding:0;cursor:pointer}.nd-dk .nd-tg.sm{margin-left:6px}.nd-kt:has(.nd-box){display:flex!important;align-items:center;height:15px;line-height:15px;margin-bottom:2px}.nd-kt .nd-tg.nd-box{display:block;flex:0 0 auto;align-self:center;width:13px;height:13px;margin:0 0 0 5px!important;box-sizing:border-box;-webkit-appearance:none;appearance:none;border:1.5px solid var(--kc,var(--line))!important;border-radius:3.5px!important;background:transparent;padding:0!important;min-height:0;cursor:pointer;position:relative}.nd-kt .nd-tg.nd-box::before{content:"";position:absolute;inset:-12px}.nd-kt .nd-tg.nd-box.on{background:var(--kc,var(--accent))}.nd-kt .nd-tg.nd-box.on::after{content:"";position:absolute;left:2px;top:1.5px;width:6px;height:3px;border-left:1.8px solid var(--kc-ink);border-bottom:1.8px solid var(--kc-ink);transform:rotate(-45deg)}.nd-kt{display:block;font-style:normal;font-size:11px;font-weight:800;letter-spacing:.3px;color:var(--kc);line-height:1.2;margin-bottom:1px}
  .nd-segs{display:flex;align-items:center;gap:6px;padding-bottom:9px;margin-top:-4px;border-bottom:1px solid var(--line)}.nd-segs span{font-size:12px;color:var(--muted)}.nd-segs{flex-wrap:wrap;gap:6px 8px!important}.nd-segd .nd-y{display:none}button.nd-y{border:0;background:transparent;font:inherit;font-size:12.5px;color:var(--muted);padding:6px 2px;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px;white-space:nowrap}button.nd-y.off{color:var(--accent);font-weight:700}.nd-segv{flex-direction:column;align-items:stretch!important;gap:5px!important;border:0!important;padding:0!important;margin:0!important;flex-wrap:nowrap!important}.nd-segv .nd-sgn{width:86px;font-size:12px;border-color:var(--kc,var(--accent))}.nd-segv .nd-sgn em{background:var(--kc,var(--accent));color:var(--kc-ink)}.nd-segv .nd-sgn.zero{border-color:var(--line)}.nd-segv .nd-sgn.zero em{background:transparent;color:var(--muted)}.nd-segv .nd-sgn button{width:20px;padding:3px 0}.nd-segv .nd-sgn b{flex:1}.nd-segv .nd-sgn em{width:1.6em;padding:3px 0;text-align:center;flex:0 0 auto}.nd-dt{white-space:nowrap}.nd-dk:has(.nd-dt){flex:0 0 auto!important;min-width:7.6em}.nd-sgn{display:inline-flex;align-items:center;border:1.5px solid var(--accent);border-radius:9px;overflow:hidden;font-size:13px}.nd-sgn em{font-style:normal;font-weight:800;background:var(--accent);color:var(--accent-ink,#fff);padding:3px 7px}.nd-sgn button{border:0;background:transparent;color:var(--ink);font:inherit;font-weight:700;width:26px;padding:3px 0;cursor:pointer;min-height:0}.nd-sgn b{min-width:16px;text-align:center}.nd-sgn.zero{border-color:var(--line);opacity:.6}.nd-sgn.zero em{background:transparent;color:var(--muted)}.nd-sg{border:1.5px solid var(--line);background:transparent;color:var(--muted);font:inherit;font-size:12.5px;font-weight:700;border-radius:8px;padding:2px 10px;cursor:pointer}.nd-sg.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)}
  .nd-row.nd-day:has(+ .nd-segs){border-bottom:0}
  .mg-tag.nd-chk{display:inline-flex;align-items:center;gap:8px;border:0!important;background:transparent!important;color:var(--ink)!important;padding:4px 2px!important;font-weight:600}.mg-tag.nd-chk i{width:20px;height:20px;border-radius:6px;border:2px solid var(--line);display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}.mg-tag.nd-chk.on i{background:var(--accent);border-color:var(--accent)}.mg-tag.nd-chk.on i::after{content:"";width:10px;height:5px;border-left:2.5px solid var(--accent-ink,#fff);border-bottom:2.5px solid var(--accent-ink,#fff);transform:translateY(-1px) rotate(-45deg)}
  .kv.ie[data-ie="load"] .pen{display:none}.kv.ie[data-ie="load"] .nd-chk{font-size:inherit!important;font-weight:inherit!important;padding-left:0!important;padding-right:0!important;border:0!important;background:transparent!important}.ie-quick{float:right;border:0;background:transparent;color:var(--accent);font:inherit;font-size:12px;font-weight:700;padding:0;cursor:pointer;min-height:0}
  .nd-auto .mg-tagrow{margin-top:10px;align-items:center}.nd-auto .mg-tagrow>span{padding-top:0}.nd-auto .mg-tagrow>div{align-items:center}
  .nd-ov{color:var(--warn,#c0612b)!important;font-weight:700}
  .nd-tg{font:inherit;font-size:12px;font-weight:600;border:1px solid var(--line);background:transparent;color:var(--muted);border-radius:999px;padding:2px 9px;margin-left:8px;cursor:pointer}.nd-tg.sm{padding:1px 7px;font-size:11px}
  .nd-row.off .nd-offt{flex:1;color:var(--muted);font-size:13px;text-align:left;padding-left:2px}.nd-row.off .nd-tg{color:var(--accent);border-color:var(--accent)}
  .nd-ptx{display:block;font-size:11.5px;color:#b07818;margin-top:2px}
  .mg-cfm{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.38);display:flex;align-items:center;justify-content:center;padding:24px;opacity:0;transition:opacity .18s}
  .mg-cfm.show{opacity:1}
  .mg-cfc{background:var(--card);color:var(--ink);border-radius:18px;width:100%;max-width:310px;padding:20px 18px 14px;box-shadow:0 12px 40px rgba(0,0,0,.25);transform:scale(.94);transition:transform .2s cubic-bezier(.2,.9,.3,1);font-family:"Noto Sans TC",-apple-system,sans-serif}
  .mg-cfm.show .mg-cfc{transform:none}
  .mg-cfc b{display:block;font-size:16px;line-height:1.4}
  .mg-cfc p{margin:6px 0 14px;font-size:13.5px;line-height:1.55;color:var(--muted)}
  .mg-cfb{display:flex;gap:8px}
  .mg-cfb button{flex:1;border:0;border-radius:12px;padding:11px 0;font:inherit;font-size:15px;font-weight:700;background:var(--bg);color:var(--ink);cursor:pointer}
  .mg-cfb button.pri{background:var(--accent);color:var(--accent-ink,#fff)}
  .cf-slot{display:flex;gap:4px;margin:-2px 0 8px 34px;flex-wrap:wrap}
  .cf-slot button{border:1.2px solid var(--line);background:transparent;color:var(--muted);border-radius:999px;padding:3px 10px;font:inherit;font-size:12.5px;cursor:pointer}
  .cf-slot button.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff);font-weight:700}
  .mg-nm.memo::after{content:"";width:6px;height:6px;border-radius:50%;background:var(--accent);margin:0 2px 0 5px;flex:none}
  .mg-hbtns{display:flex;gap:6px;align-items:center;flex:0 0 auto;margin-left:auto}.mg-hrow>span:first-child{white-space:nowrap}
  .mg-edtbl{border:1.5px solid var(--line);border-radius:999px;padding:4px 10px;white-space:nowrap;background:transparent;color:var(--ink);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}
  .pk-memo{margin-top:18px}.pk-memo .clabel,.cf-memo-l{display:flex;align-items:center;gap:6px;margin:0 0 8px!important}
  .pk-memo .tdh-q,.cf-memo-l .tdh-q{width:20px;height:20px;min-width:20px;font-size:12px;margin:0}
  .mg-memo{display:block;width:100%;box-sizing:border-box;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;font:inherit;font-size:16px;line-height:1.5;background:var(--card,transparent);color:var(--ink);resize:vertical;min-height:58px}
  .mg-memos{padding:4px 14px}.mg-mm{display:flex;gap:12px;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);background:none;color:var(--ink);font:inherit;padding:11px 0;cursor:pointer}.mg-mm:last-child{border-bottom:0}
  .mg-mm b{flex:none;min-width:4.5em}.mg-mm span{color:var(--muted);font-size:14px;line-height:1.5}
  .et-rows{display:flex;flex-direction:column;gap:8px}.et-row{display:flex;align-items:center;gap:8px;border:1.5px solid var(--line);border-radius:12px;padding:6px 6px 6px 10px}
  .et-row input{flex:1 1 62%;min-width:0;border:0;background:transparent;color:var(--ink);font:inherit;font-weight:700;font-size:16px;padding:6px 0;outline:none}
  .et-row small{flex:0 1 26%;min-width:0;color:var(--muted);font-size:13px;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .et-h{flex:none;display:flex;flex-direction:column;justify-content:center;gap:3px;width:26px;height:34px;margin-left:-4px;cursor:grab;touch-action:none;align-items:center}
  .et-h i{display:block;width:14px;height:2px;border-radius:2px;background:var(--muted)}
  .et-row{transition:transform .18s ease;background:var(--card)}
  .et-row.drag{transition:none;position:relative;z-index:2;box-shadow:0 10px 24px -8px rgba(0,0,0,.35);border-color:var(--accent)}
  .et-rm{flex:none;border:0;background:none;color:var(--muted);font:inherit;font-size:15px;padding:6px 8px;border-radius:8px;cursor:pointer}.et-rm.arm{color:#fff;background:#c0392b;font-size:13px;font-weight:700}
  .et-tools{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
  .mg-pk .mg-dlg-h{display:flex;align-items:center;justify-content:space-between}
  .mg-x{width:32px;height:32px;border-radius:50%;border:1px solid var(--line);background:var(--card);color:var(--ink);font-size:14px;cursor:pointer}
  .mg-pkf{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}.mg-pkf button{flex:1;border-radius:12px;padding:12px;font:inherit;font-weight:700;cursor:pointer;border:1.5px solid var(--line);background:transparent;color:inherit}
  .mg-pkf .pri{background:var(--accent);color:var(--accent-ink,#fff);border-color:transparent}.mg-pkf .danger{flex:1 0 100%;color:#c0392b;border-color:color-mix(in srgb,#c0392b 40%,transparent)}
  .mg-pk .linkbtn{background:transparent;border:0;color:var(--muted);text-decoration:underline;font:inherit;cursor:pointer;padding:6px 0}
  .mg-board{display:flex;align-items:flex-start;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;margin:4px -16px 0;padding:4px 16px 14px;scroll-padding:0 16px}
  .mg-col{flex:0 0 min(78vw,300px);scroll-snap-align:start;background:color-mix(in srgb,var(--line) 35%,transparent);border-radius:16px;padding:10px}
  .mg-colh{font-weight:800;font-size:15px;padding:4px 4px 10px;display:flex;align-items:center;gap:8px}.mg-colh i{font-style:normal;font-weight:600;font-size:12px;color:var(--muted)}
  .mg-mc{display:block;width:100%;text-align:left;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:11px 12px;margin-bottom:8px;font:inherit;color:inherit;cursor:pointer;transition:transform .15s}
  .mg-mc:active{transform:scale(.98)}
  .mg-mc b{font-size:15px}.mg-mc small{display:block;font-size:12.5px;color:var(--muted);margin-top:4px}.mg-mc small.v::before{content:"📍 "}.mg-mc .pl{font-size:12px}
  .mg-mc .dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--muted);margin-right:7px;vertical-align:1px}.mg-mc .dot.ok{background:#4caf7d}.mg-mc .dot.w{background:#e0a03a}
  .mg-mc .tgs{display:flex;flex-wrap:wrap;margin-top:2px}
  .mg-hint{text-align:center;font-size:12px;color:var(--muted);margin-top:-4px}
  #mgList.mg-vin{animation:mgFade .28s cubic-bezier(.2,.8,.2,1) both}
  @keyframes mgFwd{from{opacity:0;transform:translateX(28px)}to{opacity:1;transform:none}}
  @keyframes mgBack{from{opacity:0;transform:translateX(-28px)}to{opacity:1;transform:none}}
  @keyframes mgFade{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
  @keyframes mgItem{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
  #mgBody.a-fwd{animation:mgFwd .32s cubic-bezier(.2,.8,.2,1) both}
  #mgBody.a-back{animation:mgBack .32s cubic-bezier(.2,.8,.2,1) both}
  #mgBody.a-fade{animation:mgFade .3s cubic-bezier(.2,.8,.2,1) both}
  #mgBody.a-list .mg-it,#mgBody.a-list .mg-card,#mgBody.a-list .mg-h,#mgBody.a-list details{animation:mgItem .38s cubic-bezier(.2,.8,.2,1) both}
  #mgBody.a-list .mg-it:nth-of-type(2){animation-delay:.03s}#mgBody.a-list .mg-it:nth-of-type(3){animation-delay:.06s}#mgBody.a-list .mg-it:nth-of-type(4){animation-delay:.09s}#mgBody.a-list .mg-it:nth-of-type(5){animation-delay:.12s}#mgBody.a-list .mg-it:nth-of-type(n+6){animation-delay:.15s}
  .mg-shots{display:flex;flex-direction:column;gap:8px}.mg-shot{display:flex;flex-direction:column;gap:3px;text-align:left;border:1px solid var(--line);border-radius:14px;padding:13px 16px;background:var(--card);color:var(--ink);font:inherit;cursor:pointer}
  .mg-shot b{font-size:16px}.mg-shot span{font-size:13px;color:var(--muted)}.mg-shot:active{transform:scale(.98)}
  .mg-more{border-top:1px solid var(--line,#e6e1d8)}.mg-more>summary{list-style:none;cursor:pointer;padding:12px 2px;font-size:14px;color:var(--muted,#7a746a);display:flex;align-items:center;gap:8px}
  .mg-more>summary::-webkit-details-marker{display:none}.mg-in details.mg-more>summary::before{content:"";width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(-45deg);transition:transform .2s;margin:0 4px 0 2px}
  .mg-in details.mg-more[open]>summary::before{transform:rotate(45deg)}.mg-more>summary small{margin-left:auto;font-size:12px;opacity:.7}
  .mg-add{transition:transform .15s,box-shadow .2s}.mg-add:active{transform:scale(.9)}
  .mg-top button:active,.tdh-back:active{transform:scale(.92)}
  .mg-tabs button{transition:background .22s,color .22s,border-color .22s}
  .mg-card{transition:border-color .2s}
  .mg-modal{position:fixed;inset:0;z-index:9100;background:rgba(0,0,0,0);display:flex;align-items:center;justify-content:center;padding:calc(14px + env(safe-area-inset-top)) 14px calc(14px + env(safe-area-inset-bottom));transition:background .28s,backdrop-filter .28s}
  .mg-modal.in{background:rgba(0,0,0,.42);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
  .mg-dlg{background:var(--bg);border-radius:22px;width:100%;max-width:540px;max-height:100%;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.3);transform:translateY(28px) scale(.96);opacity:0;transition:transform .36s cubic-bezier(.2,.9,.25,1.05),opacity .22s ease}
  .mg-modal.in .mg-dlg{transform:none;opacity:1}.mg-modal.mg-pk{align-items:flex-end;padding:0}.mg-pk .mg-dlg{max-width:560px;max-height:86vh;border-radius:20px 20px 0 0;background:var(--card);transform:translateY(100%);opacity:1;transition:transform .3s cubic-bezier(.2,.9,.25,1);padding:16px 0 env(safe-area-inset-bottom)}.mg-modal.mg-pk.in .mg-dlg{transform:none}.mg-pk .mg-dlg-h{font-size:18px;padding:0 16px 10px}.mg-ct .mg-nm.gap{cursor:pointer}.mg-ct tr.ct-wk td,.mg-ct.ro.wide tr.ct-wk td{border-top:3px solid color-mix(in srgb,var(--ink) 40%,transparent)}.nd-day.nd-wk{margin-top:12px}.cal{user-select:none}.cal-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}.cal-h b{font-size:15px}.cal-nv{border:0;background:transparent;color:var(--accent);font:inherit;font-size:24px;line-height:1;padding:2px 12px;cursor:pointer;min-height:0}.cal-w,.cal-g{display:grid;grid-template-columns:repeat(7,1fr);text-align:center}.cal-w span{font-size:11px;color:var(--muted);padding:2px 0}.cal-d{border:0;background:transparent;color:var(--ink);font:inherit;font-size:14px;height:38px;margin:1px 0;padding:0;cursor:pointer;min-height:0;border-radius:0}.cal-d.td{font-weight:800;text-decoration:underline}.cal-d.in{background:color-mix(in srgb,var(--accent) 18%,transparent)}.cal-d.s{border-radius:19px 0 0 19px}.cal-d.e{border-radius:0 19px 19px 0}.cal-d.s.e{border-radius:19px}.cal-d.s,.cal-d.e{background:var(--accent);color:var(--accent-ink,#fff);font-weight:800}.cal-d.off{background:transparent;color:var(--muted);text-decoration:line-through}.cal-sum{font-size:13px;margin:8px 2px 4px;line-height:1.5}.cal-sum small{color:var(--muted)}.cal-cus{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:700;margin-top:6px;cursor:pointer}.cal-offn{display:block;font-size:12px;color:var(--muted);font-weight:500}.pk-new{display:block;width:100%;text-align:left;margin:8px 0 4px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--accent);font:inherit;font-size:15px;font-weight:700;padding:11px 12px;cursor:pointer}.cf-rw{display:flex;align-items:center;gap:8px}.cf-rw .cf-row{flex:1}.cf-sg{display:flex;gap:4px;flex:0 0 auto}.cf-sg button{border:1.5px solid var(--line);background:var(--card);color:var(--muted);border-radius:8px;padding:5px 9px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}.cf-sg button.on{border-color:var(--accent);background:var(--accent);color:var(--accent-ink,#fff)}.mg-pk .ak-grab{width:38px;height:5px;border-radius:3px;background:var(--line);margin:-6px auto 8px;flex:0 0 auto}
  .mg-dlg-h{font-size:19px;font-weight:700;padding:18px 18px 10px}
  .mg-dlg-b{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:0 16px 8px}
  .mg-dlg-f{display:flex;justify-content:flex-end;gap:10px;padding:12px 16px 16px;border-top:1px solid var(--line)}
  .mg-dlg-f button{border-radius:14px;padding:12px 22px;font:inherit;font-size:15px;font-weight:700;cursor:pointer}
  .mg-dlg-f .ghost{background:var(--card);border:1px solid var(--line);color:var(--ink);font-weight:500}
  .mg-dlg-f .pri{background:var(--accent);border:0;color:var(--accent-ink)}
  .mg-cardfoot{display:flex;justify-content:flex-end;margin-top:12px}
  .mg-clr2{border:0;background:none;color:var(--muted);font:inherit;font-size:13px;text-decoration:underline;text-underline-offset:3px;padding:2px 0;cursor:pointer}
  .mg-clr2.armed{color:var(--tdh-dan);font-weight:700}
  .mg-names{display:flex;flex-wrap:wrap;gap:5px;padding:6px 6px;align-items:center;min-height:38px}
  .mg-nm{display:inline-flex;align-items:center;gap:2px;background:var(--sel);color:var(--ink);border:1px solid transparent;border-radius:8px;padding:3px 4px 3px 8px;font-size:14px;line-height:1.3}
  .mg-nm.unk{background:transparent;border:1px dashed var(--tdh-no)}
  .mg-nm button{border:0;background:none;color:var(--muted);font-size:15px;line-height:1;padding:0 3px;cursor:pointer}
  .mg-nadd{border:1px dashed var(--line);background:transparent;color:var(--accent);border-radius:8px;width:30px;height:28px;font-size:16px;font-weight:700;cursor:pointer}
  .mg-pick{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}.mg-pick .mg-tag{font-size:14px;padding:6px 12px}.mg-pick .mg-tag.unk{border-style:dashed}
  .mg .mg-add{left:auto;right:max(18px,calc(50% - 262px));transform:none;width:58px;height:58px;max-width:none;padding:0;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.22)}
  .mg-row .mg-edit{flex:0 0 auto}.mg-row h1{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mg-row .tdh-back{margin-left:-8px}
  .mg-kvs a{color:var(--accent)}.mg-row h1.item{font-size:19px}
  .mg-bhead{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}
  .mg-edit{border:0;background:var(--accent);color:var(--accent-ink);border-radius:999px;padding:8px 18px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
  .mg-btitle{font-size:20px;font-weight:700;margin:6px 2px 4px;line-height:1.4}
  .mg-kvs{padding:4px 14px}
  .mg-kvs .kv{display:flex;gap:12px;padding:10px 0;border-bottom:1px solid var(--line);font-size:15px;align-items:baseline}.mg-kvs .kv:last-child{border-bottom:0}.mg-kvs .kv:not(:has(~ .kv)){border-bottom:0}
  .mg-kvs .kv>span{flex:0 0 92px;color:var(--muted);font-size:13px;white-space:nowrap}.mg-kvs .kv>span .tdh-q{margin-left:4px;vertical-align:2px}.mg-kvs .kv>b{flex:1;font-weight:500;line-height:1.6}.mg-kvs .kv i{color:var(--muted);font-style:normal}
  .mg-kvs .mg-tag{cursor:default;font-size:12px;padding:2px 8px;margin:2px 4px 2px 0}
  .mg-ct.ro td{padding:0}.mg-ct.ro td:first-child{padding:9px 10px;font-weight:700;font-size:14px}
  .mg-ctw{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:12px;background:var(--card);overscroll-behavior-x:contain}
  .mg-ct.ro.wide{table-layout:auto;width:100%;border:0}
  .mg-ct.ro.wide td{border:0;border-bottom:1px solid var(--line);vertical-align:middle;white-space:nowrap}
  .mg-ct.ro.wide tr:last-child td{border-bottom:0}
  .mg-nm.gap{background:transparent;border:1.5px dashed color-mix(in srgb,#d64545 55%,var(--line));color:#d64545;font-weight:700;padding:3px 9px;cursor:default}
  .mg-cnt{display:block;font-size:11.5px;font-weight:600;color:var(--muted);margin-top:1px;font-variant-numeric:tabular-nums}.mg-cnt.w{color:#d64545}
  .mg-ct.ro.wide td.d{position:sticky;left:0;z-index:1;width:1%;background:var(--card);border-right:1px solid var(--line);padding:9px 10px;box-shadow:4px 0 8px -6px rgba(0,0,0,.25)}
  .mg-ct.ro.wide td.c{width:1%;padding:6px 0 6px 6px}.mg-ct.ro.wide td.c:empty{padding:0}
  .mg-ct.ro.wide td.fill{width:auto;padding:0 3px 0 0}
  .mg-ct.ro.wide td.rowl{width:auto;padding:6px 6px}.mg-rowl{display:flex;flex-wrap:nowrap;gap:6px;align-items:center}
  .mg-none{color:var(--muted);padding:2px 4px}
  .mg-act .ghost2{background:var(--card);border:1px solid var(--line);color:var(--ink);font-weight:500}
  .mg-act .red{background:#b3261e;color:#fff}
  .mg-note{font-size:12px;color:var(--muted);margin-top:6px;line-height:1.6}
  .mg-chip{border:1px solid var(--line);border-radius:999px;padding:6px 12px;margin:8px 6px 0 0;font:inherit;font-size:13px;background:transparent;color:var(--ink);cursor:pointer}
  .mg-tbl .r{display:flex;gap:6px;margin-top:6px}.mg-tbl .r input:first-child{flex:0 0 36%}.mg-tbl .r button{flex:0 0 36px;border:1px solid var(--line);background:transparent;color:var(--muted);border-radius:10px;font-size:14px;cursor:pointer}
  .mg-act{display:flex;gap:8px;margin-top:12px}.mg-act button{flex:1;border:0;border-radius:12px;padding:12px;font:inherit;font-size:15px;font-weight:700;cursor:pointer}
  .mg-act .pri{background:var(--accent);color:var(--accent-ink)}.mg-act .dan{background:transparent;border:1px solid var(--line);color:var(--tdh-dan);font-weight:500}
  .mg-err{color:var(--tdh-dan);font-size:13px;margin-top:8px}
  .mg-rt{display:inline-block;vertical-align:2px;font-size:11px;font-weight:700;line-height:1;padding:4px 6px;border-radius:6px;margin-right:7px;background:transparent;color:var(--accent);box-shadow:inset 0 0 0 1.5px var(--accent)}
  .mg-rt.c{color:#e6338a;box-shadow:inset 0 0 0 1.5px #e6338a}   /* 2026-12-03：Crew 的案子用亮粉紅，跟自己帶的（主色綠）分開 */
  @media (prefers-color-scheme: dark){:root:not([data-theme=light]) .mg-rt.c{color:#ff5fae;box-shadow:inset 0 0 0 1.5px #ff5fae}}
  :root[data-theme=dark] .mg-rt.c{color:#ff5fae;box-shadow:inset 0 0 0 1.5px #ff5fae}
  .mg-sub{display:flex;gap:6px;overflow-x:auto;margin:0 0 6px;padding-bottom:2px;-webkit-overflow-scrolling:touch}
  .mg-sub button{flex:0 0 auto;border:1px solid var(--line);background:transparent;color:var(--muted);border-radius:999px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}
  .mg-sub button.on{background:var(--sel);border-color:var(--accent);color:var(--accent);font-weight:700}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  let ov, tab = "cases", data = {}, fields = {}, dirty = false, q = "";
  const store = () => T.store();
  const $ = (id) => ov.querySelector("#" + id);

  async function loadKind(k, force) {
    if (!data[k] || force) data[k] = await store().list(k, force);
    if (!fields[k]) fields[k] = store().fields ? await store().fields(k) : T.SCHEMA[k].fields.map(f => f[0]);
    return data[k];
  }
  const has = (k, name) => (fields[k] || []).includes(name);
  document.addEventListener("tdh:crew-renamed", () => {
    if (data.cases) loadKind("cases", true).catch(() => { data.cases = null; });
    if (data.crew) loadKind("crew", true).catch(() => { data.crew = null; });
    if (window.__punch && window.__punch.refresh) window.__punch.refresh();
  });
  const nameOf = (k, id) => { const r = (data[k] || []).find(x => x.id === id); return r ? r[T.SCHEMA[k].fields[0][0]] : ""; };

  // 嵌在下方分頁裡：section = "cases"（案子）或 "lists"（Crew、場館、劇團）
  let section = "cases";
  function open(o = {}) {
    if (typeof o === "string") o = { section: o === "cases" ? "cases" : "lists" };
    section = o.section === "lists" ? "lists" : "cases";
    let tabs = section === "cases" ? ["cases"] : ["crew", "venue", "troupe"];
    if (o.only) { tabs = [o.only]; section = o.only === "cases" ? "cases" : "lists"; }
    if (o.tab && tabs.includes(o.tab)) tab = o.tab;
    if (!tabs.includes(tab)) tab = tabs[0];
    q = ""; sub = "";
    if (ov) ov.remove();
    const D = T.ui && T.ui() !== "C";   // D 框架：左上角是選單，不放齒輪
    const title = o.only ? (o.only === "cases" ? "我的案子" : K[o.only]) : section === "cases" ? "我的案子" : "名單";
    ov = document.createElement("div"); ov.className = "mg embed" + (D ? " d" : "");
    ov.innerHTML = `<div class="mg-top"><div><div class="mg-row">${D ? `<span id="mgMenu"></span>` : ""}<button class="tdh-back" id="mgHBack" aria-label="返回" hidden><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><h1 id="mgTitle">${title}</h1><button class="mg-edit" id="mgHAct" hidden>編輯</button>${`<button class="mg-gear" id="mgGear" aria-label="設定"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 8.9 4.6 1.7 1.7 0 0 0 9.97 3.04V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9c.26.6.85 1 1.51 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15z"/></svg></button>`}</div>
      ${tabs.length > 1 ? `<div class="mg-tabs">${tabs.map(k => `<button data-k="${k}">${K[k]}</button>`).join("")}</div>` : ""}</div>
      </div></div><div class="mg-body" id="mgScroll"><div class="mg-in" id="mgBody"></div></div>`;
    document.body.appendChild(ov);
    document.documentElement.style.overflow = "hidden"; document.documentElement.classList.add("tdh-lock"); window.scrollTo(0, 0);
    if ($("mgMenu") && T.menuButton) { const mb = T.menuButton(); mb.id = "mgMenuBtn"; $("mgMenu").replaceWith(mb); }
    listTitle = title;
    if ($("mgGear")) $("mgGear").onclick = () => T.openSettings && T.openSettings();
    ov.querySelectorAll(".mg-tabs button").forEach(b => b.onclick = () => { tab = b.dataset.k; q = ""; sub = ""; list(); });
    scrollCT = o.scrollTo === "ct"; backTo = o.from || null;
    if (o.caseId) { tab = "cases"; loadKind("cases").then(() => Promise.all([loadKind("venue"), loadKind("troupe"), loadKind("crew")])).then(() => edit("cases", o.caseId)).catch(() => list()); }
    else { list().then(() => { if (o.add) edit(tab, null); }); }
  }
  let flushOpen = null, lastSave = Promise.resolve();   // 2026-12-18：離開前把開著的編輯框存完
  // 離開案子／名單頁。資料有改過就重新載入，回傳 true
  function close(nextTab) {
    if (!ov) return false;
    if (flushOpen) { flushOpen(); flushOpen = null; }
    ov.remove(); ov = null; document.documentElement.style.overflow = ""; document.documentElement.classList.remove("tdh-lock");
    if (dirty) { dirty = false; try { if (nextTab) localStorage.setItem("tdh.tab", nextTab); } catch (e) {} Promise.race([Promise.resolve(lastSave).catch(() => {}), new Promise(r => setTimeout(r, 6000))]).then(() => location.reload()); return true; }
    return false;
  }
  function busy(msg) { if (document.documentElement.classList.contains("tdh-ptr-on")) return; $("mgBody").innerHTML = `<div class="mg-empty">${esc(msg)}</div>`; const a = ov.querySelector(".mg-add"); if (a) a.remove(); }
  function fail(e) { $("mgBody").innerHTML = `<div class="mg-empty">讀取失敗：${esc((e && e.message) || e)}<br><button class="mg-chip" id="mgRetry">再試一次</button></div>`; $("mgRetry").onclick = () => list(true); }

  // ---------- 列表 ----------
  let lastMode = "list", calOn = false;   // 行事曆先只開放給冠佑
  function reveal(mode) {
    const b = $("mgBody"); if (!b) return;
    const dir = lastMode === "list" && mode === "item" ? "a-fwd" : lastMode === "item" && mode === "list" ? "a-back" : mode === "list" ? "a-list" : "a-fade";
    lastMode = mode;
    b.classList.remove("a-fwd", "a-back", "a-fade", "a-list"); void b.offsetWidth; b.classList.add(dir);
    if (mode === "list" && dir !== "a-list") setTimeout(() => b.classList.add("a-list"), 0);
    clearTimeout(reveal.t); reveal.t = setTimeout(() => b.classList.remove("a-fwd", "a-back", "a-fade", "a-list"), 700);
  }
  let sub = "";   // Crew：居住地區、場館：地區 的篩選頁籤
  // 標題列：列表時是「選單＋頁面名稱」，看板／編輯時是「← 項目名稱」
  let listTitle = "";
  function head(itemTitle, onBack, act) {
    const mb = $("mgMenuBtn"), bk = $("mgHBack"), tabs = ov.querySelector(".mg-tabs"), ab = $("mgHAct");
    if (itemTitle) { if (mb) mb.hidden = true; bk.hidden = false; bk.onclick = onBack; $("mgTitle").textContent = itemTitle; $("mgTitle").classList.add("item"); if (tabs) tabs.hidden = true; }
    else { if (mb) mb.hidden = false; bk.hidden = true; $("mgTitle").textContent = listTitle; $("mgTitle").classList.remove("item"); if (tabs) tabs.hidden = false; }
    ab.hidden = !act; if (act) { ab.textContent = act.label; ab.onclick = act.fn; }
    // 教學：案子列表、案子看板
    setTimeout(() => document.dispatchEvent(new CustomEvent("tdh:mg", { detail: tab === "cases" ? (itemTitle ? "board" : "cases") : "" })), 0);
  }
  async function list(force) {
    reBoard = null; head(null);
    ov.querySelectorAll(".mg-tabs button").forEach(b => b.classList.toggle("on", b.dataset.k === tab));
    const old = ov.querySelector(".mg-add"); if (old) old.remove();
    busy("換景中，請稍候…");
    try {
      await loadKind(tab, force);
      if (tab === "cases") await Promise.all([loadKind("venue"), loadKind("troupe"), loadKind("crew")]);
      if (tab === "cases") setTimeout(healNeed, 1500);
      if (tab === "cases") calOn = !!(T.caseCal && T.isOwner && await T.isOwner());
      if (tab === "crew" || tab === "troupe") await loadKind("cases");
    } catch (e) { return fail(e); }
    const k = tab;
    // 搜尋框只建立一次，打字（含注音組字）時只更新下面的結果，不會跳掉
    $("mgBody").innerHTML = `<div class="mg-sbox"><input class="mg-search" id="mgQ" placeholder="搜尋${K[k]}" value="${esc(q)}" autocomplete="off"><button type="button" class="mg-clr" id="mgClr" aria-label="清除" style="${q ? "" : "display:none"}">✕</button></div><div id="mgSubTabs"></div><div id="mgList"></div>`; reveal("list");
    const qi = $("mgQ"); let composing = false;
    const clr = $("mgClr"), syncClr = () => { clr.style.display = qi.value ? "" : "none"; };
    qi.addEventListener("input", syncClr);
    clr.onclick = () => { qi.value = ""; q = ""; syncClr(); results(); qi.focus(); };
    qi.addEventListener("compositionstart", () => { composing = true; });
    qi.addEventListener("compositionend", () => { composing = false; q = qi.value.trim(); results(); });
    qi.addEventListener("input", () => { if (composing) return; q = qi.value.trim(); results(); });
    results();
    const add = document.createElement("button"); add.className = "mg-add"; add.setAttribute("aria-label", `新增${K[k]}`); add.innerHTML = `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`; add.onclick = () => edit(k, null); ov.appendChild(add);
  }
  function results() {
    const k = tab, title = T.SCHEMA[k].fields[0][0], box = $("mgList"); if (!box) return;
    let rows = data[k].filter(r => !q || JSON.stringify(r).includes(q));
    let h = "";
    if (k === "crew" || k === "venue") {   // 地區頁籤
      const key = k === "crew" ? "居住地區" : "地區";
      const areas = [...new Set(data[k].map(r => r[key]).filter(Boolean))];
      const order = (T.SCHEMA[k].fields.find(f => f[0] === key) || [])[2] || [];
      areas.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
      if (sub && !areas.includes(sub) && sub !== "__none") sub = "";
      const none = data[k].some(r => !r[key]);
      $("mgSubTabs").innerHTML = areas.length ? `<div class="mg-sub">${[["", "全部"]].concat(areas.map(a => [a, a])).concat(none ? [["__none", "未分類"]] : []).map(([v, t]) => `<button data-v="${esc(v)}" class="${sub === v ? "on" : ""}">${esc(t)}</button>`).join("")}</div>` : "";
      $("mgSubTabs").querySelectorAll("button").forEach(b => b.onclick = () => { sub = b.dataset.v; results(); });
      if (sub) rows = rows.filter(r => sub === "__none" ? !r[key] : r[key] === sub);
    } else if (k === "cases") {   // 案子的顯示方式：清單／月份／還缺人／已完成
      let cv = "list"; try { cv = localStorage.getItem("tdh.caseView") || "list"; } catch (e) {}
      if (cv === "cal" && !calOn) cv = "list";
      { const sb = $("mgQ") && $("mgQ").closest(".mg-sbox"); if (sb) sb.hidden = cv === "cal"; }
      $("mgSubTabs").innerHTML = `<div class="mg-sub mg-views">${(() => { const LT = window.ROLE && !/^crew$/i.test(window.ROLE()) ? window.ROLE() : "TD"; return [["list", "全部"], ["lead", "當" + LT], ["crew", "當Crew"], ...(calOn ? [["cal", "行事曆"]] : []), ["month", "月份"], ["need", "還缺人"], ["done", "已結束"]]; })().filter(([v]) => !(T.solo && T.solo() && ["need", "lead", "crew"].includes(v))).map(([v, t]) => `<button data-v="${v}" class="${cv === v ? "on" : ""}">${t}</button>`).join("")}</div>`;
      $("mgSubTabs").querySelectorAll("button").forEach(b => b.onclick = () => { try { localStorage.setItem("tdh.caseView", b.dataset.v); } catch (e) {} results(); const bd = $("mgList"); if (bd) { bd.classList.remove("mg-vin"); void bd.offsetWidth; bd.classList.add("mg-vin"); } });
    } else $("mgSubTabs").innerHTML = "";
    if (k === "cases") {
      let cv = "list"; try { cv = localStorage.getItem("tdh.caseView") || "list"; } catch (e) {}
      if (cv === "cal" && calOn) { T.caseCal.render(box, data.cases, { open: (id) => edit("cases", id), venue: (r) => (r["進場地點"] || []).map(x => nameOf("venue", x)).filter(Boolean).join("、") }); return; }
      const cv0 = cv;   // 只有「全部」跟「已結束」會列出已經結束的案子
      // 當 TD／當 Crew：只列那一種案子，排法跟「全部」一樣
      if ((cv === "lead" || cv === "crew") && !(T.solo && T.solo())) { const wantCrew = cv === "crew"; rows = rows.filter(r => (r["職位"] === "Crew") === wantCrew); cv = "list"; }
      const t = today();
      const st = (r) => r["進場日期"] ? (r["進場日期"].end || r["進場日期"].start) : "";
      const live = rows.filter(r => !st(r) || st(r) >= t).sort((a, b) => String((a["進場日期"] || {}).start || "9").localeCompare(String((b["進場日期"] || {}).start || "9")));
      const past = rows.filter(r => st(r) && st(r) < t).sort((a, b) => st(b).localeCompare(st(a)));
      const years = [...new Set(past.map(r => st(r).slice(0, 4)))];
      // 每個案子前面標我在這檔的職位（TD／Crew）；職稱本來就是 Crew 的人不用標
      const LT0 = window.ROLE && !/^crew$/i.test(window.ROLE()) ? window.ROLE() : "TD";
      const NCOLT = (x) => (T.NEED_KINDS.find(n => String(x).startsWith(n[0])) || [0, 0, "gray"])[2];   // 缺人標籤顏色跟「人力需求」一樣
      const roleTag = (r) => T.solo && T.solo() ? "" : r["職位"] === "Crew" ? `<span class="mg-rt c">${esc(titleOf(r))}</span>` : `<span class="mg-rt">${esc(titleOf(r))}</span>`;
      // 2026-12-03：卡片往左滑，右邊出現紅色垃圾桶（跟問人紀錄一樣）
      const TRASH = `<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5.5M14 11v5.5"/></svg>`;
      const item = (r, noSw) => {
        const d = r["進場日期"], v = (r["進場地點"] || []).map(id => nameOf("venue", id)).filter(Boolean).join("、");
        const need = (r["Crew 狀態"] || []).filter(x => /缺/.test(x) || x === "尚未開始");   // 2026-12-03：尚未開始也顯示，卡片高度一致
        const tags = r["職位"] === "Crew" ? "" : (r["Crew 狀態"] || []).includes("全部完成") ? `<span class="tg nd c-done">全部找齊</span>` : need.map(x => `<span class="tg nd c-${NCOLT(x)}">${esc(x)}</span>`).join("");
        const card = `<button class="mg-it" data-id="${r.id}"><b>${roleTag(r)}${esc(r["案名"] || "（未命名）")}</b><small>${d ? md(d.start) + (d.end && d.end !== d.start ? " – " + md(d.end) : "") : "還沒填日期"}${v ? "・" + esc(v) : ""}</small>${tags}</button>`;
        return noSw ? card : `<div class="mg-sw" data-id="${r.id}"><button type="button" class="mg-swdel" aria-label="刪除案子"><i class="sw-ic">${TRASH}</i></button>${card}</div>`;
      };
      const recent = rows.filter(r => !st(r) || st(r) >= t).sort((a, b) => String((a["進場日期"] || {}).start || "9").localeCompare(String((b["進場日期"] || {}).start || "9")));
      const empty = (m) => `<div class="mg-empty">${q ? "找不到符合的案子" : m}</div>`;
      if (cv === "month") {
        const mk = (r) => { const d = (r["進場日期"] || {}).start; return d ? d.slice(0, 7) : "9999"; };
        const ms = [...new Set(recent.map(mk))];
        const card = (r) => {
          const d = r["進場日期"], v = (r["進場地點"] || []).map(id => nameOf("venue", id)).filter(Boolean).join("、");
          const done = (r["Crew 狀態"] || []).includes("全部完成"), need = (r["Crew 狀態"] || []).filter(x => /缺/.test(x));
          return `<button class="mg-mc" data-id="${r.id}"><span class="dot ${done ? "ok" : need.length ? "w" : ""}"></span><b>${roleTag(r)}${esc(r["案名"] || "（未命名）")}</b>
            <small>${d ? md(d.start) + (d.end && d.end !== d.start ? " → " + md(d.end) : "") : "還沒填日期"}</small>${v ? `<small class="v">${esc(v)}</small>` : ""}
            <span class="tgs">${r["職位"] === "Crew" ? "" : done ? `<span class="tg nd c-done">全部找齊</span>` : need.map(x => `<span class="tg nd c-${NCOLT(x)}">${esc(x)}</span>`).join("")}</span>${r["人力分配"] ? `<small class="pl">${esc(String(r["人力分配"]).split("\n")[0])}</small>` : ""}</button>`;
        };
        h += ms.length ? `<div class="mg-board">${ms.map(m => { const its = recent.filter(r => mk(r) === m); return `<div class="mg-col"><div class="mg-colh">${m === "9999" ? "還沒填日期" : `${+m.slice(0, 4)}年${+m.slice(5)}月`}<i>${its.length}</i></div>${its.map(card).join("")}</div>`; }).join("")}</div><div class="mg-hint">左右滑動看其他月份</div>` : empty("接下來沒有案子");
      } else if (cv === "need") {
        const need = recent.filter(r => r["職位"] !== "Crew" && !(r["Crew 狀態"] || []).includes("全部完成"));
        h += need.length ? `<div class="mg-sec">還沒找齊人（${need.length}）</div>` + need.map(r => `<div class="mg-needw">${item(r, true)}<button type="button" class="mg-gofind" data-find="${r.id}">去Call 人<i></i></button></div>`).join("") : empty("太好了，接下來的案子全部找齊 🎉");
      } else if (cv === "done") {
        h += past.length ? years.map((y, yi) => { const ys = past.filter(r => st(r).startsWith(y)); return `<details class="mg-yr" ${q || !yi ? "open" : ""}><summary>${y} 年<i>${ys.length} 檔</i></summary><div class="mg-yrb">${ys.map(r => item(r)).join("")}</div></details>`; }).join("") : empty("還沒有結束的案子");
      } else if (live.length) h += `<div class="mg-sec">進行中、還沒開始</div>` + live.map(r => item(r)).join("");
      else if (!past.length || cv0 !== "list") h += empty(cv0 === "list" ? "還沒有案子，按右下角的 ＋ 新增。" : "接下來沒有案子");
      if (cv0 === "list" && past.length) h += `<div class="mg-sec">已經結束</div>` + years.map(y => { const ys = past.filter(r => st(r).startsWith(y)); return `<details class="mg-yr" ${q ? "open" : ""}><summary>${y} 年<i>${ys.length} 檔</i></summary><div class="mg-yrb">${ys.map(r => item(r)).join("")}</div></details>`; }).join("");
    } else {
      if (k === "crew") {   // 常出現的人排前面：被排進或問過的案子數
        const freq = {};
        (data.cases || []).forEach(c => new Set([...(c["摳的人"] || []), ...(c["問過的人"] || [])]).forEach(id => { freq[id] = (freq[id] || 0) + 1; }));
        rows.sort((a, b) => (freq[b.id] || 0) - (freq[a.id] || 0) || String(a[title]).localeCompare(String(b[title]), "zh-Hant"));
        rows.forEach(r => { r._n = freq[r.id] || 0; });
      } else if (k === "troupe") {   // 最近合作的劇團排前面（看案子的進場日期）
        const lastAt = {};
        (data.cases || []).forEach(c => { const d = (c["進場日期"] || {}).start || ""; (c["劇團"] || []).forEach(id => { if (d > (lastAt[id] || "")) lastAt[id] = d; }); });
        rows.sort((a, b) => (lastAt[b.id] || "").localeCompare(lastAt[a.id] || "") || String(a[title]).localeCompare(String(b[title]), "zh-Hant"));
      } else rows.sort((a, b) => String(a[title]).localeCompare(String(b[title]), "zh-Hant"));
      h += rows.length ? rows.map(r => {
        const sub2 = k === "crew" ? [r["居住地區"], r["電話"], r._n ? `合作 ${r._n} 檔` : ""].filter(Boolean).join("・")
          : k === "venue" ? (r["地區"] || "") : [r["抬頭"], r["統編"]].filter(Boolean).join("・");
        return `<button class="mg-it" data-id="${r.id}"><b>${esc(r[title] || "（未命名）")}</b>${sub2 ? `<small>${esc(sub2)}</small>` : ""}</button>`;
      }).join("") : `<div class="mg-empty">${q || sub ? "找不到符合的" + K[k] : "還沒有" + K[k] + "，按右下角的 ＋ 新增。"}</div>`;
    }
    box.innerHTML = h;
    box.querySelectorAll(".mg-it,.mg-mc").forEach(b => b.onclick = () => edit(k, b.dataset.id));
    if (k === "cases") bindSwipe(box);
    box.querySelectorAll("[data-find]").forEach(b => b.onclick = (e) => { e.stopPropagation(); T.showTab && T.showTab("find", { caseId: b.dataset.find }); });
  }

  // ---------- 案子卡片左滑刪除（2026-12-03，參考問人紀錄） ----------
  // 共用的滑動在 swipe.js（T.swipeRow），問人紀錄也用同一套
  const swClose = (sw) => sw && sw._sw && sw._sw.close();
  // 2026-12-06：Call Time 表格的人是絕對不能輕易變動的資料。要拿掉有人的那一天之前，先列出誰、問清楚
  const confirmCall = (rows) => new Promise((res) => {
    const cf = document.createElement("div"); cf.className = "ak-cf";
    const list = rows.map(q => `<span style="display:block;margin:3px 0;color:var(--ink)"><b style="display:inline;font-size:14px">${esc(q.a)}</b>　${esc(splitNames(q.b).join("、") || q.b)}</span>`).join("");
    cf.innerHTML = `<div class="ak-cfc" role="dialog"><b>這天已經有 Call 人囉～</b><p>${list}<span style="display:block;margin-top:8px">改了之後，這${rows.length > 1 ? "幾天" : "天"}的人會從 Call Time 表格拿掉（會先自動備份，可以從 Call Time 旁的「備份」還原）。確定要改嗎？</span></p><div class="ak-cfb"><button type="button" data-k="no">不改</button><button type="button" data-k="yes" class="red">確定要改</button></div></div>`;
    document.body.appendChild(cf); requestAnimationFrame(() => cf.classList.add("show"));
    const close = (ok) => { cf.classList.remove("show"); setTimeout(() => cf.remove(), 200); res(ok); };
    cf.onclick = (e) => { const b = e.target.closest("[data-k]"); if (b) close(b.dataset.k === "yes"); else if (e.target === cf) close(false); };
  });
  // ---------- 2026-12-07：職稱（只是文字顯示）：像場館、劇團一樣下拉選過去用過的，也能直接打新的 ----------
  const TITLE_SEEDS = ["TD", "ME", "PA", "SM", "服管", "Crew"];
  const titleOf = (r) => { const t = String((r && r["職稱"]) || "").trim(); if (t) return t; if (r && r["職位"] === "Crew") return "Crew"; const R = window.ROLE && window.ROLE(); return R && !/^crew$/i.test(R) ? R : "TD"; };
  const titleOpts = () => {
    const last = {}; (data.cases || []).forEach(c => { const t = String(c["職稱"] || "").trim(), d = (c["進場日期"] || {}).start || ""; if (t && d >= (last[t] || "")) last[t] = d; });
    const used = Object.keys(last).sort((a, b) => String(last[b]).localeCompare(String(last[a]))), R = (window.ROLE && window.ROLE()) || "";
    return { used, rest: [R, ...TITLE_SEEDS].filter((t, i, a) => t && !used.includes(t) && a.indexOf(t) === i) };
  };
  const titleComboHtml = (id, cur) => `<div class="cb tc" data-cb="${id}"><input type="hidden" id="${id}" value="${esc(cur)}">
    <div class="cb-in"><input class="cb-q" value="${esc(cur)}" placeholder="選擇或輸入職稱" autocomplete="off" enterkeyhint="done"><button type="button" class="cb-x" aria-label="清除"${cur ? "" : " hidden"}>✕</button></div><div class="cb-list" hidden></div></div>`;
  // 2026-12-18：下拉選單點開時畫面會往上捲（才不會被鍵盤擋住）；選完要捲回原本的位置
  const cbScroller = (cb) => cb.closest("#mgScroll,.mg-dlg-b");
  const cbMark = (cb) => { const sc = cbScroller(cb); if (sc && cb._y === undefined) cb._y = sc.scrollTop; };
  const cbBack = (cb) => { clearTimeout(cb._up); const sc = cbScroller(cb), y = cb._y; if (!sc || y === undefined) return; cb._y = undefined; sc.scrollTop = y; setTimeout(() => { sc.scrollTop = y; }, 120); };   // 鍵盤收起來後再對一次
  function bindTitleCombo(root) {
    root.querySelectorAll(".cb.tc").forEach(cb => {
      const hid = cb.querySelector("input[type=hidden]"), q = cb.querySelector(".cb-q"), list = cb.querySelector(".cb-list"), x = cb.querySelector(".cb-x"); let comp = false;
      const commit = (t) => { if (t === hid.value) return; hid.value = t; x.hidden = !t; hid.dispatchEvent(new Event("change", { bubbles: true })); };
      const set = (t) => { q.value = t; list.hidden = true; commit(t); q.blur(); cbBack(cb); };
      const draw = (all) => {
        const t = all ? "" : q.value.trim(), { used, rest } = titleOpts(), f = (a) => t ? a.filter(n => n.includes(t)) : a, u = f(used), r2 = f(rest).slice(0, 8);
        const row = (n) => `<button type="button" class="cb-it${n === hid.value ? " on" : ""}" data-t="${esc(n)}">${esc(n)}${n === hid.value ? "<i>✓</i>" : ""}</button>`;
        list.innerHTML = (u.length ? `<div class="cb-cap">${t ? "符合的職稱" : "最近用過的職稱"}</div>` + u.map(row).join("") : "") + (r2.length ? `<div class="cb-cap">常見職稱</div>` + r2.map(row).join("") : "")
          + (t && ![...used, ...rest].includes(t) ? `<button type="button" class="cb-new" data-new="${esc(t)}">＋ 新增「${esc(t)}」</button>` : "");
        list.hidden = false;
        list.querySelectorAll("[data-t],[data-new]").forEach(b => { b.onmousedown = (e) => e.preventDefault(); b.onclick = () => set(b.dataset.new || b.dataset.t); });
      };
      q.addEventListener("focus", () => { cbMark(cb); q.select(); draw(true); });
      q.addEventListener("compositionstart", () => comp = true);
      q.addEventListener("compositionend", () => { comp = false; draw(); });
      q.addEventListener("input", () => { if (!comp) draw(); });
      q.addEventListener("blur", () => setTimeout(() => { commit(q.value.trim()); list.hidden = true; }, 150));
      q.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); set(q.value.trim()); } });
      x.onclick = () => { q.value = ""; x.hidden = true; q.focus(); draw(); };
    });
  }
  const titleSpec = (r, id) => ({
    editor: () => titleComboHtml("ie_tc", titleOf(r)),
    bind: (b) => { bindTitleCombo(b); setTimeout(() => { const q = b.querySelector(".cb-q"); if (q) q.focus(); }, 300); },
    auto: true,
    read: (b) => ({ __t: ((b.querySelector("#ie_tc") || {}).value || "").trim() }),
    save: async (vals) => { const t = vals.__t, v = { "職稱": t }; if (t) v["職位"] = /^crew$/i.test(t) ? "Crew" : "負責人"; await store().update("cases", id, v); },   // 填 Crew＝被 Call 的一方；其他職稱只是文字
  });
  const BK = "Call Time 備份";
  const bksOf = (rec) => { try { const a = JSON.parse((rec && rec[BK]) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  // 有人的列不見、或一次少了 2 個以上的人，就算「重要變動」，存之前先把整張表留一份
  const lostOf = (oldT, newT) => {
    const nm = new Map(); newT.forEach(([a, b]) => { const k = T.ctKey(a); nm.set(k, new Set([...(nm.get(k) || []), ...splitNames(b)])); });
    let gone = false, n = 0;
    oldT.forEach(([a, b]) => { const ns = splitNames(b); if (!ns.length) return; const cur = nm.get(T.ctKey(a)); if (!cur) gone = true; ns.forEach(x => { if (!cur || !cur.has(x)) n++; }); });
    return gone || n >= 2;
  };
  const cancelErr = () => { const e = new Error("沒有改"); e.cancel = true; return e; };
  // Call Time 備份：列出每一份（哪時候、為什麼留、有誰），點「還原這份」換回來；還原前的表格也會再留一份
  function bkSheet(id) {
    const rec = (data.cases || []).find(x => x.id === id), list = bksOf(rec);
    const fmt = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
    const ov = document.createElement("div"); ov.className = "ak-ov"; ov.style.zIndex = 10060;
    ov.innerHTML = `<div class="ak-sh"><div class="ak-grab"></div><div class="ak-hd"><h3>Call Time 備份</h3><button type="button" data-x>關閉</button></div>
      <div class="ak-sub">拿掉有 Call 人的日子之前，會自動留一份。還原時，現在的表格也會先備份。最多留 8 份。</div>
      <div class="ak-body">${list.map((b, i) => `<div class="bk-it"><div class="bk-h"><b>${fmt(b.t)}</b>・${esc(b.why)}<small>${new Set(b.rows.flatMap(x => splitNames(x[1]))).size} 人</small></div>
        <div class="bk-rows">${b.rows.map(([a, n]) => `<div><span>${esc(a)}</span><em>${esc(splitNames(n).join("、") || "（沒人）")}</em></div>`).join("")}</div>
        <button type="button" class="ak-done bk-go" data-i="${i}">還原這份</button></div>`).join("")}</div></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add("in"));
    const close = () => { ov.classList.remove("in"); setTimeout(() => ov.remove(), 250); };
    ov.onclick = (e) => { if (e.target === ov || e.target.closest("[data-x]")) close(); };
    ov.querySelectorAll(".bk-go").forEach(btn => btn.onclick = async () => {
      if (!btn.dataset.arm) { btn.dataset.arm = 1; btn.textContent = "再按一次，確定還原"; setTimeout(() => { if (btn.isConnected && !btn.disabled) { delete btn.dataset.arm; btn.textContent = "還原這份"; } }, 3500); return; }
      btn.disabled = true; btn.textContent = "還原中…";
      try {
        ct.rows = list[+btn.dataset.i].rows.map(([a, n]) => ({ key: "", a, b: n }));
        await saveCT(id, "還原備份前"); await needSync(id); dirty = true; await loadKind("cases", true); close();
        if (T.toast) T.toast("已還原"); keepScroll = true; caseBoard(id);
      } catch (e) { btn.disabled = false; btn.textContent = "還原這份"; if (T.toast) T.toast("沒有還原成功：" + ((e && e.message) || e)); }
    });
  }
  function swDelete(sw) {
    const id = sw.dataset.id, r = (data.cases || []).find(x => x.id === id), nm = (r && r["案名"]) || "（未命名）";
    if (T.haptic) T.haptic();
    const cf = document.createElement("div"); cf.className = "ak-cf";
    cf.innerHTML = `<div class="ak-cfc" role="dialog"><b>刪除「${esc(nm)}」？</b><p>包含它的 Call Time 排班表和打卡紀錄。${T.cfg && T.cfg.mode === "google" ? "刪除後沒辦法復原。" : "會移到 Notion 的垃圾桶，30 天內可以還原。"}</p><div class="ak-cfb"><button type="button" data-k="no">取消</button><button type="button" data-k="yes" class="red">刪除</button></div></div>`;
    document.body.appendChild(cf); requestAnimationFrame(() => cf.classList.add("show"));
    const close = async (ok) => {
      if (T.haptic) T.haptic(); cf.classList.remove("show"); setTimeout(() => cf.remove(), 200);
      if (!ok) return sw._sw && sw._sw.close();
      sw.style.transition = "height .22s ease, opacity .22s, margin .22s"; sw.style.height = sw.offsetHeight + "px"; void sw.offsetHeight; sw.style.height = "0px"; sw.style.opacity = "0"; sw.style.marginBottom = "0px";
      try { await store().remove("cases", id); dirty = true; await loadKind("cases", true); if (T.toast) T.toast("已刪除"); try { T.track && T.track("case_deleted", { via: "swipe" }); } catch (e) {} }
      catch (e) { if (T.toast) T.toast("刪除失敗：" + ((e && e.message) || e)); }
      results();
    };
    cf.onclick = (e) => { const b = e.target.closest("[data-k]"); if (b) close(b.dataset.k === "yes"); else if (e.target === cf) close(false); };
  }
  function bindSwipe(box) {
    box.querySelectorAll(".mg-sw").forEach(sw => {
      const btn = sw.querySelector(".mg-swdel");
      btn.onclick = (e) => { e.stopPropagation(); swDelete(sw); };
      if (T.swipeRow) T.swipeRow({ wrap: sw, row: sw.querySelector(".mg-it"), right: { el: btn } });
    });
  }

  // ---------- 編輯 ----------
  const inp = (id, label, v, extra = "") => `<label for="${id}">${label}</label><input id="${id}" value="${esc(v ?? "")}" ${extra}>`;
  function selectHtml(id, label, opts, v, addLabel) {
    return `<label for="${id}">${label}</label><select id="${id}"><option value="">點這裡選擇</option>${opts.map(([val, txt]) => `<option value="${esc(val)}" ${val === v ? "selected" : ""}>${esc(txt)}</option>`).join("")}${addLabel ? `<option value="__new">＋ ${addLabel}</option>` : ""}</select>`;
  }
  // 下拉選單＋右上角「＋ 新增」：在下面展開一列輸入框，直接建立
  function pickHtml(id, label, kind, opts, v) {
    return `<div class="mg-lrow"><label for="${id}">${label}</label><button type="button" class="mg-mini" data-addfor="${id}" data-kind="${kind}">＋ 新增${K[kind]}</button></div>
      <select id="${id}"><option value="">點這裡選擇${label}</option>${opts.map(([val, txt]) => `<option value="${esc(val)}" ${val === v ? "selected" : ""}>${esc(txt)}</option>`).join("")}</select>
      <div class="mg-newrow" id="${id}_new" style="display:none"><input placeholder="新的${K[kind]}名稱"><button type="button">加入</button><button type="button" class="ghost">取消</button></div>`;
  }
  function bindPick() {
    ov.querySelectorAll("[data-addfor]").forEach(btn => btn.onclick = () => {
      const id = btn.dataset.addfor, kind = btn.dataset.kind, row = $(id + "_new"), input = row.children[0];
      row.style.display = "flex"; input.value = ""; input.focus();
      row.children[2].onclick = () => { row.style.display = "none"; };
      row.children[1].onclick = async () => {
        const name = input.value.trim(); if (!name) { input.focus(); return; }
        row.children[1].disabled = true; row.children[1].textContent = "加入中…";
        try {
          const nid = await store().create(kind, { [T.SCHEMA[kind].fields[0][0]]: name });
          data[kind] = null; await loadKind(kind, true); dirty = true;
          const sel = $(id); sel.insertAdjacentHTML("beforeend", `<option value="${nid}">${esc(name)}</option>`); sel.value = nid;
          row.style.display = "none";
        } catch (e) { alert("新增失敗：" + (e.message || e)); }
        row.children[1].disabled = false; row.children[1].textContent = "加入";
      };
    });
  }
  async function pickNew(sel, kind) {   // 下拉選單選「＋ 新增…」：直接建立一筆
    const name = prompt(`新增${K[kind]}的名稱`);
    if (!name || !name.trim()) { sel.value = ""; return; }
    sel.disabled = true;
    try {
      const id = await store().create(kind, { [T.SCHEMA[kind].fields[0][0]]: name.trim() });
      data[kind] = null; await loadKind(kind, true); dirty = true;
      sel.insertAdjacentHTML("beforeend", `<option value="${id}">${esc(name.trim())}</option>`); sel.value = id;
    } catch (e) { alert("新增失敗：" + (e.message || e)); sel.value = ""; }
    sel.disabled = false;
  }

  async function edit(k, id, mode) {
    if (id && mode !== "edit") return k === "cases" ? caseBoard(id) : itemBoard(k, id);
    if (!id && mode !== "form") return quickNew(k);
    const r = id ? data[k].find(x => x.id === id) : {};
    const isNew = !id;
    if (!isNew) { const old = ov.querySelector(".mg-add"); if (old) old.remove(); head("編輯・" + (r[T.SCHEMA[k].fields[0][0]] || ""), () => edit(k, id)); }
    let h = `<div class="mg-f">`;
    if (k === "cases") h += await caseForm(r, isNew);
    else {
      h += `<div class="mg-card">`;
      const HIDE = { venue: ["官方網站", "技術資料與圖面", "地址"], crew: ["時段費", "電話", "備註"] };
      for (const [name, type, opts] of T.SCHEMA[k].fields) {
        if (!has(k, name) || type === "content" || (HIDE[k] || []).includes(name) || (isNew && name === "時段費紀錄")) continue;
        const lab = name + (type === "title" ? "（必填）" : "（非必填）");
        const fid = "f_" + name;
        if (type === "select") h += selectHtml(fid, lab, (opts || []).concat(r[name] && !(opts || []).includes(r[name]) ? [r[name]] : []).map(o => [o, o]), r[name] || "");
        else if (name === "時段費紀錄" || name === "備註") h += `<label for="${fid}">${lab}</label><textarea id="${fid}">${esc(r[name] || "")}</textarea>`;
        else h += inp(fid, lab, r[name], type === "number" ? 'inputmode="numeric"' : name === "電話" ? 'inputmode="tel"' : type === "url" ? 'inputmode="url" placeholder="https://"' : "");
      }
      if (k === "troupe") h += `<div class="mg-note">劇團名稱會放在案名前面，當作複製訊息的內容，例如「光點劇場《午後的信》」。</div>`;
      if (!isNew && r["電話"]) h += `<div class="mg-note"><a href="tel:${esc(String(r["電話"]).replace(/[^\d+]/g, ""))}">📞 打電話給 ${esc(r[T.SCHEMA[k].fields[0][0]])}</a></div>`;
      if (isNew) h += `<div class="mg-cardfoot"><button type="button" class="mg-clr2" data-clear="all">清除資料</button></div>`;
      h += `</div>`;
    }
    if (isNew) {   // 新增：彈出視窗，右下角「取消、新增」
      h += `<div class="mg-err" id="mgErr"></div></div>`;
      const old = ov.querySelector(".mg-modal"); if (old) old.remove();
      const md = document.createElement("div"); md.className = "mg-modal";
      md.innerHTML = `<div class="mg-dlg" role="dialog"><div class="mg-dlg-h">新增${K[k]}</div><div class="mg-dlg-b">${h}</div>
        <div class="mg-dlg-f"><button type="button" class="ghost" id="mgCancel">取消</button><button type="button" class="pri" id="mgSave">新增</button></div></div>`;
      ov.appendChild(md);
      requestAnimationFrame(() => md.classList.add("in"));
      // 不小心按到取消：有填東西就先問一下，不會直接消失
      const sig = () => [...md.querySelectorAll("input,select,textarea")].map(e => e.type === "checkbox" ? e.checked : e.value).join("\u0001") + "|" + [...md.querySelectorAll(".mg-tag.on")].map(e => e.dataset.tag).join(",") + "|" + ((md.querySelector("#c_tblBox") || {}).innerText || "");
      let sig0 = null; setTimeout(() => { sig0 = sig(); }, 450);
      const close = () => { md.classList.remove("in"); setTimeout(() => md.remove(), 180); };
      const foot = md.querySelector(".mg-dlg-f"), footH = foot.innerHTML;
      $("mgCancel").onclick = () => {
        if (sig0 === null || sig() === sig0) return close();
        foot.classList.add("ask");
        foot.innerHTML = `<span class="mg-askt">剛剛填的內容還沒存，要放棄嗎？</span><button type="button" class="ghost" id="mgDiscard">放棄</button><button type="button" class="pri" id="mgKeep">繼續填</button>`;
        $("mgDiscard").onclick = close;
        $("mgKeep").onclick = () => { foot.classList.remove("ask"); foot.innerHTML = footH; $("mgCancel").onclick = cancelFn; $("mgSave").onclick = () => save(k, id, r); };
      };
      const cancelFn = $("mgCancel").onclick;
      md.onclick = (e) => { if (e.target === md) $("mgCancel").onclick(); };
    } else {
      h += `<div class="mg-err" id="mgErr"></div><div class="mg-act"><button class="ghost2" id="mgCancel">取消</button><button class="pri" id="mgSave">儲存</button></div><div class="mg-act" style="margin-top:28px"><button class="red" id="mgDel">${k === "cases" ? "刪除整個案子" : "刪除這筆" + K[k]}</button></div></div>`;
      $("mgBody").innerHTML = h; $("mgScroll").scrollTop = 0; reveal("item");
      $("mgCancel").onclick = () => edit(k, id);
      setTimeout(() => { const s0 = [...ov.querySelectorAll("#mgBody input,#mgBody select,#mgBody textarea")].map(e => e.type === "checkbox" ? e.checked : e.value).join("\u0001");
        if ($("mgCancel")) $("mgCancel").onclick = () => { const s1 = [...ov.querySelectorAll("#mgBody input,#mgBody select,#mgBody textarea")].map(e => e.type === "checkbox" ? e.checked : e.value).join("\u0001"); if (s1 !== s0 && !confirm("剛剛改的內容還沒存，要放棄嗎？")) return; edit(k, id); }; }, 450);
    }
    // 「清除資料」：點兩下才清（第一下變成「再點一次清除」）
    ov.querySelectorAll("[data-clear]").forEach(btn => {
      let t = null;
      btn.onclick = () => {
        if (!btn.classList.contains("armed")) { btn.classList.add("armed"); btn.textContent = "再點一次清除"; t = setTimeout(() => { btn.classList.remove("armed"); btn.textContent = "清除資料"; }, 2500); return; }
        clearTimeout(t); btn.classList.remove("armed"); btn.textContent = "清除資料";
        clearPart(btn.closest(".mg-card"), btn.dataset.clear);
      };
    });
    ov.querySelectorAll("select").forEach(s => s.onchange = () => { if (s.value === "__new") pickNew(s, s.dataset.kind); });
    if (k === "cases") { bindCase(r, isNew); bindPick(); }
    $("mgSave").onclick = () => save(k, id, r);
    if ($("mgArc")) $("mgArc").onclick = async () => {
      $("mgArc").disabled = true;
      try { await store().update("cases", id, { "封存": !r["封存"] }); dirty = true; await loadKind("cases", true); list(); }
      catch (e) { $("mgErr").textContent = "失敗：" + (e.message || e); $("mgArc").disabled = false; }
    };
    if ($("mgDel")) $("mgDel").onclick = async () => {
      const nm = r[T.SCHEMA[k].fields[0][0]] || "";
      if (!confirm(`確定要刪除${k === "cases" ? "整個案子" : ""}「${nm}」？${T.cfg.mode === "google" ? "刪除後沒辦法復原。" : "會移到 Notion 的垃圾桶，30 天內可以還原。"}`)) return;
      if (k === "cases" && !confirm(`再確認一次：刪除「${nm}」，包含它的 Call Time 排班表和打卡紀錄？`)) return;
      $("mgDel").disabled = true;
      try { await store().remove(k, id); dirty = true; await loadKind(k, true); list(); }
      catch (e) { $("mgErr").textContent = "刪除失敗：" + (e.message || e); $("mgDel").disabled = false; }
    };
  }

  // Call Time 排班表：新增時照日期自動產生；Google 存在資料表；Notion 讀頁面裡的表格
  async function loadCT(r, isNew) {
    const d = r["進場日期"] || {}, ld = r["裝車時間"] || {};
    ct = { mode: isNew ? "new" : T.cfg.mode, rows: [], notes: null, orig: {} };
    if (!isNew) { try { const x = await readCT(r); ct.rows = x.rows.map(q => { const m = String(q.a || "").match(/^\s*裝車\s+(\d{1,2}\/\d{1,2}.*)$/); return m ? Object.assign({}, q, { a: `${m[1].trim()} 裝車` }) : q; });   /* 舊的「裝車 11/29 (日)」→「11/29 (日) 裝車」 */ ct.notes = x.notes; ct.base = ct.rows.filter(q => q.a || q.b).map(q => [q.a, q.b]); } catch (e) { if (T.cfg.mode === "google") throw e; ct.err = String(e.message || e); } } else ct.rows = T.callRows(d.start, d.end, ld.start).map(x => ({ key: "", a: x[0], b: "" }));
    ct.rows.forEach(x => { ct.orig[x.key] = x.a + "\u0001" + x.b; });
    if (d.start) ct.rows.forEach(x => {   // 「Day 1」這類標籤 → 照進場日期換成「12/14 (一)」
      const m = String(x.a).match(/^day\s*(\d+)$/i); if (!m) return;
      const dt = new Date(d.start + "T00:00:00"); dt.setDate(dt.getDate() + +m[1] - 1);
      x.a = `${dt.getMonth() + 1}/${dt.getDate()} (${"日一二三四五六"[dt.getDay()]})`;
    });
  }
  // ---------- 案子看板（只看，按「編輯」才改） ----------
  let reBoard = null;
  // ---------- 看板：直接點一下欄位就能改 ----------
  let IE = {}, keepScroll = false, moreOpenId = null;   // 2026-12-06：「提早裝車…」收在隱藏區；勾了之後重畫，隱藏區維持打開
  document.addEventListener("toggle", (ev) => { const t = ev.target; if (t && t.matches && t.matches("details.mg-more")) moreOpenId = t.open ? (t.dataset.cid || moreOpenId) : null; }, true);
  const ieRow = (key, label, show, spec) => { IE[key] = spec; return `<div class="kv ie" data-ie="${key}"><span>${label}</span><b>${show || `<i class="ph">點一下填寫</i>`}</b><em class="pen"></em></div><div class="ie-ed" data-ied="${key}"><div></div></div>`; };
  const ieIn = (id, v, ph, type) => `<input id="${id}" ${type ? `type="${type}"` : ""} value="${esc(v ?? "")}" placeholder="${esc(ph || "")}" autocomplete="off">`;
  const ieSel = (id, opts, v, empty) => `<select id="${id}"><option value="">${esc(empty || "（不選）")}</option>${opts.map(([a, b]) => `<option value="${esc(a)}" ${a === v ? "selected" : ""}>${esc(b)}</option>`).join("")}</select>`;
  // ---------- 2026-12-03：進場日期日曆：點第一天、再點最後一天；「自訂哪幾天」可以把中間不用去的日子點掉 ----------
  const isoD = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  const calHtml = () => `<div class="cal"><div class="cal-h"><button type="button" class="cal-nv" data-m="-1" aria-label="上個月">‹</button><b class="cal-t"></b><button type="button" class="cal-nv" data-m="1" aria-label="下個月">›</button></div>
    <div class="cal-w">${"日一二三四五六".split("").map(w => `<span>${w}</span>`).join("")}</div><div class="cal-g"></div>
    <div class="cal-sum"></div><label class="cal-cus"><span class="mg-tag nd-chk"><i></i></span>自訂哪幾天${T.help("案子很長但你只去裝拆的時候用：打開後點日曆上的日子，就能把中間不用去的那幾天拿掉。拿掉的日子不會出現在人力需求和 Call Time 表格。")}</label></div>`;
  function calBind(b, s0, e0, off) {
    const st = { s: s0 || "", e: e0 || s0 || "", off: new Set(off || []), cus: (off || []).length > 0, wait: false };
    const base = st.s ? new Date(st.s + "T00:00:00") : new Date(); let ym = new Date(base.getFullYear(), base.getMonth(), 1);
    const g = b.querySelector(".cal-g"), sum = b.querySelector(".cal-sum"), cus = b.querySelector(".cal-cus .nd-chk");
    const WK = "日一二三四五六", mdw = (x) => { const d = new Date(x + "T00:00:00"); return `${d.getMonth() + 1}/${d.getDate()}(${WK[d.getDay()]})`; };
    const draw = () => {
      b.querySelector(".cal-t").textContent = `${ym.getFullYear()} 年 ${ym.getMonth() + 1} 月`;
      const first = ym.getDay(), n = new Date(ym.getFullYear(), ym.getMonth() + 1, 0).getDate(), today = isoD(new Date());
      let h = ""; for (let i = 0; i < first; i++) h += "<span></span>";
      for (let k = 1; k <= n; k++) { const x = isoD(new Date(ym.getFullYear(), ym.getMonth(), k)), inR = st.s && x >= st.s && x <= st.e, off = inR && st.off.has(x);
        const cls = ["cal-d", inR ? "in" : "", x === st.s ? "s" : "", x === st.e && !st.wait ? "e" : "", off ? "off" : "", x === today ? "td" : ""].filter(Boolean).join(" ");
        h += `<button type="button" class="${cls}" data-d="${x}">${k}</button>`; }
      g.innerHTML = h;
      const days = st.s ? Math.round((new Date(st.e + "T00:00:00") - new Date(st.s + "T00:00:00")) / 864e5) + 1 : 0, go = days - [...st.off].filter(x => x >= st.s && x <= st.e).length;
      sum.innerHTML = !st.s ? "點第一天" : st.wait ? `${mdw(st.s)} 開始・再點最後一天（只有一天就再點一次同一天）` : `${mdw(st.s)}${st.e !== st.s ? " – " + mdw(st.e) : ""}・${st.cus && go < days ? `去 ${go} 天（共 ${days} 天）` : `${days} 天`}${st.cus ? "<br><small>點日子可以拿掉／加回；第一天和最後一天一定要去</small>" : ""}`;
      cus.classList.toggle("on", st.cus);
    };
    b.querySelectorAll(".cal-nv").forEach(x => x.onclick = (ev) => { ev.stopPropagation(); ym = new Date(ym.getFullYear(), ym.getMonth() + +x.dataset.m, 1); draw(); });
    g.onclick = (ev) => { const t = ev.target.closest(".cal-d"); if (!t) return; const x = t.dataset.d; if (T.haptic) T.haptic();
      if (st.cus && st.s && !st.wait && x > st.s && x < st.e) { st.off.has(x) ? st.off.delete(x) : st.off.add(x); }   // 自訂：中間的日子點掉／加回
      else if (!st.s || !st.wait) { st.s = x; st.e = x; st.wait = true; st.off.clear(); }
      else { if (x < st.s) { st.e = st.s; st.s = x; } else st.e = x; st.wait = false; }
      draw(); };
    b.querySelector(".cal-cus").onclick = (ev) => { if (ev.target.closest(".tdh-help, .help, [data-help]")) return; ev.preventDefault(); st.cus = !st.cus; if (!st.cus) st.off.clear(); draw(); };
    b._cal = st; draw();
  }
  const calRead = (b) => { const st = b._cal; if (!st || !st.s) throw new Error("請點進場日期"); if (st.wait) throw new Error("再點一下最後一天"); const off = st.cus ? [...st.off].filter(x => x > st.s && x < st.e).sort() : [];
    return { "進場日期": { start: st.s, end: st.e > st.s ? st.e : null }, "略過日期": off.length ? JSON.stringify(off) : "" }; };
  function bindIE(kind, id) {
    const body = $("mgBody");
    // 自動存的欄位（還缺）：點了就存，不用按儲存；關掉時重畫一次
    let autoT = null, autoP = null, autoDirty = false;
    // 2026-12-18：編輯框開著時不重畫整頁（不然會被收起來、鍵盤掉下去），等全部按「完成」收起來再畫
    const rec = (data[kind] || []).find(x => x.id === id);
    const editing = () => !!body.querySelector(".ie-ed.open, .kv.ie.ie-inl");
    let pending = false;
    const redraw = () => { if (editing()) { pending = true; return; } pending = false; keepScroll = true; reBoard && reBoard(); };
    const keepNew = (spec, vals) => { if (rec && !spec.save) Object.assign(rec, vals); };   // 重畫前再打開同一格，要看到剛改的值
    const autoSave = (box, spec, wait = 350) => { clearTimeout(autoT); autoT = setTimeout(() => { let vals; try { vals = spec.read(box); } catch (x) { return; } const j = JSON.stringify(vals); if (j === box.dataset.saved) return; box.dataset.saved = j; autoDirty = true; dirty = true; keepNew(spec, vals); autoP = lastSave = (spec.save ? spec.save(vals) : store().update(kind, id, vals)).then(() => loadKind(kind, true)).catch(x => { if (x && x.cancel) { keepScroll = true; reBoard && reBoard(); } else if (T.toast) T.toast("沒有存成功：" + ((x && x.message) || x)); }); }, wait); };
    const isAuto = (spec) => !!spec && !spec.manual;   // 2026-12-03：所有編輯都自動存（改完、點別的地方或按完成就存）
    const flushAuto = async () => {
      const open = body.querySelector(".ie-ed.open, .kv.ie.ie-inl"), key = open && (open.dataset.ied || open.dataset.ie), spec = key && IE[key];
      if (isAuto(spec)) { clearTimeout(autoT); let vals; try { vals = spec.read(open); } catch (x) { if (T.toast) T.toast("沒有存：" + ((x && x.message) || x)); } if (vals && JSON.stringify(vals) !== open.dataset.saved) { open.dataset.saved = JSON.stringify(vals); autoDirty = true; dirty = true; keepNew(spec, vals); autoP = lastSave = spec.save ? spec.save(vals) : store().update(kind, id, vals); } }
      if (!autoDirty && !ndReboard && !pending) return; autoDirty = false; ndReboard = false;
      let cx = false; try { await autoP; } catch (x) { cx = !!(x && x.cancel); }
      await loadKind(kind, true); if (T.toast && !cx) T.toast("已自動儲存"); redraw();
    };
    flushOpen = () => { if (editing()) flushAuto().catch(() => {}); };
    const closeAll = () => { flushAuto(); const ae = document.activeElement; if (ae && ae.closest && ae.closest(".ie-ed,.ie-inl")) ae.blur();   /* 關掉編輯框時把游標拿掉：iPhone 會一直以為還在填欄位，跳出密碼自動填寫 */
      body.querySelectorAll(".kv.ie.ie-inl").forEach(x => { x.classList.remove("ie-inl", "on"); const b0 = x.querySelector(":scope > b"); const f = x.querySelector("input,textarea,select"), now = f ? (f.tagName === "SELECT" ? (f.value ? f.options[f.selectedIndex].text : "") : f.value.trim()) : "";
        if (b0 && x._prev !== undefined) { if (f && JSON.stringify(now) !== x._first) b0.textContent = now || "點一下填寫"; else b0.innerHTML = x._prev; x._prev = undefined; } });
      body.querySelectorAll(".ie-ed.open").forEach(x => { x.classList.remove("open"); x.previousElementSibling.classList.remove("on"); setTimeout(() => { if (!x.classList.contains("open")) x.firstElementChild.innerHTML = ""; }, 300); }); };
    body.querySelectorAll(".kv.ie").forEach(row => row.onclick = (e) => {
      if (e.target.closest("a")) return;
      if (row.classList.contains("ie-inl")) { if (e.target.closest("input,textarea,select,.ie-clr")) return; closeAll(); return; }
      const key = row.dataset.ie, spec = IE[key], box = body.querySelector(`[data-ied="${key}"]`);
      // 2026-12-03：勾選型的欄位（前一天裝車）：點了直接存，不開編輯框
      if (spec.toggle) { if (row.dataset.busy) return; row.dataset.busy = 1; closeAll(); row.querySelector(".nd-chk").classList.toggle("on"); if (T.haptic) T.haptic();
        Promise.resolve(spec.toggle()).then(async () => { dirty = true; await loadKind(kind, true); if (T.toast) T.toast("已儲存"); redraw(); }).catch(x => { delete row.dataset.busy; row.querySelector(".nd-chk").classList.toggle("on"); if (T.toast) T.toast("沒有存成功：" + ((x && x.message) || x)); }); return; }
      if (box.classList.contains("open")) { closeAll(); return; }
      closeAll();
      const html0 = spec.editor(), lone = !spec.bind && isAuto(spec) && /^\s*(?:<label>[^<]*)?(<(?:input|textarea|select)\b[\s\S]*?(?:<\/textarea>|<\/select>|>))\s*(?:<\/label>)?\s*$/.exec(html0);
      if (lone && !/<(?:input|textarea|select)\b[\s\S]*<(?:input|textarea|select)\b/.test(html0)) {   // 2026-12-06：單一欄位直接在原位輸入
        const b0 = row.querySelector(":scope > b"); row._prev = b0.innerHTML; b0.innerHTML = lone[1]; row.classList.add("on", "ie-inl");
        const f0 = b0.querySelector("input,textarea,select");
        try { row.dataset.saved = JSON.stringify(spec.read(row)); } catch (x) {}
        f0.addEventListener("change", () => autoSave(row, spec));
        row._first = JSON.stringify(f0.tagName === "SELECT" ? (f0.value ? f0.options[f0.selectedIndex].text : "") : f0.value.trim());
        if (f0.tagName !== "SELECT") {   // 右邊的叉叉：一鍵清空
          const w0 = document.createElement("span"); w0.className = "ie-w"; f0.parentNode.insertBefore(w0, f0); w0.appendChild(f0);
          const x0 = document.createElement("button"); x0.type = "button"; x0.className = "ie-clr"; x0.setAttribute("aria-label", "清除"); x0.innerHTML = "&times;"; w0.appendChild(x0);
          const sync0 = () => { x0.style.display = f0.value ? "" : "none"; }; sync0(); f0.addEventListener("input", sync0); f0.addEventListener("change", sync0);
          x0.addEventListener("pointerdown", (ev) => ev.preventDefault());   // 不要讓輸入框失去焦點（iPhone 鍵盤才不會收起來）
          x0.addEventListener("click", () => { f0.value = ""; sync0(); f0.dispatchEvent(new Event("input", { bubbles: true })); f0.dispatchEvent(new Event("change", { bubbles: true })); if (/^(time|date)$/.test(f0.type)) { f0.blur(); closeAll(); } else f0.focus(); });   // 時間／日期欄位清掉後直接收起來（再 focus 會又跳出時間選擇）   // 時間／日期欄位清掉後直接收起來（再 focus 會又跳出時間選擇）
        }
        if (f0.tagName === "TEXTAREA") { f0.rows = 1; const fit = () => { f0.style.height = "auto"; f0.style.height = (f0.scrollHeight + 3) + "px"; }; f0.addEventListener("input", fit); fit(); }
        else f0.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) closeAll(); });
        f0.addEventListener("blur", () => setTimeout(() => { if (row.classList.contains("ie-inl") && document.activeElement !== f0) closeAll(); }, 120));
        f0.focus(); try { f0.setSelectionRange(f0.value.length, f0.value.length); } catch (x) {}   // 要在點下去的當下就 focus，iPhone 才會馬上跳出鍵盤（延遲幾毫秒就不會跳）
        return;
      }
      box.firstElementChild.innerHTML = `<div class="ie-in">${html0}</div><div class="ie-err"></div>${isAuto(spec) ? `<div class="ie-btns"><span class="ie-auto">改了就會自動儲存</span><button type="button" class="pri" data-x>完成</button></div>` : `<div class="ie-btns"><button type="button" class="ghost" data-x>取消</button><button type="button" class="pri" data-ok>儲存</button></div>`}`;
      row.classList.add("on"); requestAnimationFrame(() => box.classList.add("open"));
      const f = box.querySelector("input:not([type=checkbox]),textarea,select"); if (f && f.tagName !== "SELECT") setTimeout(() => { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (x) {} }, 280);
      if (spec.bind) spec.bind(box);
      if (isAuto(spec)) { try { box.dataset.saved = JSON.stringify(spec.read(box)); } catch (x) {} const inn = box.querySelector(".ie-in");
        inn.addEventListener("click", () => autoSave(box, spec));   // 按鈕、選項點了就存
        inn.addEventListener("change", () => autoSave(box, spec));   // 打字的欄位：離開欄位（或選好）才存，不會打一半就存
        box.querySelectorAll("input").forEach(x => x.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) closeAll(); })); }
      box.querySelector("[data-x]").onclick = () => { box.querySelectorAll(".cb").forEach(cbBack); closeAll(); };
      if (isAuto(spec)) return;
      box.querySelectorAll("input").forEach(x => x.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) box.querySelector("[data-ok]").click(); }));
      box.querySelector("[data-ok]").onclick = async () => {
        const ok = box.querySelector("[data-ok]"), er = box.querySelector(".ie-err"); er.textContent = "";
        let vals; try { vals = spec.read(box); } catch (x) { er.textContent = x.message || x; return; }
        ok.disabled = true; ok.textContent = "儲存中…";
        try {
          if (spec.save) await spec.save(vals); else await store().update(kind, id, vals);
          dirty = true; await loadKind(kind, true);
          if (T.toast) T.toast("已儲存");
          keepScroll = true; reBoard && reBoard();
        } catch (x) { ok.disabled = false; ok.textContent = "儲存"; if (!(x && x.cancel)) er.textContent = "儲存失敗：" + ((x && x.message) || x); }
      };
    });
  }
  function delBtn(kind, id, nm) {
    return `<div class="mg-delw"><button type="button" class="mg-del" id="mgDel2">${kind === "cases" ? "刪除整個案子" : "刪除這筆" + K[kind]}</button></div>`;
  }
  function bindDup(id) {
    const b = $("mgDup"); if (!b) return;
    b.onclick = async () => {
      b.disabled = true; b.textContent = "複製中…";
      try {
        const nid = await T.gstore.duplicate(id); dirty = true; await loadKind("cases", true);
        if (T.toast) T.toast("已複製，現在看的是副本");
        caseBoard(nid);
      } catch (e) { b.disabled = false; b.textContent = "複製失敗，再試一次"; }
    };
  }
  function bindDel(kind, id, nm) {
    const b = $("mgDel2"); if (!b) return;
    b.onclick = async () => {
      if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = "再按一次確定刪除"; b.classList.add("arm"); setTimeout(() => { if (b.isConnected && !b.disabled) { delete b.dataset.arm; b.classList.remove("arm"); b.textContent = kind === "cases" ? "刪除整個案子" : "刪除這筆" + K[kind]; } }, 3500); return; }
      if (kind === "cases" && !confirm(`確定刪除「${nm}」？包含它的 Call Time 排班表和打卡紀錄。${T.cfg.mode === "google" ? "刪除後沒辦法復原。" : "會移到 Notion 的垃圾桶，30 天內可以還原。"}`)) return;
      b.disabled = true; b.textContent = "刪除中…";
      try { await store().remove(kind, id); dirty = true; await loadKind(kind, true); if (T.toast) T.toast("已刪除"); list(); }
      catch (e) { b.disabled = false; b.textContent = "刪除失敗，再試一次"; }
    };
  }
  // 讀某個案子的 Call Time 表格（不動到看板上的 ct）
  async function readCT(r) {
    if (T.cfg.mode === "google") { const c = await T.gstore.getContent(r.id); return { rows: c.table.map((x, i) => ({ key: "ROW" + i, a: x[0] || "", b: x[1] || "" })), notes: c.notes }; }
    const m = await window.claude.use("mcp"); const res = await m.callTool("Notion", "notion-fetch", { id: r.id });
    const text = (res && ((res.payload && res.payload.text) || res.text)) || "";
    const strip = (x) => x.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
    return { rows: [...text.matchAll(/<tr data-b="([^"]+)">([\s\S]*?)<\/tr>/g)].map(mm => { const cells = [...mm[2].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => strip(c[1])); return { key: mm[1], a: cells[0] || "", b: cells[1] || "" }; }), notes: null };
  }
  // 人力需求選了「不用裝車／卸車」：表格拿掉那一列、我那天也不在；改回「要」就把那一列加回來
  async function applySkip(id, r, before, after) {
    const add = after.filter(k => !before.includes(k)), back = before.filter(k => !after.includes(k));
    if (!add.length && !back.length) return;
    try {
      if (add.length) ct.rows = ct.rows.filter(q => !add.includes(T.ctKey(q.a)));
      const ld = (r["裝車時間"] || {}).start, d = r["進場日期"] || {};
      if (back.includes("裝車") && ld && !ct.rows.some(q => T.ctKey(q.a) === "裝車")) { const lab = T.callRows(d.start, d.end || d.start, ld, [])[0]; if (lab) ct.rows.unshift({ key: "", a: lab[0], b: "" }); }
      if (back.includes("卸車") && ld && !ct.rows.some(q => T.ctKey(q.a) === "卸車")) ct.rows.push({ key: "", a: "卸車", b: "" });
      await saveCT(id, "不用裝車／卸車");
      const att = T.attOf(r), off = att.off.filter(k => !back.includes(k)).concat(add.filter(k => !att.off.includes(k)));
      const js = off.length || att.sub || Object.keys(att.segs || {}).length ? JSON.stringify(Object.assign({ off, sub: att.sub }, Object.keys(att.subs || {}).length ? { subs: att.subs } : {}, Object.keys(att.segs || {}).length ? { segs: att.segs } : {})) : "";
      if (js !== (r["我的出席"] || "")) { await store().update("cases", id, { "我的出席": js }); r["我的出席"] = js; }
      if (window.__punch && window.__punch.markOff && add.length) window.__punch.markOff(id, off, att.off).catch(() => {});
    } catch (e) { console.warn("裝車／卸車要不要沒套用成功", e); }
  }
  async function saveCT(id, why) {   // 看板上改 Call Time：馬上存回去
    const table = ct.rows.filter(x => x.a || x.b).map(x => [x.a, x.b]);
    if (ct.mode === "google" || T.cfg.mode === "google") {
      const upd = { "內容": { notes: ct.notes, table } };
      try {   // 2026-12-06：Call Time 的人不能憑空消失：有人被拿掉之前，先把原本的表留一份（最多 8 份）
        const rec = (data.cases || []).find(x => x.id === id);
        if (rec && ct.base && lostOf(ct.base, table)) { const arr = bksOf(rec); arr.unshift({ t: Date.now(), why: why || "修改表格", rows: ct.base }); upd[BK] = JSON.stringify(arr.slice(0, 8)); rec[BK] = upd[BK]; }
      } catch (e) { console.warn("Call Time 備份沒留成", e); }
      await store().update("cases", id, upd); ct.base = table; return;
    }
    const e2 = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const ups = ct.rows.filter(x => x.key && ct.orig[x.key] !== x.a + "\u0001" + x.b).map(x => ({ old_str: `<tr data-b="${x.key}">`, new_str: `<tr data-b="${x.key}"><td><b>${e2(x.a)}</b></td><td>${e2(x.b).replace(/\n/g, "<br>")}</td></tr>` }));
    if (ups.length) { const m = await window.claude.use("mcp"); await m.callTool("Notion", "notion-update-page", { page_id: id, command: "update_content", content_updates: ups }); }
    ct.rows.forEach(x => { if (x.key) ct.orig[x.key] = x.a + "\u0001" + x.b; });
  }
  // ---------- 搜尋式選單：打字就跑出選項，最下面隨時可以新增全新的 ----------
  const TF = { venue: "場館名稱", troupe: "劇團名稱", crew: "姓名", cases: "案名" };
  function comboHtml(id, kind, curId, label) {
    const cur = curId ? nameOf(kind, curId) : "";
    return `<div class="cb" data-cb="${id}" data-kind="${kind}" data-label="${esc(label)}"><input type="hidden" id="${id}" value="${esc(curId || "")}">
      <div class="cb-in"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input class="cb-q" value="${esc(cur)}" placeholder="搜尋或新增${esc(label)}" autocomplete="off" enterkeyhint="done"><button type="button" class="cb-x" aria-label="清除"${cur ? "" : " hidden"}>✕</button></div>
      <div class="cb-list" hidden></div></div>`;
  }
  function bindCombos(root) {
    root.querySelectorAll(".cb").forEach(cb => {
      const kind = cb.dataset.kind, label = cb.dataset.label, hid = cb.querySelector("input[type=hidden]"), q = cb.querySelector(".cb-q"), list = cb.querySelector(".cb-list"), x = cb.querySelector(".cb-x");
      let comp = false;
      const lastUse = {}; (data.cases || []).forEach(c => { const d = (c["進場日期"] || {}).start || ""; (c[kind === "venue" ? "進場地點" : "劇團"] || []).forEach(i => { if (d > (lastUse[i] || "")) lastUse[i] = d; }); });
      const draw = () => {
        const t = q.value.trim(), all = (data[kind] || []).map(r => [r.id, r[TF[kind]] || "（未命名）"]);
        let m = t ? all.filter(([, n]) => n.includes(t)) : all.slice().sort((a, b) => String(lastUse[b[0]] || "").localeCompare(String(lastUse[a[0]] || "")));
        m = m.slice(0, 8);
        const exact = all.some(([, n]) => n === t);
        list.innerHTML = (m.length ? `<div class="cb-cap">${t ? "符合的" + label : "最近用過的" + label}</div>` : t ? "" : `<div class="cb-cap">還沒有${label}，直接打名字新增</div>`)
          + m.map(([i, n]) => `<button type="button" class="cb-it${i === hid.value ? " on" : ""}" data-id="${i}">${esc(n)}${i === hid.value ? "<i>✓</i>" : ""}</button>`).join("")
          + (t && !exact ? `<button type="button" class="cb-new" data-new="${esc(t)}">＋ 新增「${esc(t)}」為全新${label}</button>` : "");
        list.hidden = false;
        // 2026-12-03：用「點一下」選（之前按下去就選，想滑清單會誤選）；按下去時不讓游標離開，鍵盤不會先收起來
        list.querySelectorAll("[data-id],[data-new]").forEach(b => { b.onmousedown = (e) => e.preventDefault();
          b.onclick = () => b.dataset.new ? pick("__new:" + b.dataset.new, b.dataset.new, true) : pick(b.dataset.id, b.textContent.replace("✓", "")); });
      };
      const pick = (id, name, isNew) => { hid.value = id; q.value = name; x.hidden = false; list.hidden = true; cb.classList.toggle("isnew", !!isNew); q.blur(); hid.dispatchEvent(new Event("change", { bubbles: true })); cbBack(cb); };
      q.addEventListener("focus", () => { cbMark(cb); q.select(); draw(); clearTimeout(cb._up); cb._up = setTimeout(() => { try { cb.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {} }, 350); });   // 捲到上面，清單才不會被鍵盤擋住
      q.addEventListener("compositionstart", () => comp = true);
      q.addEventListener("compositionend", () => { comp = false; draw(); });
      q.addEventListener("input", () => { if (!comp) draw(); });
      q.addEventListener("blur", () => setTimeout(() => { const t = q.value.trim();   /* 鍵盤收起來清單還在，可以滑、可以點 */ if (!t) { hid.value = ""; x.hidden = true; } else if (!hid.value.startsWith("__new:")) q.value = hid.value ? nameOf(kind, hid.value) : ""; }, 150));
      q.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); const f = list.querySelector(".cb-it,.cb-new"); if (f) f.click(); } });
      x.onclick = () => { hid.value = ""; q.value = ""; x.hidden = true; cb.classList.remove("isnew"); q.focus(); };
    });
  }
  async function comboVal(root, id, kind) {   // 讀出選到的 id；選了「新增」就先建立
    const v = (root.querySelector("#" + id) || {}).value || "";
    if (!v) return null;
    if (v.startsWith("__new:")) { const nid = await store().create(kind, { [TF[kind]]: v.slice(6) }); await loadKind(kind, true); return nid; }
    return v;
  }
  // ---------- 新增：先填最少的，建好就進看板，其他點一下再補 ----------
  const showLoad = () => !String(window.TEAM() || "").trim() || /舞台/.test(window.TEAM());
  // 新增案子：直接建一筆空白的（未命名）進看板，點欄位填；什麼都沒填就離開會自動刪掉
  let openIE = null;
  // 2026-12-03：新增案子直接跳出鍵盤：iPhone 只有在「點一下」的當下才肯開鍵盤，所以先叫出一個看不到的輸入框接住，等案名欄位打開再把游標交過去
  const kbProxy = () => { try { const p = document.createElement("input"); p.className = "kb-proxy"; p.setAttribute("aria-hidden", "true"); p.setAttribute("autocomplete", "off");
    p.style.cssText = "position:absolute;top:" + (window.scrollY + 80) + "px;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0";
    document.body.appendChild(p); p.focus(); setTimeout(() => p.remove(), 8000); } catch (e) {} };
  async function newCaseDirect() {
    kbProxy();
    busy("換景中，請稍候…");
    try {
      const nid = await store().create("cases", { "案名": "", "職位": /^crew$/i.test((T.cfg.role || "").trim()) ? "Crew" : "負責人", "職稱": (T.cfg.role || "").trim(), "Crew 狀態": ["尚未開始"] }, { notes: ["抬頭：", "統編："], table: [] });
      dirty = true; await loadKind("cases", true);
      openIE = "name"; caseBoard(nid);
    } catch (x) { alert("建立失敗：" + ((x && x.message) || x)); list(); }
  }
  async function quickNew(k) {
    if (k === "cases") return newCaseDirect();
    await Promise.all(k === "cases" ? [loadKind("venue"), loadKind("troupe"), loadKind("cases")] : [loadKind(k)]);
    const md = document.createElement("div"); md.className = "mg-modal";
    const field = (lab, html, help) => `<div class="qn-f"><label>${lab}</label>${html}${help ? `<small>${help}</small>` : ""}</div>`;
    const body = k === "cases" ? field("案名／劇名", `<input id="qn_name" placeholder="例如：午後的信" autocomplete="off">`)
      + `<div class="qn-2">${field("進場第一天", `<input id="qn_s" type="date">`)}${field("最後一天", `<input id="qn_e" type="date">`)}</div>`
      + field("劇團", comboHtml("qn_troupe", "troupe", "", "劇團"))
      + field("進場地點", comboHtml("qn_venue", "venue", "", "場館"))
      + (showLoad() ? field("裝車日期", `<input id="qn_l" type="date">`, "沒有裝車就空白") : "")
      : field(TF[k], `<input id="qn_name" placeholder="${k === "crew" ? "例如：王小明" : k === "venue" ? "例如：水源劇場" : "例如：光點劇團"}" autocomplete="off">`, "先填名字就好，其他資料建好後點一下再補。");
    md.innerHTML = `<div class="mg-dlg mg-qn"><div class="mg-dlg-h"><span>新增${K[k]}</span><button type="button" class="mg-x" id="qnX" aria-label="關閉"></button></div>
      <div class="mg-dlg-b">${body}<div class="ie-err" id="qnErr"></div>${k === "cases" ? `<div class="mg-note" style="margin-top:4px">其他像人力需求、缺人、Call Time，建好後在看板上點一下就能填。</div>` : ""}</div>
      <div class="mg-dlg-f"><button type="button" class="ghost" id="qnCancel">取消</button><button type="button" class="pri" id="qnOk">建立</button></div></div>`;
    document.body.appendChild(md); requestAnimationFrame(() => md.classList.add("in"));
    bindCombos(md);
    const nm = md.querySelector("#qn_name"); setTimeout(() => nm.focus(), 250);
    if (k === "cases") md.querySelector("#qn_s").onchange = () => { const e = md.querySelector("#qn_e"); if (!e.value || e.value < md.querySelector("#qn_s").value) e.value = md.querySelector("#qn_s").value; };
    const filled = () => [...md.querySelectorAll("input")].some(i => i.value.trim());
    const close = () => { md.classList.remove("in"); setTimeout(() => md.remove(), 180); };
    const foot = md.querySelector(".mg-dlg-f"), footH = foot.innerHTML;
    const bindFoot = () => {
      md.querySelector("#qnCancel").onclick = () => {
        if (!filled()) return close();
        foot.classList.add("ask");
        foot.innerHTML = `<span class="mg-askt">剛剛填的內容還沒存，要放棄嗎？</span><button type="button" class="ghost" id="qnDiscard">放棄</button><button type="button" class="pri" id="qnKeep">繼續填</button>`;
        md.querySelector("#qnDiscard").onclick = close;
        md.querySelector("#qnKeep").onclick = () => { foot.classList.remove("ask"); foot.innerHTML = footH; bindFoot(); };
      };
      md.querySelector("#qnOk").onclick = go;
    };
    md.querySelector("#qnX").onclick = () => md.querySelector("#qnCancel") ? md.querySelector("#qnCancel").onclick() : close();
    md.onclick = (e) => { if (e.target === md && md.querySelector("#qnCancel")) md.querySelector("#qnCancel").onclick(); };
    const go = async () => {
      const er = md.querySelector("#qnErr"), ok = md.querySelector("#qnOk"); er.textContent = "";
      const name = nm.value.trim(); if (!name) { er.textContent = `請填${k === "cases" ? "案名" : TF[k]}`; nm.focus(); return; }
      let vals = { [TF[k]]: name }, content = null;
      if (k === "cases") {
        const s0 = md.querySelector("#qn_s").value, e0 = md.querySelector("#qn_e").value || s0, l0 = md.querySelector("#qn_l") ? md.querySelector("#qn_l").value : "";
        if (!s0) { er.textContent = "請填進場第一天"; return; }
        ok.disabled = true; ok.textContent = "換景中，請稍候…";
        try {
          const tid = await comboVal(md, "qn_troupe", "troupe"), vid = await comboVal(md, "qn_venue", "venue");
          Object.assign(vals, { "職位": "負責人", "進場日期": { start: s0, end: e0 > s0 ? e0 : null }, "裝車時間": l0 ? { start: l0 } : null, "劇團": tid ? [tid] : [], "進場地點": vid ? [vid] : [], "Crew 狀態": ["尚未開始"] });
          content = { notes: ["抬頭：", "統編："], table: T.callRows(s0, e0, l0).map(x => [x[0], ""]) };
        } catch (x) { ok.disabled = false; ok.textContent = "建立"; er.textContent = "建立失敗：" + ((x && x.message) || x); return; }
      }
      ok.disabled = true; ok.textContent = "換景中，請稍候…";
      try {
        const nid = await store().create(k, vals, content);
        dirty = true; await loadKind(k, true); close();
        if (T.toast) T.toast(`已建立「${name}」，點欄位就能補資料`);
        const r = (data[k] || []).find(x => x.id === nid) || (data[k] || []).find(x => x[TF[k]] === name);
        if (r) edit(k, r.id); else list();
      } catch (x) { ok.disabled = false; ok.textContent = "建立"; er.textContent = "建立失敗：" + ((x && x.message) || x); }
    };
    bindFoot();
  }
  // 場館、劇團：可以選現有的，也可以一鍵新增全新的（只要名字，其他之後再補）
  function relSpec(kind, field, tf, opts, cur, label, caseId) {
    const lab = kind === "venue" ? "場館" : "劇團";
    return {
      editor: () => comboHtml("ie_cb", kind, cur, lab),
      bind: (b) => { bindCombos(b); setTimeout(() => { const q = b.querySelector(".cb-q"); if (q) q.focus(); }, 300); },
      auto: true,   // 2026-12-03：選了（或按新增）就存；__k 讓自動儲存看得出有沒有改（之前只有 DOM，看起來永遠沒改，新增場館存不起來）
      read: (b) => ({ __cb: b, __k: (b.querySelector("#ie_cb") || {}).value || "" }),
      save: async (vals) => { const nid = await comboVal(vals.__cb, "ie_cb", kind); await store().update("cases", caseId, { [field]: nid ? [nid] : [] }); },
    };
  }
  // ---------- 還缺幾人：填需要幾人，照 Call Time 自動算 ----------
  const needOf = (r) => { try { const o = JSON.parse((r && r["需要人數"]) || ""); return o && typeof o === "object" ? o : null; } catch (e) { return null; } };
  const slotsOf = (r) => { try { return JSON.parse((r && r["Crew 時段"]) || "{}") || {}; } catch (e) { return {}; } };
  // 不算進人數的人：自己每一列都不算；代班只在他代班的那一列不算（2026-12-02：之前代班的人在所有列都被扣掉，裝車明明有Call 人還顯示缺人）
  const exclOf = (r) => { const att = T.attOf(r), byKey = {}; att.off.forEach(k => { const s = T.subAt(att, k); if (s && s.name) byKey[k] = [s.name]; }); return { all: [(T.cfg.tdName || "").trim()], byKey }; };
  const NCOL = (k) => (T.NEED_KINDS.find(x => x[0] === k) || [0, 0, "gray"])[2];
  const NEED_HELP = "填這一檔除了你自己以外要幾個人：\n・全程：進場每一天都要在的人\n・裝台、拆台：全程以外另外要找的人（「1帶幾」＝全程＋額外）\n・裝車、卸車：各自算那天總共幾人；這一檔不用就取消勾選\n・排進 Call Time 後自動算還缺幾個，Call 人頁標籤跟著變\n・表格裡還缺的人用紅框 O 補在後面\n・只來部分時段（早、午、晚）的人算 1 人，會提醒你那幾天確認\n・卸車預設跟拆台同一批人；外縣市不同批，再自己改卸車人數";
  // 「還缺」那一欄顯示的標籤（看板、人力需求加減時即時更新共用）
  const needTagsHtml = (stt) => stt.includes("全部完成") ? `<span class="tg nd c-done">全部找齊</span>` : stt.filter(x => /缺/.test(x)).map(x => { const kd = (T.NEED_KINDS.find(n => x.startsWith(n[0])) || [0, 0, "gray"])[2]; return `<span class="tg nd c-${kd}">${esc(x)}</span>`; }).join(" ");   /* 2026-12-03：拿掉「人數尚未確認」 */
  // 部分時段提醒：日期後面加「這天／這幾天」，免得看成人數
  const partDays = (p) => `${p.join("、")} ${p.length > 1 ? "這幾天" : "這天"}`;
  const partSmall = (p) => p.length ? `<small class="nd-ptx">${esc(partDays(p))}有部分時段，請確認</small>` : "";
  const NEED_HELP_DAY = "每一天要幾個人（不含你自己）：\n・每一列就是 Call Time 表格的一天，人數照那天排到的人算\n・那天只有某幾段要人，或早午晚人數不同：切到「某幾段」，早、午、晚分開調，0 就是那段不用人\n・有人只來部分時段：每一段分開算，不同的人可以補不同的洞（實際出缺席照打卡）\n・第一天一定是裝台；之後人數比最少那天多的算裝台，最少的那天開始是彩排 / 演出\n・中間有不用去的日子：空檔前照上面判斷，空檔後都是彩排 / 演出；後面只剩最後一天就是只去拆台\n・每天都缺的算「全程缺」，裝台、拆台多缺的才算裝台缺、拆台缺（一樣多就合成裝拆缺）\n・裝車、卸車這一檔不用就取消勾選";
  // 2026-12-04：「還缺」那一欄的說明照模式換（按天設定的案子之前還在顯示全程＋額外的舊說明）
  const NEED_LACK_DAY = "照每一天要幾個人（不含你自己），自動算還缺幾個：\n・每一列就是 Call Time 表格的一天，照那天排到的人算，Call 人頁標籤跟著變\n・表格裡還缺的人用紅框 O 補在後面\n・每天都缺的算「全程缺」；裝台、拆台那幾天多缺的才算裝台缺、拆台缺（一樣多就合成裝拆缺）\n・只來部分時段（早、午、晚）的人每一段分開算，會提醒你那幾天確認\n・裝車、卸車這一檔不用就取消勾選\n・點右邊的筆改每一天的人數";
  const NDK_COL = { "裝台": "red", "演出": "blue", "拆台": "yellow", "裝車": "olive", "卸車": "tea" };
  const ndStat = (cur, tot, sh, kind) => !tot ? "" : sh ? `<span class="tg nd c-${NDK_COL[kind] || "gray"}">缺 ${sh} 人</span>` : cur > tot ? `<em class="nd-ov">超過</em>` : `<em>找齊</em>`;
  // 2026-12-03：「1帶N」點一下換成「留N人」＝那天你不在（只留 Crew），跟 Call Time 點自己那格的「不在」是同一件事
  let ndOff = new Set(), ndReboard = false;   // ndReboard：改了你在不在，關掉編輯框要重畫 Call Time
  const ndY = (keys, n) => n ? `<button type="button" class="nd-y${keys.split("|").every(k => ndOff.has(k)) ? " off" : ""}" data-td="${esc(keys)}" aria-label="點一下切換你那天在不在">${keys.split("|").every(k => ndOff.has(k)) ? `留${n}人` : `1帶${n}`}</button>` : "";
  const ndStep = (n, attrs) => `<div class="nd-st"${attrs}><button type="button" data-d="-1" aria-label="減少">−</button><b>${n}<small>人</small></b><button type="button" data-d="1" aria-label="增加">＋</button></div>`;
  // 按天設定：每一天一列（中間設定一樣的幾天併成一列，點日期展開）
  function needDayHtml(need, calc, rows, open) {
    const days = need.days || {}, skip = need.skip || [], dr = calc.dayRows || [];
    if (!rows.length) return `<div class="nd-pt">先在基本資料填好進場日期，這裡就會列出每一天。</div>`;
    const kindOf = T.dayKinds(need, rows, T.isDayRow);
    const dRows = rows.filter(r => T.isDayRow(r.a));
    const items = []; rows.forEach((r, i) => { const k = T.ctKey(r.a), info = dr[i] || { kind: "" }, kind = kindOf(r), v = days[k];
      const last = items[items.length - 1], simple = typeof v !== "object";
      const dIdx = dRows.indexOf(r), mid = dIdx > 0 && dIdx < dRows.length - 1;   // 第一天、最後一天（拆台那天）不併
      items.push({ kind, keys: [k], rows: [r], info: [info], v: v === undefined ? 0 : v, simple, mid }); });
    items.forEach(it => { if (it.rows.length > 1) it.kind = kindOf(it.rows[it.rows.length - 1]); });
    // 2026-12-03：左邊日期照 Call Time 表格寫；日期上面加小標（裝台D1、裝台D2、演出、拆台），顏色跟左邊色條一樣
    const setupRows = rows.filter(r => kindOf(r) === "裝台"), dn = (r) => setupRows.indexOf(r) + 1;
    const kt = (it) => { const k = it.kind; if (!k) return ""; const txt = String(it.rows.map(r => r.a).join(""));
      const su = it.rows.filter(r => kindOf(r) === "裝台");
      if (su.length && su.length < it.rows.length) return `<i class="nd-kt">${setupRows.length > 1 ? `裝台D${dn(su[0])}${su.length > 1 ? `–D${dn(su[su.length - 1])}` : ""}` : "裝台"}＋彩排 / 演出</i>`;   // 併在一起的幾天有裝台也有演出
      let t = k === "演出" ? "彩排 / 演出" : k; if (k === "裝台" && setupRows.length > 1) { const a = dn(it.rows[0]), z = dn(it.rows[it.rows.length - 1]); t = a > 0 && z > a ? `裝台D${a}–D${z}` : a > 0 ? `裝台D${a}` : "裝台"; }
      // 2026-12-03：裝車、卸車「要不要」改成小字後面的勾選框（勾＝這一檔要）
      const box = k === "裝車" || k === "卸車" ? `<button type="button" class="nd-tg nd-box${skip.includes(k) ? "" : " on"}" data-sk="${k}" aria-label="這一檔要${k}"></button>` : "";
      return `<i class="nd-kt">${t}${box}</i>`; };
    // 卸車那一列沒有日期：預設跟拆台同一天
    const tdRow = rows.find(r => T.ctKey(r.a) === "拆台"), tdDate = tdRow ? String(tdRow.a).replace(/\s*拆台\s*/g, " ").trim() : "";
    const dtOf = (r0, it) => { const raw = String(r0.a || it.keys[0]); if (it.kind === "卸車" && raw.replace(/\s+/g, "") === "卸車") return tdDate; return kt(it) ? raw.replace(/\s*(裝車|拆台|卸車)\s*/g, " ").trim() : raw; };
    const lab = (it) => { const r0 = it.rows[0], r1 = it.rows[it.rows.length - 1]; return kt(it) + `<span class="nd-dt">${it.rows.length > 1 ? `${esc(r0.a).replace(/\s+/g, "")}–${esc(r1.a).replace(/\s+/g, "")}` : esc(dtOf(r0, it))}${it.rows.length > 1 ? " ▾" : ""}</span>`; };   // 日期一整行不換行
    const KC = { "裝台": "#cf3a32", "演出": "#4a86c5", "拆台": "#c99412", "裝車": "#7a9e2e", "卸車": "#89674a" };
    const wkI = weekBreaks(items.map(it => (it.rows[0] || {}).a));
    const wk1 = (br, h) => br ? h.replace('class="nd-row nd-day', 'class="nd-row nd-day nd-wk') : h;   // 換週：上面空一點，左邊色條斷開
    return items.map((it, ii) => wk1(wkI[ii], (() => {
      const keys = it.keys.join("|"), ld = it.kind === "裝車" || it.kind === "卸車";
      const kc = ` style="--kc:var(--kc-${NDK_COL[it.kind] || "none"})"`;   // 顏色跟缺人標籤一樣（夜間模式也是）
      if (ld && skip.includes(it.kind)) return `<div class="nd-row nd-day off" data-keys="${esc(keys)}"${kc}><span class="nd-k nd-dk">${lab(it)}</span><span class="nd-offt">這一檔不用${it.kind}</span></div>`;
      const cur = it.info.reduce((a, x) => Math.max(a, x.cur || 0), 0), sh = it.info.reduce((a, x) => Math.max(a, x.short || 0), 0);
      const sw = `<span class="nd-sw"><button type="button" class="nd-segt${it.simple ? " on" : ""}" data-keys="${esc(keys)}" data-to="all">整天</button><button type="button" class="nd-segt${it.simple ? "" : " on"}" data-keys="${esc(keys)}" data-to="seg">某幾段</button></span>`;
      const head = `<span class="nd-k nd-dk" data-open="${esc(it.keys[0])}">${lab(it)}${ld || it.kind === "拆台" ? "" : sw}</span>`;
      if (it.simple) return `<div class="nd-row nd-day" data-keys="${esc(keys)}"${kc}>${head}${ndStep(it.v === undefined || it.v === null ? "–" : +it.v, "")}${ndY(keys, +it.v || 0)}<span class="nd-s">${ndStat(cur, +it.v || 0, sh, it.kind)}</span></div>`;
      // 只來某幾段：一個人數＋勾哪幾段要人（例如第四天只有早午）；每一段都要湊滿這個人數
      // 2026-12-03：早、午、晚每一段都可以自己調人數（0＝那段不用人）；上面的人數＝三段一起加減
      const n = T.dayTot(it.v);
      // 2026-12-03：分段時拿掉上面的大按鈕，只調下面三段；缺人看缺最多的那一段
      return `<div class="nd-row nd-day nd-segd" data-keys="${esc(keys)}"${kc}>${head}<div class="nd-segs nd-segv" data-keys="${esc(keys)}">${T.DAY_SEG.map(x => { const c = +(it.v[x] || 0); return `<span class="nd-sgn${c ? "" : " zero"}" data-s="${x}"><em>${x}</em><button type="button" data-d="-1" aria-label="${x}減少">−</button><b>${c}</b><button type="button" data-d="1" aria-label="${x}增加">＋</button></span>`; }).join("")}</div>${ndY(keys, n)}<span class="nd-s">${ndStat(cur, n, sh, it.kind)}</span></div>`;   // 早午晚直的三行，放在原本大按鈕的位置
    })())).join("");
  }
  function needAutoHtml(need, calc, stt, rows, open) {
    const skip = need.skip || [], day = need.mode === "day";
    const sw = "";   // 2026-12-03：拿掉「按類型設定」，只用按天設定
    if (day) return sw + `<div class="nd-h">每天要幾個人（不含你自己）</div>` + needDayHtml(need, calc, rows || [], open || new Set())
      + (calc.partial.length ? `<div class="nd-pt">${esc(partDays(calc.partial))}有人只來部分時段（算 1 人），請自己確認</div>` : "")
      + (T.NEED_TAGK.some(k => calc.short[k] > 0) ? "" : `<div class="mg-tagrow"><span>其他</span><div><button type="button" class="mg-tag c-default ${stt.includes("全部完成") ? "on" : ""}" data-tag="全部完成">全部找齊</button></div></div>`);   // 還缺人就整列不出現
    return sw + `<div class="nd-h">需要幾個人（不含你自己）</div>` + T.NEED_AUTO.map(k => { const n = +(need[k] || 0), s = calc.short[k], ld = k === "裝車" || k === "卸車";
      if (ld && skip.includes(k)) return `<div class="nd-row off" data-k="${k}"><span class="nd-k">${k}</span><span class="nd-offt">這一檔不用${k}</span><button type="button" class="nd-tg" data-sk="${k}">要${k}</button></div>`;
      return `<div class="nd-row" data-k="${k}"><span class="nd-k">${k === "裝台" || k === "拆台" ? k + "額外多" : k}${ld ? `<button type="button" class="nd-tg sm" data-sk="${k}">不用</button>` : ""}</span><div class="nd-st"><button type="button" data-d="-1" aria-label="減少">−</button><b>${n}<small>人</small></b><button type="button" data-d="1" aria-label="增加">＋</button></div>${(() => { const t = k === "全程" || k === "裝車" || k === "卸車" ? n : (+(need["全程"] || 0)) + n; return t ? `<span class="nd-y">1帶${t}</span>` : ""; })()}<span class="nd-s">${k === "卸車" && n && calc.linked ? `<em>同拆台那批人</em>` : n ? (s ? `<span class="tg nd c-${NCOL(k)}">缺 ${s} 人</span>` : ((calc.have[k] || 0) > n ? `<em class="nd-ov">人數超過</em>` : `<em>找齊</em>`)) : ""}</span></div>`; }).join("")
      + (calc.partial.length ? `<div class="nd-pt">${esc(partDays(calc.partial))}有人只來部分時段（算 1 人），請自己確認</div>` : "")
      + `<div class="mg-tagrow"><span>其他</span><div>${T.NEED_AUTO.some(k => calc.short[k] > 0) ? "" : `<button type="button" class="mg-tag c-default ${stt.includes("全部完成") ? "on" : ""}" data-tag="全部完成">全部找齊</button>`}</div></div>`;
  }
  // ctx：{ need, rows(), slots, plan(), excl, stt }
  function bindNeedAuto(root, ctx) {
    const need = {}; T.NEED_AUTO.forEach(k => { need[k] = +((ctx.need || {})[k] || 0); });
    const skip0 = Array.isArray((ctx.need || {}).skip) ? ctx.need.skip.slice() : [];
    Object.defineProperty(need, "skip", { value: skip0, enumerable: false, writable: true });
    // 按天設定（2026-12-02）：mode、days 也跟著存
    Object.defineProperty(need, "mode", { value: (ctx.need || {}).mode || "", enumerable: false, writable: true });
    Object.defineProperty(need, "days", { value: JSON.parse(JSON.stringify((ctx.need || {}).days || {})), enumerable: false, writable: true });
    const open = new Set();
    // 2026-12-03：裝車／卸車按「不用」會先從表格拿掉；再按回「要」時，這裡先把那一列補回來（不然會直接消失）
    const rowsOf = () => { const rs = (ctx.rows() || []).slice(); if (!ctx.extra) return rs;
      ["裝車", "卸車"].forEach(k => { if (rs.some(q => T.ctKey(q.a) === k)) return;   /* 「不用」的也列出來（灰的），才能再勾回來 */ const x = ctx.extra(k); if (x) k === "裝車" ? rs.unshift(x) : rs.push(x); }); return rs; };
    // 第一次切到按天：照現在的全程／額外人數幫每一天先填好
    const fillDays = () => { const rows = rowsOf() || [], isD = (a) => /^\s*\d{1,2}\s*\/\s*\d{1,2}/.test(a || "") && !/裝車|卸車|拆台/.test(a || ""), m = String(ctx.plan() || "").match(/裝台?([0-9一二三四五六七]+)天/), sd = m ? (parseInt(m[1], 10) || "一二三四五六七".indexOf(m[1]) + 1 || 1) : 1; let di = 0;
      rows.forEach(r => { const k = T.ctKey(r.a); if (k in need.days) return; let n;
        if (k === "裝車" || k === "卸車") n = need[k] || 0; else if (k === "拆台") n = (need["全程"] || 0) + (need["拆台"] || 0); else if (isD(r.a)) { n = (need["全程"] || 0) + (di < sd ? (need["裝台"] || 0) : 0); di++; }
        if (n) need.days[k] = n; }); };   // 2026-12-03：算出來是 0 的不填，顯示「–」
    if (need.mode !== "day") { need.mode = "day"; fillDays(); }   // 舊的按類型設定：打開時換算成每一天
    ndOff = new Set(ctx.att ? ctx.att().off.filter(k => { const a = ctx.att(); return !T.subAt(a, k); }) : []);
    const full = () => { const o = Object.assign({}, need); if (need.skip.length) o.skip = need.skip; if (need.mode) o.mode = need.mode; if (Object.keys(need.days).length) o.days = need.days; return o; };
    const other = () => [...root.querySelectorAll(".mg-tag.on")].map(t => t.dataset.tag);
    const draw = (stt) => {
      const calc = T.needCalc(need, rowsOf(), ctx.slots, ctx.plan(), ctx.excl);
      root.innerHTML = needAutoHtml(need, calc, stt, rowsOf() || [], open); hook();
      // 2026-12-02：加減人數時，上面「還缺」那一欄也跟著變
      const ed = root.closest(".ie-ed"), kv = ed && ed.previousElementSibling, b = kv && kv.dataset.ie === "need" ? kv.querySelector(":scope > b") : null;
      if (b) { const nx = T.needTags(other(), calc.short, need), done = nx.includes("全部完成"); b.innerHTML = (needTagsHtml(nx) || `<span style="color:var(--muted)">不缺人</span>`) + (!done ? partSmall(calc.partial) : ""); }
    };
    const hook = () => {
      root.querySelectorAll(".nd-mode button").forEach(b => b.onclick = () => { const m = b.dataset.m === "day" ? "day" : ""; if (m === need.mode) return; need.mode = m; if (m) fillDays(); if (T.haptic) T.haptic(); draw(other()); });
      if (need.mode === "day") {
        root.querySelectorAll(".nd-day .nd-st button").forEach(b => b.onclick = () => { const row = b.closest(".nd-row"), keys = row.dataset.keys.split("|"), d = +b.dataset.d;
          keys.forEach(k => { const v = need.days[k]; if (typeof v === "object" && v) { const on = T.DAY_SEG.filter(x => +(v[x] || 0) > 0), o = {};
            T.DAY_SEG.forEach(x => { o[x] = on.length ? (on.includes(x) ? Math.max(d < 0 ? 1 : 0, Math.min(30, (+v[x] || 0) + d)) : 0) : Math.max(0, d); });   // 有要人的那幾段一起加減（減到 1 為止，要 0 就單獨調那一段）
            need.days[k] = o; } else if (v === undefined || v === null) { if (d > 0) need.days[k] = 1; } else need.days[k] = Math.max(0, Math.min(30, (+v || 0) + d)); });   // 還沒填（–）：按＋從 1 開始
          if (T.haptic) T.haptic(); draw(other()); });
        root.querySelectorAll(".nd-y[data-td]").forEach(b => b.onclick = async (e) => { e.stopPropagation(); if (!ctx.setOff) return; const keys = b.dataset.td.split("|"), off = !keys.every(k => ndOff.has(k));
          keys.forEach(k => off ? ndOff.add(k) : ndOff.delete(k)); if (T.haptic) T.haptic(); draw(other()); try { await ctx.setOff(keys, off); } catch (x) { if (T.toast) T.toast("沒有存成功"); } });
        root.querySelectorAll('.nd-sgn button').forEach(b => b.onclick = () => { const keys = b.closest(".nd-segs").dataset.keys.split("|"), x = b.closest(".nd-sgn").dataset.s, d = +b.dataset.d;
          keys.forEach(k => { const v = need.days[k]; if (typeof v !== "object" || !v) return; need.days[k] = Object.assign({}, v, { [x]: Math.max(0, Math.min(30, (+v[x] || 0) + d)) }); });
          if (T.haptic) T.haptic(); draw(other()); });
        root.querySelectorAll(".nd-segt").forEach(b => b.onclick = (e) => { e.stopPropagation(); if (b.classList.contains("on")) return; b.dataset.keys.split("|").forEach(k => { const v = need.days[k]; need.days[k] = typeof v === "object" && v ? T.dayTot(v) : { "早": +v || 0, "午": +v || 0, "晚": +v || 0 }; open.add(k); }); if (T.haptic) T.haptic(); draw(other()); });
        root.querySelectorAll(".nd-tg").forEach(b => b.onclick = () => { const k = b.dataset.sk; if (need.skip.includes(k)) need.skip = need.skip.filter(x => x !== k); else { need.skip = need.skip.concat(k);   /* 人數留著，再勾回來還在 */ } if (T.haptic) T.haptic(); draw(other()); });
        bindNeed(root); return;
      }
      root.querySelectorAll(".nd-st button").forEach(b => b.onclick = () => { const k = b.closest(".nd-row").dataset.k; const tdn = need["全程"] + need["拆台"]; need[k] = Math.max(0, Math.min(30, need[k] + +b.dataset.d)); if ((k === "全程" || k === "拆台") && need["卸車"] === tdn) need["卸車"] = need["全程"] + need["拆台"];   /* 卸車預設跟拆台同一批人 */ if (T.haptic) T.haptic(); draw(other()); });
      // 裝車、卸車：這一檔要不要（不用＝表格不會有那一列，我自己也不會在）
      root.querySelectorAll(".nd-tg").forEach(b => b.onclick = () => { const k = b.dataset.sk; if (need.skip.includes(k)) need.skip = need.skip.filter(x => x !== k); else { need.skip = need.skip.concat(k); need[k] = 0; } if (T.haptic) T.haptic(); draw(other()); });
      bindNeed(root); };
    root._read = () => { const calc = T.needCalc(need, rowsOf(), ctx.slots, ctx.plan(), ctx.excl); return { "需要人數": T.needWithGap(full(), calc), "Crew 狀態": T.needTags(other(), calc.short, need) }; };
    root._reset = () => { T.NEED_AUTO.forEach(k => { need[k] = 0; }); need.days = {}; if (need.mode === "day") fillDays(); draw([]); };
    draw(ctx.stt || []);
  }
  // 好看一點的確認視窗
  function askSure(title, body, ok) {
    return new Promise(res => {
      const cf = document.createElement("div"); cf.className = "mg-cfm";
      cf.innerHTML = `<div class="mg-cfc" role="dialog"><b>${esc(title)}</b><p>${esc(body)}</p><div class="mg-cfb"><button type="button" data-k="no">先不要</button><button type="button" data-k="yes" class="pri">${esc(ok)}</button></div></div>`;
      document.body.appendChild(cf); requestAnimationFrame(() => cf.classList.add("show"));
      const close = (v) => { if (T.haptic) T.haptic(); cf.classList.remove("show"); setTimeout(() => cf.remove(), 200); res(v); };
      cf.onclick = (e) => { const b = e.target.closest("[data-k]"); if (b) close(b.dataset.k === "yes"); else if (e.target === cf) close(false); };
    });
  }
  // 本來還缺、現在排齊了：先問一次要不要標「全部找齊」
  async function maybeDone(r, prev, next, need) {
    const gap = (t) => (t || []).some(x => /缺\d+$/.test(x));
    const tot = Object.values(need || {}).reduce((a, b) => a + (+b || 0), 0);
    if (!gap(prev) || gap(next) || !tot || next.includes("全部完成")) return false;
    if (!await askSure("人都排齊了", `「${r["案名"] || ""}」需要的人都排進 Call Time 了，要標成「全部找齊」嗎？標了之後Call 人頁就不會再出現這一檔。`, "標成找齊了")) return false;
    await store().update("cases", r.id, { "Crew 狀態": ["全部完成"].concat(next.filter(t => t !== "全部完成" && t !== "尚未開始")) }); dirty = true;
    return true;
  }
  // Call Time 改了之後重算（看板、Call 人頁、Call 時都會呼叫）
  async function needSync(id) {
    try {
      await loadKind("cases", true);
      const hx = (s) => String(s || "").replace(/-/g, "").toLowerCase();
      const r = (data.cases || []).find(x => x.id === id || hx(x.id) === hx(id)); if (!r) return;
      const stt = r["Crew 狀態"] || [], rows = (await readCT(r)).rows, sl = slotsOf(r), ex = exclOf(r);
      let need = needOf(r), mig = false;
      if (!need) { need = T.needMigrate(stt, T.needCalc({}, rows, sl, r["人力分配"], ex).have); if (!need) return; mig = true; }
      const calc = T.needCalc(need, rows, sl, r["人力分配"], ex), next = T.needTags(stt, calc.short, need);
      const patch = {}; { const nj = T.needWithGap(need, calc); if (mig || nj !== (r["需要人數"] || "")) patch["需要人數"] = nj; }
      if (JSON.stringify(next) !== JSON.stringify(stt)) patch["Crew 狀態"] = next;
      if (Object.keys(patch).length) { await store().update("cases", r.id, patch); dirty = true; }
      await maybeDone(r, stt, next, need);
      await loadKind("cases", true);
    } catch (e) { console.warn("還缺幾人沒算成功", e); }
  }
  T.needSync = needSync;
  // 2026-12-02：規則改過（只來部分時段的人算 1 人）→ 還沒結束的案子，存著的「還缺」標籤照現在的規則重算一次（每次打開 App 一次）
  let healed = false;
  async function healNeed() {
    if (healed || T.cfg.mode !== "google") return; healed = true;
    try { await loadKind("cases"); } catch (e) { healed = false; return; }
    const today = new Date().toISOString().slice(0, 10); let n = 0;
    for (const r of (data.cases || []).slice()) {
      try {
        const need = needOf(r), end = ((r["進場日期"] || {}).end || (r["進場日期"] || {}).start || "");
        if (!need || r["封存"] || (end && end < today)) continue;
        const stt = r["Crew 狀態"] || [], calc = T.needCalc(need, (await readCT(r)).rows, slotsOf(r), r["人力分配"], exclOf(r)), next = T.needTags(stt, calc.short, need);
        const nj = T.needWithGap(need, calc), p2 = {}; if (JSON.stringify(next) !== JSON.stringify(stt)) p2["Crew 狀態"] = next; if (nj !== (r["需要人數"] || "")) p2["需要人數"] = nj;
        if (Object.keys(p2).length) { await store().update("cases", r.id, p2); Object.assign(r, p2); n++; }
      } catch (e) { console.warn("還缺標籤重算失敗", e); }
    }
    if (n) { dirty = true; await loadKind("cases", true); if (T.refreshNow) T.refreshNow(); }   // Call 人頁也跟著換成新標籤
  }
  // 打開 App 就重算一次（不用先進「我的案子」）
  document.addEventListener("DOMContentLoaded", () => setTimeout(() => { if (T.cfg && T.cfg.named && T.cfg.mode === "google") healNeed().catch(() => {}); }, 4000));
  // 還缺幾人：同一列（全程、裝拆…）只能選一個；「全部找齊」選了，上面的缺人就清掉、不能選；「人數尚未確認」不受影響
  function bindNeed(root) {
    const btns = [...root.querySelectorAll(".mg-tag")], done = btns.find(b => b.dataset.tag === "全部完成");
    const sync = () => { const on = !!(done && done.classList.contains("on")); btns.forEach(b => { if (!/缺/.test(b.dataset.tag)) return; if (on) b.classList.remove("on"); b.classList.toggle("dis", on); b.disabled = on; }); };
    btns.forEach(b => b.onclick = () => {
      const was = b.classList.contains("on");
      if (/缺/.test(b.dataset.tag) && !was) b.closest(".mg-tagrow").querySelectorAll(".mg-tag.on").forEach(x => x.classList.remove("on"));
      b.classList.toggle("on", !was); sync();
    });
    sync();
  }
  function needEditor(stt) {
    return T.NEED_KINDS.map(([kd, max, color]) => `<div class="mg-tagrow"><span>${kd}</span><div>${Array.from({ length: Math.min(max, 6) }, (_, n) => `${kd}缺${n + 1}`).map(t => `<button type="button" class="mg-tag c-${color} ${stt.includes(t) ? "on" : ""}" data-tag="${t}">${t}</button>`).join("")}</div></div>`).join("")
      + `<div class="mg-tagrow"><span>其他</span><div><button type="button" class="mg-tag c-default ${stt.includes("全部完成") ? "on" : ""}" data-tag="全部完成">全部找齊</button></div></div>`;
  }
  async function caseBoard(id) {
    reBoard = () => caseBoard(id);
    const old = ov.querySelector(".mg-add"); if (old) old.remove();
    const r = (data.cases || []).find(x => x.id === id);
    if (!r) return list();
    const keep = keepScroll, sy = $("mgScroll") ? $("mgScroll").scrollTop : 0; keepScroll = false;
    if (!keep) busy("換景中，請稍候…");
    await Promise.all([loadKind("venue"), loadKind("troupe"), loadKind("crew")]);
    const canDup = !!(T.cfg.mode === "google" && T.isOwner && await T.isOwner());   // 複製案子：目前只開給冠佑
    if (!keep || !ct) await loadCT(r, false);
    const tr = (data.troupe || []).find(x => x.id === (r["劇團"] || [])[0]) || null;
    const vn = (r["進場地點"] || []).map(x => nameOf("venue", x)).filter(Boolean).join("、");
    const d = r["進場日期"] || {}, ld = r["裝車時間"] || {}, stt = r["Crew 狀態"] || [];
    const known = new Set(crewNames());
    const memo = (() => { try { return JSON.parse(r["Crew 備註"] || "{}") || {}; } catch (e) { return {}; } })();
    // 只來某幾段：{ 名字: { 列（T.ctKey）: "早午" } }，全天的不記
    const slots = (() => { try { return JSON.parse(r["Crew 時段"] || "{}") || {}; } catch (e) { return {}; } })();
    const att = T.attOf(r), ME = (T.cfg.tdName || "").trim() || "我";
    const isCrew = r["職位"] === "Crew", LT = (window.ROLE && !/^crew$/i.test(window.ROLE()) ? window.ROLE() : "TD");
    const myseg = (() => { try { return (JSON.parse(r["我的出席"] || "{}") || {}).segs || {}; } catch (e) { return {}; } })();   // 2026-12-03：我只來部分時段（早午晚）
    const meChip = (a) => { const k = T.ctKey(a), s = T.subAt(att, k); return s ? (s.name ? `<span class="mg-nm me sub" data-me="1"><small>代班</small>${esc(s.name)}</span>` : s.tbd ? `<span class="mg-nm me sub tbd" data-me="1"><small>代班</small>還沒找到</span>` : `<span class="mg-nm me off" data-me="1">${esc(ME)}<small>不在</small></span>`) : `<span class="mg-nm me" data-me="1">${esc(ME)}${myseg[k] ? `<small>${esc(myseg[k])}</small>` : ""}</span>`; };
    const ttl = tr ? `${tr["劇團名稱"]}《${r["案名"]}》` : r["案名"] || "（未命名）";
    const blank = (x) => x && !String(x["案名"] || "").trim() && !(x["進場日期"] || {}).start && !(x["進場地點"] || []).length && !(x["劇團"] || []).length && !String(x["人力分配"] || "").trim();
    head(ttl, async () => {
      const cur = (data.cases || []).find(x => x.id === id);
      if (blank(cur)) { try { await store().remove("cases", id); dirty = true; await loadKind("cases", true); } catch (e) {} }
      if (backTo) { const b = backTo; backTo = null; T.showTab(b); } else list();
    });
    if (!blank(r)) rememberRecent(id, ttl);
    IE = {};
    const vOpts = (data.venue || []).map(x => [x.id, x["場館名稱"] || "（未命名）"]).sort((a, b) => a[1].localeCompare(b[1], "zh-Hant"));
    const tOpts = (data.troupe || []).map(x => [x.id, x["劇團名稱"] || "（未命名）"]).sort((a, b) => a[1].localeCompare(b[1], "zh-Hant"));
    const v = (box, sel) => box.querySelector(sel).value.trim();
    // 還缺幾人：有填「需要人數」就照 Call Time 自動算；舊案子先用目前的標籤推回去
    // 2026-12-02：新案子（還沒設過、也沒有舊的缺人標籤）預設「按天設定」
    const need0 = needOf(r) || (!stt.some(t => /缺\d+$/.test(t)) ? { mode: "day" } : null) || (ct.err ? null : T.needMigrate(stt, T.needCalc({}, ct.rows, slots, r["人力分配"], exclOf(r)).have)) || {};
    const needCalc0 = ct.err ? { partial: [] } : T.needCalc(need0, ct.rows, slots, r["人力分配"], exclOf(r));
    // 2026-12-02：存著的「還缺」標籤是舊規則算的（例如只來部分時段的人還沒算進去）→ 照現在的規則重算、順手存回去，跟下面每一列的缺人數一致
    if (!ct.err && needOf(r) && true) { const nx = T.needTags(stt, needCalc0.short, need0), nj = T.needWithGap(need0, needCalc0);
      if (nj !== (r["需要人數"] || "") && JSON.stringify(nx) === JSON.stringify(stt)) store().update("cases", id, { "需要人數": nj }).then(() => { r["需要人數"] = nj; }).catch(() => {});   // 還缺哪幾天（複製訊息用）
      if (JSON.stringify(nx) !== JSON.stringify(stt)) { if (nj !== (r["需要人數"] || "")) store().update("cases", id, { "需要人數": nj }).catch(() => {}); const was = stt.slice(); stt.splice(0, stt.length, ...nx); store().update("cases", id, { "Crew 狀態": nx }).then(() => { dirty = true; return maybeDone(r, was, nx, need0); }).then(() => loadKind("cases", true)).catch(e => console.warn("還缺標籤沒更新", e)); } }
    const needShow = !needOf(r) && !stt.some(x => /缺\d+$/.test(x)) && !stt.includes("全部完成") && !ct.err ? `<span style="color:var(--muted)">還沒填需要幾人</span>` : needTagsHtml(stt);
    // 日期改了：Call Time 表格照新日期重排，已經排好的人留著
    const offDays = T.offOf(r);
    const saveDates = async (x) => {
      const nd = Object.assign({ "進場日期": r["進場日期"], "裝車時間": r["裝車時間"], "略過日期": r["略過日期"] }, x), dd = nd["進場日期"] || {}, ll = nd["裝車時間"] || {};
      if (dd.start && !ct.err) {   // 改成「這幾天不去」：那幾天如果已經 Call 了人，先確認，沒同意就什麼都不動
        const off0 = "略過日期" in nd ? T.offOf(nd) : T.offOf(r), offK0 = new Set(off0.map(o => T.ctKey(`${+o.slice(5, 7)}/${+o.slice(8, 10)}`)));
        const hit = ct.rows.filter(q => q.b && offK0.has(T.ctKey(q.a)));
        if (hit.length && !(await confirmCall(hit))) throw cancelErr();
      }
      await store().update("cases", id, x);
      if (!dd.start || ct.err || (ct.mode !== "google" && T.cfg.mode !== "google")) return;
      const lab = T.ctKey, keep = {};
      ct.rows.forEach(q => { if (q.b) keep[lab(q.a)] = q.b; });
      const off = "略過日期" in nd ? T.offOf(nd) : T.offOf(r);
      const rows = T.callRows(dd.start, dd.end || dd.start, ll.start, (needOf(r) || {}).skip, off).map(q => ({ key: "", a: q[0], b: keep[lab(q[0])] || "" }));
      const have = new Set(rows.map(q => lab(q.a)));
      const offK = new Set(off.map(o => lab(`${+o.slice(5, 7)}/${+o.slice(8, 10)}`)));
      ct.rows.forEach(q => { if (q.b && !have.has(lab(q.a)) && !offK.has(lab(q.a))) rows.push(q); });   // 不在新日期裡、但已經排了人的列：留著（自訂不去的那幾天直接拿掉）
      const d0 = r["進場日期"] || {};
      const before = d0.start ? T.callRows(d0.start, d0.end || d0.start, (r["裝車時間"] || {}).start, (needOf(r) || {}).skip, T.offOf(r)).map(q => ({ a: q[0] })) : [];
      const moved = T.needShift(needOf(r), before, T.callRows(dd.start, dd.end || dd.start, ll.start, (needOf(r) || {}).skip, off).map(q => ({ a: q[0] })));
      if (moved) { const nj = JSON.stringify(moved); await store().update("cases", id, { "需要人數": nj }); r["需要人數"] = nj; }
      ct.rows = rows; await saveCT(id, "改進場日期"); await needSync(id);
      if (moved && T.toast) T.toast("人力需求跟著新日期調整了，看一下對不對");
    };
    const loadMain = !!ld.start || !!r["裝車地點"];
    const lt = String(r["裝車時刻"] || "");   // 裝車幾點（可以從日曆改）
    // 2026-12-03：「前一天裝車」放到基本資料（第一天早上裝車的不用填，算第一天的工作）
    const prevDay = (() => { if (!d.start) return ""; const x = new Date(d.start + "T00:00:00"); x.setDate(x.getDate() - 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; })();
    // 2026-12-03：前一天裝車改成勾選，日期自己算（進場日期的前一天）
    const ldOn = !!ld.start && ld.start !== d.start;
    const loadRow = ieRow("load", "提早裝車", `<span class="mg-tag nd-chk${ldOn ? " on" : ""}"><i></i>${ldOn ? esc(md(ld.start)) + (ld.start !== prevDay ? "（不是進場前一天，點一下改回前一天）" : "") : `<span style="color:var(--muted);font-weight:500">${prevDay ? esc(md(prevDay)) + " 要裝車就勾" : "先填進場日期"}</span>`}</span>`, { toggle: async () => { if (!prevDay) throw new Error("先填進場日期"); const on = ldOn && ld.start === prevDay;
      if (!on) { const nd = needOf(r); if (nd && Array.isArray(nd.skip) && nd.skip.includes("裝車")) { nd.skip = nd.skip.filter(k => k !== "裝車"); const nj = JSON.stringify(nd); await store().update("cases", id, { "需要人數": nj }); r["需要人數"] = nj; } }   // 2026-12-03：勾提早裝車＝要裝車，人力需求裡之前選「不用裝車」的取消
      await saveDates(on ? { "裝車時間": null, "裝車時刻": "" } : { "裝車時間": { start: prevDay } }); } });
    // 勾了前一天裝車：底下多一格只填時間跟地點（日期已經自動算好）
    const loadRow2 = ldOn ? ieRow("loadt", "裝車時間", lt ? esc(lt) : "", { editor: () => `<label>幾點（可以空白）${ieIn("ie_lt", lt, "", "time")}</label>`, read: (b) => ({ "裝車時刻": v(b, "#ie_lt") }) })
      + ieRow("loadp", "裝車地點", r["裝車地點"] ? esc(r["裝車地點"]) : "", { editor: () => `<label>裝車地點${ieIn("ie_lp", r["裝車地點"], "沒有就空白")}</label>`, read: (b) => ({ "裝車地點": v(b, "#ie_lp") }) }) : "";   // 勾了提早裝車才出現；時間、地點分開
    const subRow = ieRow("sub", `代班${T.help("這一檔你自己不帶、請別人代你當技術頭時才填，填代班的人名字。時段表和明細會用他的名字。一般不用填。")}`, r["負責人姓名"] ? esc(r["負責人姓名"]) : "", { editor: () => ieIn("ie_v", r["負責人姓名"], "這一檔請誰代班？沒有就空白"), read: (b) => ({ "負責人姓名": v(b, "#ie_v") || null }) });
    const tourRow = ieRow("tour", `巡演${T.help("同一次巡演的每一站（每個案子）填一樣的名稱，例如「2026午後的信」，結案時可以把各站合併成一張時段表。不是巡演就空白。")}`, r["巡演"] ? esc(r["巡演"]) : "", { editor: () => ieIn("ie_v", r["巡演"], "例如：2026午後的信；不是巡演就空白"), read: (b) => ({ "巡演": v(b, "#ie_v") || null }) });
    // 基本資料只留職位、案名、進場日期、進場地點；其他收在下面（標題列出已經填了什麼）
    const moreLbl = isCrew ? "提早裝車、Call你的人" : "提早裝車、劇團、抬頭統編";   // 2026-12-03：Crew 的案子不用劇團、抬頭統編   // 2026-12-03：巡演改到結案的時段表上面勾「合併」
    let h = `<div class="mg-h" style="margin-top:4px">基本資料</div><div class="mg-card mg-kvs">
        ${ieRow("role", `職位${T.help("這一檔你的職稱，例如 TD、ME、PA、SM、服管、燈光設計，想填什麼都可以，填過的下次會出現在選單裡。\n只是文字顯示：用在案子卡片上，不影響其他功能。設定裡的職稱只是預設，每一檔可以不一樣，以這裡填的為主。\n唯一的例外：填「Crew」，代表你是被 Call 去幫忙的人，看板只留你自己的出席表，不會出現在「Call 人」，結案只有你自己的時段明細。")}`, esc(titleOf(r)), titleSpec(r, id))}
        ${ieRow("name", "案名", esc(r["案名"] || ""), { editor: () => ieIn("ie_v", r["案名"], "案名／劇名"), read: (b) => { const x = v(b, "#ie_v"); if (!x) throw new Error("請填案名"); return { "案名": x }; } })}
        ${ieRow("date", "進場日期", d.start ? esc(md(d.start) + (d.end && d.end !== d.start ? " – " + md(d.end) : "")) + (offDays.length ? `<small class="cal-offn">中間 ${offDays.length} 天不用去</small>` : "") : "", { editor: () => calHtml(), bind: (b) => calBind(b, d.start, d.end || d.start, offDays), read: (b) => calRead(b), save: (x) => { if (ldOn && ld.start === prevDay) { const p = new Date(x["進場日期"].start + "T00:00:00"); p.setDate(p.getDate() - 1); x = Object.assign({}, x, { "裝車時間": { start: `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, "0")}-${String(p.getDate()).padStart(2, "0")}` } }); } return saveDates(x); } })}   <!-- 2026-12-03：日曆點頭尾；可以自訂中間哪幾天不用去。有勾提早裝車：進場日期改了，裝車日期跟著移 -->
        ${ieRow("venue", "進場地點", esc(vn), relSpec("venue", "進場地點", "場館名稱", vOpts, (r["進場地點"] || [])[0], "進場地點", id))}
        <details class="mg-more" data-cid="${id}" ${moreOpenId === id ? "open" : ""}><summary>${moreLbl}<small>需要再打開</small></summary>
          ${loadRow}${loadRow2}
          ${isCrew ? ieRow("lead", `Call你的人${T.help("這一檔 Call 你來幫忙的人（通常是那組的 TD、ME、PA、SM、服管），會顯示在你的時段明細截圖上，方便對帳。")}`, r["找我的人"] ? esc(r["找我的人"]) : "", { editor: () => ieIn("ie_v", r["找我的人"], (T.cfg.lead ? "沒填就用設定裡的：" + T.cfg.lead : "例如：王大明")), read: (b) => ({ "找我的人": v(b, "#ie_v") }) }) : ""}
          ${isCrew ? "" : ieRow("troupe", `劇團${T.help("劇團名稱會放在「訊息複製」的案名前面，例如：光點劇團《午後的信》。抬頭、統編也是跟著劇團存。")}`, tr ? esc(tr["劇團名稱"]) : "", relSpec("troupe", "劇團", "劇團名稱", tOpts, (r["劇團"] || [])[0], "劇團", id))}
          ${isCrew ? "" : tr ? ieRow("tt", "抬頭", tr["抬頭"] ? esc(tr["抬頭"]) : "", { editor: () => ieIn("ie_v", tr["抬頭"], "存在劇團資料裡"), read: (b) => ({ "抬頭": v(b, "#ie_v") }), save: async (x) => { await store().update("troupe", tr.id, x); await loadKind("troupe", true); } }) : ""}
          ${isCrew ? "" : tr ? ieRow("tn", "統編", tr["統編"] ? esc(tr["統編"]) : "", { editor: () => ieIn("ie_v", tr["統編"], "8 碼數字"), read: (b) => ({ "統編": v(b, "#ie_v") }), save: async (x) => { await store().update("troupe", tr.id, x); await loadKind("troupe", true); } }) : ""}
             <!-- 2026-12-03：代班改在 Call Time 表格點自己那格設定 -->
        </details>
      </div>
      ${isCrew ? "" : `<div class="mg-h">人力需求${T.help("這裡可以填寫這檔案子需要的人力需求")}</div><div class="mg-card mg-kvs">
        ${ieRow("plan", `筆記${T.help("給自己看的文字描述，先把製作組或舞監給的人力需求打在這邊\n可以用「1帶幾」的方式填寫，例如「全程1帶2，裝2天+拆台1帶6」")}`, r["人力分配"] ? esc(r["人力分配"]).replace(/\n/g, "<br>") : "", { editor: () => `<textarea id="ie_v" rows="3" placeholder="例如：全程1帶2，裝2天+拆台1帶6">${esc(r["人力分配"] || "")}</textarea>`, read: (b) => ({ "人力分配": b.querySelector("#ie_v").value.trim() }) })}
        ${ct.err ? ieRow("need", `每天人數${T.help("這裡的日期是從進場日期自動代入的\n如果不需要裝車、卸車，可以取消勾選\n依照需求填寫每天的人數（不含你自己）\n如果有幾天只來部分時段，可以按「某幾段」切換填寫模式\n如果有幾天自己不留，只留 Crew，可以按「1帶幾」，換成「留幾人」\n右邊的還缺幾人會自動計算，並變成缺人標籤方便追蹤\n§<span class='tg nd c-blue'>全程缺2</span><span class='tg nd c-red'>裝台缺3</span><span class='tg nd c-yellow'>拆台缺1</span>\n全部完成後會顯示「全部找齊」\n§<span class='tg nd c-done'>全部找齊</span>")}`, needShow, { auto: true, editor: () => `<div class="ie-need">${needEditor(stt)}</div>`, bind: (b) => bindNeed(b), read: (b) => { const tg = [...b.querySelectorAll(".mg-tag.on")].map(t => t.dataset.tag); return { "Crew 狀態": tg.length ? tg : ["尚未開始"] }; } })
          : ieRow("need", `每天人數${T.help("這裡的日期是從進場日期自動代入的\n如果不需要裝車、卸車，可以取消勾選\n依照需求填寫每天的人數（不含你自己）\n如果有幾天只來部分時段，可以按「某幾段」切換填寫模式\n如果有幾天自己不留，只留 Crew，可以按「1帶幾」，換成「留幾人」\n右邊的還缺幾人會自動計算，並變成缺人標籤方便追蹤\n§<span class='tg nd c-blue'>全程缺2</span><span class='tg nd c-red'>裝台缺3</span><span class='tg nd c-yellow'>拆台缺1</span>\n全部完成後會顯示「全部找齊」\n§<span class='tg nd c-done'>全部找齊</span>")}`, needShow + (!stt.includes("全部完成") ? partSmall(needCalc0.partial) : ""), { auto: true, editor: () => `<div class="ie-need nd-auto"></div>`, bind: (b) => bindNeedAuto(b.querySelector(".nd-auto"), { need: need0, rows: () => ct.rows, extra: (k) => { const ld = (r["裝車時間"] || {}).start, d = r["進場日期"] || {}; if (!ld) return null; if (k === "卸車") return { key: "", a: "卸車", b: "" }; const lab = T.callRows(d.start, d.end || d.start, ld, [])[0]; return lab && T.ctKey(lab[0]) === "裝車" ? { key: "", a: lab[0], b: "" } : null; }, slots, plan: () => r["人力分配"], excl: exclOf(r), stt,
            att: () => T.attOf(r), setOff: async (keys, off) => { const att = T.attOf(r); let o = att.off.filter(k => !keys.includes(k)); if (off) o = o.concat(keys); const subs = Object.assign({}, att.subs || {}); keys.forEach(k => { if (!off) delete subs[k]; });
              const js = o.length || att.sub || Object.keys(att.segs || {}).length ? JSON.stringify(Object.assign({ off: o, sub: att.sub }, Object.keys(subs).length ? { subs } : {}, Object.keys(att.segs || {}).length ? { segs: att.segs } : {})) : ""; if (js === (r["我的出席"] || "")) return; await store().update("cases", id, { "我的出席": js }); r["我的出席"] = js; dirty = true; ndReboard = true;
              if (window.__punch && window.__punch.markOff) window.__punch.markOff(id, o, att.off).catch(() => {}); } }), read: (b) => b.querySelector(".nd-auto")._read(), save: async (x) => {
              { const b4 = need0.skip || [], af = JSON.parse(x["需要人數"]).skip || [], hit = ct.err ? [] : ct.rows.filter(q => q.b && af.filter(k => !b4.includes(k)).includes(T.ctKey(q.a))); if (hit.length && !(await confirmCall(hit))) throw cancelErr(); }
              await store().update("cases", id, x); await applySkip(id, r, (need0.skip || []), (JSON.parse(x["需要人數"]).skip || [])); need0.skip = (JSON.parse(x["需要人數"]).skip || []).slice();   /* 自動儲存會存好幾次：記住這次套用到哪 */ await maybeDone(r, stt, x["Crew 狀態"], JSON.parse(x["需要人數"])); } })}
      </div>`}
      <div class="mg-h mg-hrow" id="ctSec"><span>${isCrew ? "我的出席" : esc(window.TEAM()) + "人員 Call Time" + T.help("這裡紀錄確定Call到的人，以及他可以的實際時間，反映最真實的班表\n還有缺人的那幾天會出現紅O顯示\n名字出現虛線框表示Crew名單裡沒有這個人，檢查是不是打錯字\n這張表的資料不會被輕易改掉：如果進場日期需要調整，動到已經有人的那幾天，會先跟你確認。誤刪也可以從「備份」還原。")}</span>${ct.err ? "" : `<span class="mg-hbtns">${!ct.err && bksOf(r).length ? `<button type="button" class="mg-edtbl" id="bdBk">備份 ${bksOf(r).length}</button>` : ""}${ct.rows.length || d.start ? `<button type="button" class="mg-edtbl" id="bdEdTbl">編輯列</button>` : ""}${ct.rows.length && !isCrew ? `<button type="button" class="mg-addcrew" id="bdAddCrew">＋ Crew</button>` : ""}</span>`}</div>
      ${ct.err ? `<div class="mg-note">讀不到 Call Time 表格：${esc(ct.err)}</div>` : ct.rows.length ? `${ctGrid(ct.rows, isCrew ? () => [] : (x) => { const sb = (T.subAt(T.attOf(r), T.ctKey(x.a)) || {}).name; return splitNames(x.b).filter(n => n !== ME && n !== sb); }, meChip, (n, x) => { const sl = (slots[n] || {})[T.ctKey(x.a)]; return `<span class="mg-nm${known.size && !known.has(n) ? " unk" : ""}${memo[n] ? " memo" : ""}" data-who="${esc(n)}">${esc(n)}${sl ? `<small class="mg-sl">${esc(sl)}</small>` : ""}</span>`; }, isCrew || !Object.keys(need0).length || stt.includes("全部完成") ? null : (() => { const per = T.needCalc(need0, ct.rows, slots, r["人力分配"], exclOf(r)).rows; return (x, i) => { const g = per[i]; if (!g) return null; const k = T.ctKey(x.a), on = !att.off.includes(k) || att.sub ? 1 : 0; return { cur: g.cur + on, tot: g.tot + on, short: g.short }; }; })())}<div class="mg-note">${isCrew ? "點自己的名字，可以改你哪幾天會到" : "點名字可以改他排哪幾天、只來哪幾段、寫備註；點自己的名字可以改你哪幾天在、找誰代班"}</div>${Object.keys(memo).length && !isCrew ? `<div class="mg-h" style="margin-top:18px">Crew 備註</div><div class="mg-card mg-memos">${Object.entries(memo).map(([n, t]) => `<button type="button" class="mg-mm" data-who="${esc(n)}"><b>${esc(n)}</b><span>${esc(t).replace(/\n/g, "<br>")}</span></button>`).join("")}</div>` : ""}` : `<div class="mg-empty" style="margin:0">${d.start ? "還沒有 Call Time 表格" : "填好進場日期，就會自動排出每一天"}</div>`}`;
    const fmNames = [...new Set(ct.rows.flatMap(x => splitNames(x.b)).filter(n => n && n !== ME))];
    if (!isCrew) h += `<div class="mg-h">截圖${T.help("點開會變成全螢幕卡片，直接用手機截圖傳給製作方；點一下畫面就關閉。卡片會自動縮放成一整張塞進畫面，手機直拿時字會偏小，打橫拿畫面會比較大、比較好截。")}</div>
      <div class="mg-shots"><button type="button" class="mg-shot" data-shot="crew"><b>${esc(window.TEAM ? window.TEAM() : "")}人員名單</b><span>給製作：每天預計的便當總數（含${esc(window.ROLE ? window.ROLE() : "TD")}）</span></button>
      <button type="button" class="mg-shot" data-shot="tax"><b>抬頭・統編</b><span>${tr && (tr["抬頭"] || tr["統編"]) ? esc(tr["抬頭"] || "") + (tr["統編"] ? "・" + esc(tr["統編"]) : "") : "在基本資料填抬頭、統編"}</span></button></div>`;
    h += `<div class="mg-gow"><button class="mg-go" id="mgGoClose">去結案<i></i></button></div>` + (canDup ? `<div class="mg-delw"><button type="button" class="mg-dup" id="mgDup">複製這個案子</button></div>` : "") + delBtn("cases", id, r["案名"]);
    $("mgBody").innerHTML = h;
    if (canDup) bindDup(id);
    if (keep) $("mgScroll").scrollTop = sy; else { $("mgScroll").scrollTop = 0; reveal("item"); }
    $("mgGoClose").onclick = () => T.showTab && T.showTab("close", { caseId: id });
    $("mgBody").querySelectorAll("[data-shot]").forEach(b => b.onclick = async () => {
      if (!window.__punch || !window.__punch.shot) return;
      const t = b.querySelector("span").textContent; b.disabled = true; b.querySelector("span").textContent = "換景中，請稍候…";
      try { await window.__punch.shot(id, b.dataset.shot); } finally { b.disabled = false; b.querySelector("span").textContent = t; }
    });
    bindIE("cases", id); bindDel("cases", id, r["案名"]);
    if (T.forms && $("fmCaseSec")) { const fmRe = () => { dirty = true; $("fmCaseSec").innerHTML = T.forms.caseHtml(r, fmNames); T.forms.caseBind($("fmCaseSec"), r, fmNames, fmRe); }; T.forms.caseBind($("fmCaseSec"), r, fmNames, fmRe); }
    if (openIE) { const k0 = openIE; openIE = null; const row = $("mgBody").querySelector(`.kv.ie[data-ie="${k0}"]`); if (row) setTimeout(() => row.click(), 350); }
    const after = async (n, set, mt, sl) => {
      try {
        await saveCT(id);
        if (sl !== undefined) {   // 只來某幾段
          const nx = Object.assign({}, slots); if (sl && Object.keys(sl).length && set && set.size) nx[n] = sl; else delete nx[n];
          if (JSON.stringify(nx[n] || null) !== JSON.stringify(slots[n] || null)) { await store().update("cases", id, { "Crew 時段": Object.keys(nx).length ? JSON.stringify(nx) : "" }); await loadKind("cases", true); }
        }
        if (mt !== null && mt !== undefined && (memo[n] || "") !== mt) { await T.gstore.setMemo(id, n, mt); await loadKind("cases", true); }
        // 同步「摳的人」：排進表格的人加進來，整個移除的人拿掉（Call 人頁、Crew 合作紀錄都會跟著對）
        const cr = (data.crew || []).find(x => x["姓名"] === n);
        if (cr) {
          const cur = new Set(r["摳的人"] || []);
          const before = cur.size;
          if (set && set.size) cur.add(cr.id); else cur.delete(cr.id);
          if (cur.size !== before || (set && set.size && !(r["摳的人"] || []).includes(cr.id))) { await store().update("cases", id, { "摳的人": [...cur] }); await loadKind("cases", true); }
        }
        await needSync(id);
        dirty = true;
        if (T.toast) T.toast(set && set.size ? `已把 ${n} 排進 ${set.size} 列` : `已移除 ${n}`);
      } catch (e) { alert("Call Time 沒存成功：" + ((e && e.message) || e)); }
      keepScroll = true; caseBoard(id);
    };
    const memoGet = (n) => memo[n] || "", slotGet = (n) => Object.assign({}, slots[n] || {});
    if ($("bdAddCrew")) $("bdAddCrew").onclick = () => pickCrew(null, after, memoGet, slotGet);
    // 2026-12-03：點表格裡缺人的紅色 O，也是要加 Crew
    if ($("bdAddCrew")) $("mgBody").querySelectorAll(".mg-ct .mg-nm.gap").forEach(g => g.onclick = (e) => { e.stopPropagation(); if (T.haptic) T.haptic(); pickCrew(null, after, memoGet, slotGet); });
    $("mgBody").querySelectorAll(".mg-ct.ro [data-who], .mg-memos [data-who]").forEach(x => x.onclick = () => pickCrew(x.dataset.who, after, memoGet, slotGet));
    if ($("bdEdTbl")) $("bdEdTbl").onclick = () => editTable(id, r);
    if ($("bdBk")) $("bdBk").onclick = () => bkSheet(id);
    $("mgBody").querySelectorAll(".mg-ct.ro [data-me]").forEach(x => x.onclick = (e) => { e.stopPropagation(); pickMe(id, r); });
    if (scrollCT) { scrollCT = false; const el = $("ctSec"); if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }
  }
  let scrollCT = false, backTo = null;
  function rememberRecent(id, title) {
    try { const a = JSON.parse(localStorage.getItem("tdh.recent") || "[]").filter(x => x.id !== id); a.unshift({ id, title }); localStorage.setItem("tdh.recent", JSON.stringify(a.slice(0, 6))); } catch (e) {}
  }
  // ---------- Crew／場館／劇團 看板 ----------
  async function itemBoard(k, id) {
    reBoard = () => itemBoard(k, id);
    const old = ov.querySelector(".mg-add"); if (old) old.remove();
    const r = (data[k] || []).find(x => x.id === id); if (!r) return list();
    const keep = keepScroll, sy = $("mgScroll") ? $("mgScroll").scrollTop : 0; keepScroll = false;
    const tf = T.SCHEMA[k].fields[0][0];
    head(r[tf] || "（未命名）", () => list());
    const HIDE = { venue: ["地址"], crew: ["時段費", "電話"] };
    const RING_LB = { "1": "① 可以獨立作業", "2": "② 固定班底", "3": "③ 合作過", "4": "④ 朋友介紹", "x": "沒在做劇場了" };
    IE = {};
    let rows = "";
    for (const [name, type, opts] of T.SCHEMA[k].fields) {
      if (type === "content" || !has(k, name) || (HIDE[k] || []).includes(name)) continue;
      const val = r[name], empty = val === null || val === undefined || val === "";
      let show = "";
      if (!empty) {
        if (name === "電話") show = `<a href="tel:${esc(String(val).replace(/[^\d+]/g, ""))}">${esc(val)}</a>`;
        else if (type === "url") show = `<a href="${esc(val)}" target="_blank" rel="noopener">打開連結 ↗</a>`;
        else show = esc(val).replace(/\n/g, "<br>");
      }
      if (k === "crew" && name === "時段費紀錄") { rows += `<div class="kv"><span>時段費紀錄${T.help("系統自動記錄：在「結案 → 時段費」填了他的時段費，就會記下哪一檔、多少錢，下次會提示「上次」多少。這裡不能手動改。")}</span><b>${show || `<i class="ph">還沒有紀錄</i>`}</b></div>`; continue; }
      const long = /備註|說明|地址|資料/.test(name);
      if (k === "crew" && name === "找人圈") {   // 問人時依圈排列（測試中）
        rows += ieRow("f" + rows.length, `Call 人圈${T.help("Call 人時先問哪一圈：① 可以獨立作業、② 固定班底、③ 合作過、④ 朋友介紹。問人名單會照這個順序排。選「沒在做劇場了」的人，之後不會出現在任何名單裡，搜尋名字才找得到。")}`, empty ? "" : esc(RING_LB[val] || val), { editor: () => ieSel("ie_v", Object.entries(RING_LB), val, "（不分圈）"), read: (b) => ({ "找人圈": b.querySelector("#ie_v").value }) });
        continue;
      }
      const lab = k === "crew" && name === "備註" ? `備註${T.help("可以寫他哪一段時間不行、哪一段時間比較可以，或是只接裝拆的案子。例如：1 月要考試比較不行、只接裝拆。問人時會顯示在他名字下面。")}` : name;
      const editor = () => type === "select" && Array.isArray(opts) && opts.length ? ieSel("ie_v", opts.map(o => [o, o]).concat(val && !opts.includes(val) ? [[val, val]] : []), val, "（不選）")
        : long ? `<textarea id="ie_v" rows="3">${esc(val ?? "")}</textarea>`
        : ieIn("ie_v", val, "", type === "number" ? "number" : type === "url" ? "url" : name === "電話" ? "tel" : "");
      rows += ieRow("f" + rows.length, lab, show, { editor, read: (b) => { const x = b.querySelector("#ie_v").value.trim(); if (name === tf && !x) throw new Error(`請填${tf}`); return { [name]: type === "number" ? num(x) : x }; } });
    }
    if (!data.cases) await loadKind("cases");
    const rel = (data.cases || []).filter(c => (k === "crew" ? [...(c["摳的人"] || []), ...(c["問過的人"] || [])] : k === "venue" ? (c["進場地點"] || []) : (c["劇團"] || [])).includes(id))
      .sort((a, b) => String((b["進場日期"] || {}).start || "").localeCompare(String((a["進場日期"] || {}).start || "")));
    let h = `<div class="mg-h" style="margin-top:4px">資料<small class="mg-tip">點一下就能改</small></div><div class="mg-card mg-kvs">${rows}</div>`;
    if (rel.length) h += `<details class="mg-yr mg-rel"><summary>${k === "crew" ? "合作過的案子" : "相關案子"}<i>${rel.length} 檔</i></summary><div class="mg-yrb">${rel.slice(0, 30).map(c => `<button class="mg-it" data-cid="${c.id}"><b>${esc(c["案名"] || "")}</b><small>${c["進場日期"] ? md(c["進場日期"].start) : ""}</small></button>`).join("")}</div></details>`;
    h += delBtn(k, id, r[tf]);
    $("mgBody").innerHTML = h;
    if (keep) $("mgScroll").scrollTop = sy; else { $("mgScroll").scrollTop = 0; reveal("item"); }
    $("mgBody").querySelectorAll("[data-cid]").forEach(b => b.onclick = () => T.showTab && T.showTab("cases", { caseId: b.dataset.cid }));
    bindIE(k, id); bindDel(k, id, r[tf]);
  }
  // 案子表單
  const NEEDS = () => T.NEED_KINDS.map(x => x[0]);
  async function caseForm(r, isNew) {
    const d = r["進場日期"] || {}, ld = r["裝車時間"] || {};
    const st = r["Crew 狀態"] || [];
    const cnt = (kind) => { const m = st.map(x => x.match(new RegExp("^" + kind + "缺(\\d+)$"))).find(Boolean); return m ? +m[1] : 0; };
    const vOpts = (data.venue || []).map(x => [x.id, x["場館名稱"] || "（未命名）"]).sort((a, b) => a[1].localeCompare(b[1], "zh-Hant"));
    const tOpts = (data.troupe || []).map(x => [x.id, x["劇團名稱"] || "（未命名）"]).sort((a, b) => a[1].localeCompare(b[1], "zh-Hant"));
    await loadCT(r, isNew);
    let h = `<div class="mg-h">基本資料填寫</div><div class="mg-card">
      ${inp("c_name", "案名／劇名（必填）", r["案名"], 'placeholder="例如：午後的信"')}
      ${has("cases", "劇團") ? pickHtml("c_troupe", "劇團", "troupe", tOpts, (r["劇團"] || [])[0] || "") : ""}
      ${has("cases", "劇團") ? (() => { const t0 = (data.troupe || []).find(x => x.id === (r["劇團"] || [])[0]) || {}; return `<div class="two" id="c_taxBox"><div>${inp("c_tt", "抬頭（存在劇團資料）", t0["抬頭"], 'placeholder="先選劇團"')}</div><div>${inp("c_tn", "統編", t0["統編"], 'inputmode="numeric" placeholder="先選劇團"')}</div></div>`; })() : ""}
      <div class="two"><div>${inp("c_s", "進場日期", d.start, 'type="date"')}</div><div>${inp("c_e", "最後一天", d.end || d.start, 'type="date"')}</div></div>
      ${has("cases", "進場地點") ? pickHtml("c_venue", "進場地點", "venue", vOpts, (r["進場地點"] || [])[0] || "") : ""}
      <div class="two"><div>${inp("c_l", "裝車日期（沒有就空白）", ld.start, 'type="date"')}</div><div>${has("cases", "裝車地點") ? inp("c_lp", "裝車地點（沒有就空白）", r["裝車地點"]) : ""}</div></div>
      ${has("cases", "負責人姓名") ? `<label class="mg-ck"><input type="checkbox" id="c_subOn" ${r["負責人姓名"] ? "checked" : ""}>這一檔我請人代班</label>
        <div id="c_subBox" style="${r["負責人姓名"] ? "" : "display:none"}">${inp("c_td", "代班的人是誰", r["負責人姓名"], 'placeholder="例如：王小明"')}</div>` : ""}
      ${has("cases", "巡演") ? `<label class="mg-ck"><input type="checkbox" id="c_tourOn" ${r["巡演"] ? "checked" : ""}>這一檔是巡演</label>
        <div id="c_tourBox" style="${r["巡演"] ? "" : "display:none"}">${inp("c_tour", "巡演名稱（每一站都填一樣的名字，結案時可以合併成一張時段表）", r["巡演"], 'placeholder="例如：2026午後的信"')}</div>` : ""}
      <div class="mg-cardfoot"><button type="button" class="mg-clr2" data-clear="basic">清除資料</button></div>
      </div>
      <div class="mg-h">人力需求填寫</div><div class="mg-card">
      ${has("cases", "人力分配") ? inp("c_plan", "人力分配（寫給自己看的筆記）", r["人力分配"], 'placeholder="例如：全程1帶2 / 裝2天+拆台1帶4"') : ""}
      <div id="c_need" class="nd-auto" style="display:none"></div><div id="c_needOld" hidden>${T.NEED_KINDS.map(([kind, n, col]) => `<div class="mg-tagrow"><span>${kind}</span><div>${Array.from({ length: n }, (_, i) => `${kind}缺${i + 1}`).map(tg => `<button type="button" class="mg-tag c-${col} ${st.includes(tg) ? "on" : ""}" data-tag="${tg}">${tg}</button>`).join("")}</div></div>`).join("")}
        <div class="mg-tagrow"><span>其他</span><div><button type="button" class="mg-tag c-default ${st.includes("全部完成") ? "on" : ""}" data-tag="全部完成">全部找齊</button></div></div></div>
      <div class="mg-cardfoot"><button type="button" class="mg-clr2" data-clear="need">清除資料</button></div>
      </div>
      <div class="mg-h mg-hrow"><span>${esc(window.TEAM())}人員 Call Time</span>${ct.err ? "" : `<button type="button" class="mg-addcrew" id="c_addCrew">＋ Crew</button>`}</div>
      ${ct.err ? `<div class="mg-note">讀不到這個案子的 Call Time 表格：${esc(ct.err)}</div>` : `<div id="c_tblBox">${ctTable()}</div>
      <div class="mg-note">${isNew ? "會照日期自動產生，改日期會跟著變。" : ""}按「＋ Crew」先選人、再勾哪幾天；點表格裡的名字可以改日期。虛線框是名單裡沒有的名字，可以檢查是不是打錯字。在「Call 人」頁 Call 人也會寫進這張表。</div>
      ${ct.mode === "google" ? `<div><button type="button" class="mg-chip" id="c_addRow">＋ 加一列</button><button type="button" class="mg-chip" id="c_fillDays">補上缺的日期</button></div>` : ""}`}`;
    return h;
  }
  function clearPart(card, which) {
    if (!card) return;
    card.querySelectorAll("input:not([type=checkbox]),select,textarea").forEach(x => { x.value = ""; });
    card.querySelectorAll("input[type=checkbox]").forEach(x => { x.checked = false; x.dispatchEvent(new Event("change")); });
    card.querySelectorAll(".mg-tag.on").forEach(x => x.classList.remove("on"));
    card.querySelectorAll(".mg-tag.dis").forEach(x => { x.classList.remove("dis"); x.disabled = false; });
    card.querySelectorAll(".mg-newrow").forEach(x => { x.style.display = "none"; });
    { const nd = card.querySelector("#c_need"); if (nd && nd._reset) nd._reset(); }
    if (which === "basic" && $("c_e") && $("c_e").onchange) $("c_e").onchange();
  }
  let ct = null;
  // Call Time 唯讀表：一個名字一格、不換行，左右滑看；左邊日期欄固定。
  // 出現最多天的人（全程）排在前面、每列順序一樣，名字才會上下對齊
  // 2026-12-03：跨週分隔：照列名的日期算週（週一開始），換週的那一列標起來；沒日期的列（卸車）跟著前一列
  function weekBreaks(labels) { let yr = 2000, pm = 0, prev = null; return labels.map(a => { const m = String(a || "").match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*(?:\(([日一二三四五六])\))?/); if (!m) return false;
    if (+m[1] < pm) yr++; pm = +m[1]; const t = Date.UTC(yr, +m[1] - 1, +m[2]) / 864e5, wd = m[3] ? ("一二三四五六日".indexOf(m[3])) : ((new Date(t * 864e5).getUTCDay() + 6) % 7);   // 週一＝0（用列名上的星期，不用猜年份）
    const br = prev !== null && (wd + 0 < prev.wd ? true : t - prev.t >= 7); prev = { t, wd }; return br; }); }
  function ctGrid(rows, namesOf, meChip, chip, gapOf) {
    const wkb = weekBreaks(rows.map(x => x.a));
    const st = new Map();
    rows.forEach((x, ri) => namesOf(x).forEach((n, j) => { const o = st.get(n) || { c: 0, f: ri * 1000 + j }; o.c++; st.set(n, o); }));
    const ord = (a, b) => (st.get(b).c - st.get(a).c) || (st.get(a).f - st.get(b).f);
    const lines = rows.map(x => [...new Set(namesOf(x))].sort(ord));
    const gaps = rows.map((x, i) => gapOf ? gapOf(x, i) : null);
    // 2026-12-02：每一列的名字直接排在一起，不跟上下列對齊（只來部分時段的人名字比較長，對齊會多出空格）
    return `<div class="mg-ctw"><table class="mg-ct ro wide"><tbody>${rows.map((x, i) => {
      const l = lines[i], me = meChip(x.a), g = gaps[i];
      const items = (me ? [me] : []).concat(l.map(n => chip(n, x)), g ? Array(g.short).fill(`<span class="mg-nm gap" title="系統判定還缺">O</span>`) : []);
      return `<tr${wkb[i] ? ' class="ct-wk"' : ""}><td class="d">${esc(x.a)}</td><td class="c rowl"><div class="mg-rowl">${items.length ? items.join("") : `<span class="mg-none">—</span>`}</div></td></tr>`;
    }).join("")}</tbody></table></div>`;
  }
  const splitNames = (t) => String(t || "").split(/[、,，\n]+/).map(x => x.trim()).filter(Boolean);
  const crewNames = () => (data.crew || []).map(c => c["姓名"]).filter(Boolean);
  function ctTable() {
    if (!ct.rows.length) return `<div class="mg-empty" style="margin:0">${ct.mode === "new" ? "填好進場日期就會出現排班表" : "這個案子還沒有 Call Time 表格"}</div>`;
    const known = new Set(crewNames());
    return `<table class="mg-ct"><tbody>${ct.rows.map((x, i) => `<tr data-i="${i}"><td><input class="ca" value="${esc(x.a)}" placeholder="日期或項目"></td><td><div class="mg-names">${splitNames(x.b).map((n, j) =>
      `<span class="mg-nm${known.size && !known.has(n) ? " unk" : ""}" data-who="${esc(n)}" title="${known.size && !known.has(n) ? "Crew 名單裡沒有這個名字" : ""}">${esc(n)}<button type="button" data-rm="${i}:${j}" aria-label="移除">×</button></span>`).join("")}<button type="button" class="mg-nadd" data-add="${i}" aria-label="加人">＋</button></div></td></tr>`).join("")}</tbody></table>`;
  }
  function ctRead() {   // 把畫面上的日期欄讀回 ct.rows（名字由選人視窗直接改 ct.rows）
    const tb = $("c_tblBox"); if (!tb) return;
    tb.querySelectorAll("tr[data-i]").forEach(tr => { const x = ct.rows[+tr.dataset.i]; if (x) x.a = tr.querySelector(".ca").value.trim(); });
  }
  // 加 Crew：跟「Call 人」的 +Crew 一樣，先選人，再勾哪幾天
  const isLoadRow = (a) => /裝車|卸車/.test(a || "");
  // ---------- 編輯 Call Time 表格的列：改標題、刪掉多的、加一列、拖曳排序 ----------
  function editTable(id, r) {
    ctRead();
    let rows = ct.rows.map(x => ({ a: x.a, b: x.b }));
    const d = r["進場日期"] || {}, ld = r["裝車時間"] || {};
    const md = document.createElement("div"); md.className = "mg-modal mg-pk";
    md.innerHTML = `<div class="mg-dlg"><div class="mg-dlg-h"><span>編輯 Call Time 表格</span><button type="button" class="mg-x" id="etX" aria-label="關閉"></button></div><div class="mg-dlg-b" id="etB"></div></div>`;
    ov.appendChild(md); requestAnimationFrame(() => md.classList.add("in"));
    const B = md.querySelector("#etB"), shut = () => { md.classList.remove("in"); setTimeout(() => md.remove(), 180); };
    md.querySelector("#etX").onclick = shut; md.onclick = (e) => { if (e.target === md) shut(); };
    const read = () => B.querySelectorAll("[data-i] input").forEach(inp => { rows[+inp.closest("[data-i]").dataset.i].a = inp.value; });
    const draw = () => {
      B.innerHTML = `<div class="mg-note" style="margin:0 0 10px">改列的標題、按住左邊的 ≡ 拖曳調整順序，或刪掉用不到的列。已經排了人的列，刪掉時會再問一次。</div>
        <div class="et-rows">${rows.map((x, i) => `<div class="et-row" data-i="${i}"><span class="et-h" aria-label="按住拖曳調整順序"><i></i><i></i><i></i></span><input value="${esc(x.a)}" placeholder="例如：3/4 (四)、拆台" autocomplete="off"><small>${esc(splitNames(x.b).join("、"))}</small><button type="button" class="et-rm" aria-label="刪除這一列">✕</button></div>`).join("") || `<div class="mg-empty" style="margin:0">沒有任何一列</div>`}</div>
        <div class="et-tools"><button type="button" class="mg-chip" id="etAdd">＋ 加一列</button>${d.start && !rows.some(x => /拆台/.test(x.a)) ? `<button type="button" class="mg-chip" id="etStrike">＋ 拆台</button>` : ""}</div>
        <div class="mg-pkf"><button type="button" class="ghost" id="etC">取消</button><button type="button" class="pri" id="etOk">儲存</button></div>`;
      B.querySelectorAll(".et-rm").forEach(b => b.onclick = () => {
        read(); const i = +b.closest("[data-i]").dataset.i;
        if (splitNames(rows[i].b).length && !b.dataset.arm) { b.dataset.arm = 1; b.textContent = "刪除？"; b.classList.add("arm"); return; }
        rows.splice(i, 1); draw();
      });
      // 按住左邊的把手拖曳，調整列的順序
      B.querySelectorAll(".et-h").forEach(h => h.addEventListener("pointerdown", (ev) => {
        ev.preventDefault(); read();
        const row = h.closest(".et-row"), i = +row.dataset.i, all = [...B.querySelectorAll(".et-row")];
        const tops = all.map(x => x.getBoundingClientRect()), y0 = ev.clientY, hgt = tops[i].height + 8;
        let to = i;
        row.classList.add("drag"); try { h.setPointerCapture(ev.pointerId); } catch (x) {}
        const mv = (e) => {
          const dy = e.clientY - y0, mid = tops[i].top + tops[i].height / 2 + dy;
          to = all.reduce((a, x, k) => mid > tops[k].top + tops[k].height / 2 ? k : a, 0);
          if (mid < tops[0].top + tops[0].height / 2) to = 0;
          row.style.transform = `translateY(${dy}px)`;
          all.forEach((x, k) => { if (k === i) return; x.style.transform = k > i && k <= to ? `translateY(${-hgt}px)` : k < i && k >= to ? `translateY(${hgt}px)` : ""; });
        };
        const up = () => {
          h.removeEventListener("pointermove", mv); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up);
          if (to !== i) { const [x] = rows.splice(i, 1); rows.splice(to, 0, x); if (T.haptic) T.haptic(); }
          draw();
        };
        h.addEventListener("pointermove", mv); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
      }));
      if (B.querySelector("#etStrike")) B.querySelector("#etStrike").onclick = () => {   // 進場最後一天＋拆台：放在卸車前面
        read(); const e = new Date((d.end || d.start) + "T00:00:00"), lb = `${e.getMonth() + 1}/${e.getDate()} (${"日一二三四五六"[e.getDay()]}) 拆台`;
        const k = rows.findIndex(x => /卸車/.test(x.a)); rows.splice(k >= 0 ? k : rows.length, 0, { a: lb, b: "" }); draw();
      };
      B.querySelector("#etAdd").onclick = () => { read(); rows.push({ a: "", b: "" }); draw(); const ins = B.querySelectorAll("[data-i] input"); ins[ins.length - 1].focus(); };
      if (B.querySelector("#etRe")) B.querySelector("#etRe").onclick = () => {
        read();
        const lab = T.ctKey, keep = {};
        rows.forEach(q => { if (q.b) keep[lab(q.a)] = q.b; });
        const nr = T.callRows(d.start, d.end || d.start, ld.start, (needOf(r) || {}).skip).map(q => ({ a: q[0], b: keep[lab(q[0])] || "" }));
        const have = new Set(nr.map(q => lab(q.a)));
        rows.forEach(q => { if (q.b && !have.has(lab(q.a))) nr.push(q); });
        rows = nr; draw();
        if (T.toast) T.toast("已照進場日期重排，排了人的列都留著");
      };
      B.querySelector("#etC").onclick = shut;
      B.querySelector("#etOk").onclick = async () => {
        read(); const ok = B.querySelector("#etOk"); ok.disabled = true; ok.textContent = "儲存中…";
        ct.rows = rows.filter(x => x.a.trim() || x.b).map(x => ({ key: "", a: x.a.trim(), b: x.b }));
        try { await saveCT(id, "編輯 Call Time 表格"); await needSync(id); dirty = true; await loadKind("cases", true); shut(); if (T.toast) T.toast("表格已儲存"); keepScroll = true; caseBoard(id); }
        catch (e) { ok.disabled = false; ok.textContent = "儲存"; alert("沒存成功：" + ((e && e.message) || e)); }
      };
    };
    draw();
  }
  // ---------- 我自己：預設每一列都在；可以拿掉某幾天，Call 人代班（全部拿掉＝整檔代班） ----------
  function pickMe(id, r) {
    const att = T.attOf(r), ME = (T.cfg.tdName || "").trim() || "我";
    const keys = ct.rows.map(x => T.ctKey(x.a));
    let on = new Set(keys.filter(k => !att.off.includes(k)));
    let opt = on.size === keys.length ? "all" : "some";
    const md = document.createElement("div"); md.className = "mg-modal mg-pk";
    md.innerHTML = `<div class="mg-dlg"><div class="mg-dlg-h"><span>${esc(ME)}（我）</span><button type="button" class="mg-x" id="meX" aria-label="關閉"></button></div><div class="mg-dlg-b" id="meB"></div></div>`;
    ov.appendChild(md); requestAnimationFrame(() => md.classList.add("in"));
    const B = md.querySelector("#meB"), shut = () => { md.classList.remove("in"); setTimeout(() => md.remove(), 180); };
    md.querySelector("#meX").onclick = shut; md.onclick = (e) => { if (e.target === md) shut(); };
    // 2026-12-03：負責人／TD：每一列直接選「我」「這一列已經排的人當代班」「代班還沒找到」「不在」
    //   選了代班＝我那天不在，代班的人那天不算 Crew 人數（還缺會自動多 1）
    if (r["職位"] !== "Crew") {
      const pick = {}; keys.forEach(k => { const s0 = T.subAt(att, k); pick[k] = !s0 ? "@me" : s0.name ? s0.name : s0.tbd ? "@tbd" : "@off"; });
      const drawT = () => {
        B.innerHTML = `<div class="clabel">每一天誰帶${T.help("先把人排進表格，再回來選每一天誰帶。點那天排好的人＝他代你帶、你那天不在；代班的人那天不算 Crew，還缺會自動多 1 位。「還沒找到」＝代班還沒找到，表格會標出來、截圖那格是 O。「不在」＝那天不用你也不用代班。")}</div>
          <div class="pk-days">${ct.rows.map((x, i) => { const k = keys[i], ns = splitNames(x.b).filter(n => n !== ME), cur = pick[k]; if (cur[0] !== "@" && !ns.includes(cur)) ns.unshift(cur);
            const c = (v, t, cls) => `<button type="button" class="pk-c${cur === v ? " on" : ""}${cls ? " " + cls : ""}" data-k="${esc(k)}" data-v="${esc(v)}">${t}</button>`;
            return `<div class="pk-day"><b>${esc(x.a || k)}</b><div class="pk-cs">${c("@me", "我")}${ns.map(n => c(n, esc(n), "sub")).join("")}${c("@tbd", "還沒找到", "tbd")}${c("@off", "不在", "off")}</div></div>`; }).join("")}</div>
          <div class="mg-pkf"><button type="button" class="ghost" id="meC">取消</button><button type="button" class="pri" id="meOk">儲存</button></div>`;
        B.querySelectorAll(".pk-c").forEach(b => b.onclick = () => { const k = b.dataset.k, v = b.dataset.v; pick[k] = v;
          // 選了某人當代班：他有排、而且我還在的其他天先不動；只在提示裡給一鍵套用
          if (v[0] !== "@") { const more = keys.filter((k2, i2) => k2 !== k && pick[k2] === "@me" && splitNames(ct.rows[i2].b).includes(v)); if (more.length && T.toast) T.toast(`${v} 還有排 ${more.length} 天，要也讓他代可以一天一天點`); }
          if (T.haptic) T.haptic(); drawT(); });
        B.querySelector("#meC").onclick = shut;
        B.querySelector("#meOk").onclick = async () => {
          const ok = B.querySelector("#meOk"); ok.disabled = true; ok.textContent = "儲存中…";
          const off = keys.filter(k => pick[k] !== "@me"), subs = {};
          off.forEach(k => { if (pick[k] === "@tbd") subs[k] = ""; else if (pick[k][0] !== "@") subs[k] = pick[k]; });
          const vals = { "我的出席": off.length ? JSON.stringify(Object.keys(subs).length ? { off, sub: "", subs } : { off, sub: "" }) : "" };
          const names = [...new Set(Object.values(subs))];
          if (off.length === keys.length && names.length === 1 && names[0] && Object.keys(subs).length === keys.length) vals["負責人姓名"] = names[0];   // 整檔都是同一位代班
          else if (r["負責人姓名"] && T.subNames(att).includes(r["負責人姓名"])) vals["負責人姓名"] = null;
          try {
            await store().update("cases", id, vals); dirty = true; await loadKind("cases", true); shut(); if (T.toast) T.toast("已儲存"); keepScroll = true; caseBoard(id);
            if (window.__punch && window.__punch.markOff) window.__punch.markOff(id, off, att.off).catch(() => {});
          } catch (e) { ok.disabled = false; ok.textContent = "儲存"; alert("沒存成功：" + ((e && e.message) || e)); }
        };
      };
      drawT(); return;
    }
    let subTxt = att.sub || "";
    const segs = (() => { try { return Object.assign({}, (JSON.parse(r["我的出席"] || "{}") || {}).segs || {}); } catch (e) { return {}; } })();   // { 列: "早午" }，沒有＝整天
    // 每一天可以另外指定代班（2026-12-02：例如代班的人裝車那天不能到，另一位還沒找到 → 那天清空＝代班還沒找到）
    const rowSub = {}; Object.keys(att.subs || {}).forEach(k => { rowSub[k] = String(att.subs[k] || ""); });
    const keep = () => { if (B.querySelector("#meSub")) subTxt = B.querySelector("#meSub").value; B.querySelectorAll(".pk-subs input").forEach(x => { if (x.dataset.own === "1") rowSub[x.dataset.k] = x.value; }); };
    const draw = () => {
      keep();
      const offKeys = keys.filter(k => !on.has(k)), offRows = ct.rows.filter((x, i) => !on.has(keys[i]));
      B.innerHTML = `<div class="segc cf-opt">${[["all", "全程都在"], ["some", "只有某幾天在"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${opt === v ? "on" : ""}">${l}</button>`).join("")}</div>
        <div class="clabel">我在這幾列${opt === "some" ? "（點一下勾選／取消）" : ""}</div>
        <div class="cf-rows">${ct.rows.map((x, i) => `<div class="cf-rw"><button type="button" class="cf-row ${on.has(keys[i]) ? "on" : ""}" data-k="${esc(keys[i])}" ${opt === "some" ? "" : "disabled"}><span class="ck"></span><b>${esc(x.a || "（沒有標題）")}</b></button>${on.has(keys[i]) && slotRow(x.a) ? `<span class="cf-sg">${SLOT_OPTS.map(t => `<button type="button" class="${!segs[keys[i]] || segs[keys[i]].includes(t) ? "on" : ""}" data-sk="${esc(keys[i])}" data-t="${t}">${t}</button>`).join("")}</span>` : ""}</div>`).join("")}</div>
        ${opt === "some" && r["職位"] !== "Crew" ? `<div class="pk-memo"><div class="clabel">我不在的那幾天，誰代班？${T.help("填代班的人名字，表格上那幾天會標「代班」。如果每一天都不在，就是整檔代班，時段表上的" + esc(window.ROLE ? window.ROLE() : "TD") + "會換成他。沒有人代班就空白。")}</div><input id="meSub" class="mg-memo" style="min-height:0" value="${esc(subTxt)}" placeholder="例如：王小明；沒有就空白" autocomplete="off">
          ${offKeys.length > 1 || Object.keys(rowSub).length ? `<div class="clabel" style="margin-top:12px">每一天的代班${T.help("預設都是上面那位。某一天換人就改名字；那天代班的人還沒找到，就把名字清空，表格上會標「代班 還沒找到」，人員名單截圖那格會是 O。")}</div>
          <div class="pk-subs">${offRows.map((x, i) => { const k = offKeys[i], own = k in rowSub; return `<label><b>${esc(x.a || k)}</b><input class="mg-memo" data-k="${esc(k)}" data-own="${own ? 1 : 0}" value="${esc(own ? rowSub[k] : subTxt)}" placeholder="還沒找到" autocomplete="off"></label>`; }).join("")}</div>` : ""}</div>` : ""}
        <div class="mg-pkf"><button type="button" class="ghost" id="meC">取消</button><button type="button" class="pri" id="meOk">儲存</button></div>`;
      B.querySelectorAll(".cf-opt button").forEach(b => b.onclick = () => { opt = b.dataset.v; if (opt === "all") on = new Set(keys); draw(); });
      B.querySelectorAll(".cf-row").forEach(b => b.onclick = () => { const k = b.dataset.k; on.has(k) ? on.delete(k) : on.add(k); draw(); });
      // 只來部分時段：點早／午／晚切換（至少留一段；三段都選＝整天）
      B.querySelectorAll(".cf-sg button").forEach(b => b.onclick = () => { const k = b.dataset.sk, t = b.dataset.t, cur = new Set((segs[k] || SLOT_OPTS.join("")).split(""));
        cur.has(t) ? cur.delete(t) : cur.add(t); if (!cur.size) return; const v = SLOT_OPTS.filter(x => cur.has(x)).join(""); if (v.length === 3) delete segs[k]; else segs[k] = v; if (T.haptic) T.haptic(); draw(); });
      // 上面的代班改名字：還沒自己改過的那幾天跟著變
      const mainIn = B.querySelector("#meSub");
      if (mainIn) mainIn.oninput = () => B.querySelectorAll('.pk-subs input[data-own="0"]').forEach(x => { x.value = mainIn.value; });
      B.querySelectorAll(".pk-subs input").forEach(x => x.oninput = () => { x.dataset.own = "1"; });
      B.querySelector("#meC").onclick = shut;
      B.querySelector("#meOk").onclick = async () => {
        const ok = B.querySelector("#meOk"); ok.disabled = true; ok.textContent = "儲存中…";
        keep();
        const off = keys.filter(k => !on.has(k)), sub = off.length ? subTxt.trim() : "";
        const subs = {}; off.forEach(k => { if (k in rowSub && rowSub[k].trim() !== sub) subs[k] = rowSub[k].trim(); });   // 跟上面不一樣的那幾天才記（空白＝那天代班還沒找到）
        Object.keys(segs).forEach(k => { if (!on.has(k)) delete segs[k]; });
        const o = Object.assign({ off, sub }, Object.keys(subs).length ? { subs } : {}, Object.keys(segs).length ? { segs } : {});
        const vals = { "我的出席": off.length || sub || Object.keys(segs).length ? JSON.stringify(o) : "" };
        if (off.length === keys.length && sub) vals["負責人姓名"] = sub;                       // 整檔代班
        else if (r["負責人姓名"] && r["負責人姓名"] === att.sub) vals["負責人姓名"] = null;     // 原本整檔代班，現在又回來了
        try {
          await store().update("cases", id, vals); dirty = true; await loadKind("cases", true); shut(); if (T.toast) T.toast("已儲存"); keepScroll = true; caseBoard(id);
          if (window.__punch && window.__punch.markOff) window.__punch.markOff(id, off, att.off).catch(() => {});   // 打卡：不在的那幾天標「沒上班」
        }
        catch (e) { ok.disabled = false; ok.textContent = "儲存"; alert("沒存成功：" + ((e && e.message) || e)); }
      };
    };
    draw();
  }
  const SLOT_OPTS = ["早", "午", "晚"];   // 可複選，三個都選＝全天
  const slotRow = (a) => /^\s*\d{1,2}\s*\/\s*\d{1,2}/.test(a || "") && !/裝車|卸車|拆台/.test(a || "");   // 只有進場那幾天（不含裝車、拆台、卸車）分早午晚
  function pickCrew(name, onApply, memo, slotGet) {
    ctRead();
    const freq = {}; (data.cases || []).forEach(c => new Set([...(c["摳的人"] || []), ...(c["問過的人"] || [])]).forEach(id => { freq[id] = (freq[id] || 0) + 1; }));
    const crew = (data.crew || []).slice().sort((a, b) => (freq[b.id] || 0) - (freq[a.id] || 0)).map(c => c["姓名"]).filter(Boolean);
    const gone = new Set((data.crew || []).filter(c => String(c["找人圈"] || "") === "x").map(c => c["姓名"]));   // 沒在做劇場了：搜尋才出現
    const inTbl = [...new Set(ct.rows.flatMap(x => splitNames(x.b)))];
    const md = document.createElement("div"); md.className = "mg-modal mg-pk";
    md.innerHTML = `<div class="mg-dlg"><div class="ak-grab"></div><div class="mg-dlg-h"><span id="pkT">＋ Crew</span><button type="button" class="mg-x" id="pkX" aria-label="關閉"></button></div><div class="mg-dlg-b" id="pkB"></div></div>`;
    ov.appendChild(md); requestAnimationFrame(() => md.classList.add("in"));
    const B = md.querySelector("#pkB");
    const vv = window.visualViewport, dlg = md.querySelector(".mg-dlg");
    // 2026-12-16：手機鍵盤跳出時，面板縮到鍵盤上方（不然名單被鍵盤蓋住）；鍵盤收起時再還原
    const fit = () => { if (!vv) return; md.style.top = vv.offsetTop + "px"; md.style.height = vv.height + "px"; dlg.style.maxHeight = Math.round(vv.height * 0.86) + "px"; };
    const settle = () => { fit(); B.scrollTop = 0; };   // 換頁時回到最上面，避免內容短了卻停在很下面而一片空白
    if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); fit(); }
    const shut = () => { if (vv) { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); } md.classList.remove("in"); setTimeout(() => md.remove(), 180); };
    md.querySelector("#pkX").onclick = shut;
    // 2026-12-23：鍵盤開著時按面板裡的按鈕，不要讓輸入框先失焦（鍵盤一收、面板往下移，那一下會點到背景，整個面板就關了）
    const typing = () => { const a = document.activeElement; return a && dlg.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName); };
    dlg.addEventListener("mousedown", (e) => { if (e.target.closest("button") && typing()) e.preventDefault(); });
    let bgDown = false, bgTyping = false;
    md.addEventListener("pointerdown", (e) => { bgDown = e.target === md; bgTyping = typing(); });
    md.onclick = (e) => { if (e.target !== md || !bgDown) return; if (bgTyping) { if (typing()) document.activeElement.blur(); return; } shut(); };   // 按下和放開都在背景才關；打字中點背景只收鍵盤
    // 2026-12-03：跟問人紀錄一樣，從下面滑上來；拉住上面往下滑就收起
    { const dl = md.querySelector(".mg-dlg"); let y0 = null, dy = 0, t0 = 0;
      dl.addEventListener("touchstart", (e) => { if (!e.target.closest(".ak-grab,.mg-dlg-h") || e.target.closest("button")) return; y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); dl.style.transition = "none"; }, { passive: true });
      dl.addEventListener("touchmove", (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); dl.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); }, { passive: false });
      dl.addEventListener("touchend", () => { if (y0 === null) return; y0 = null; dl.style.transition = ""; if (dy > 110 || (dy > 40 && dy / Math.max(1, Date.now() - t0) > 0.6)) { dl.style.transform = "translateY(100%)"; shut(); } else dl.style.transform = ""; }); }
    let qq = "";
    const step1 = () => {
      md.querySelector("#pkT").textContent = "＋ Crew";
      B.innerHTML = `<div class="mg-sbox"><input class="mg-search" id="pkQ" placeholder="搜尋姓名" autocomplete="off" value="${esc(qq)}"></div><div id="pkL"></div>`;
      const qi = B.querySelector("#pkQ");
      const draw = () => {
        const all = crew.filter(n => qq ? n.includes(qq) : !gone.has(n)), has = inTbl.filter(n => !qq || n.includes(qq));
        const rest = all.filter(n => !inTbl.includes(n));
        const btn = (n) => `<button type="button" class="pchip${crew.includes(n) ? "" : " unk"}" data-n="${esc(n)}">${esc(n)}</button>`;
        B.querySelector("#pkL").innerHTML =
          (qq && !crew.includes(qq) ? `<button type="button" class="pk-new" id="pkNew">＋ 新增「${esc(qq)}」為全新 Crew</button>` : "") +   // 2026-12-03：跟場館、劇團一樣，打名字就在搜尋框下面出現「新增」
          (has.length ? `<div class="clabel">已排進表格（${has.length}）・點名字改日期</div><div class="plist">${has.map(n => btn(n).replace('class="pchip', 'class="pchip on')).join("")}</div>` : "") +
          `<div class="clabel">${qq ? "搜尋結果" : "常合作的人"}・點名字選日期</div><div class="plist">${rest.slice(0, qq ? 120 : 20).map(btn).join("") || `<div class="mg-note">${crew.length ? "找不到這個名字" : "Crew 名單還是空的"}</div>`}</div>
          ${qq ? "" : `<div class="mg-note" style="margin-top:12px">名單裡沒有？在上面輸入名字，就能新增全新的 Crew。</div>`}`;
        B.querySelectorAll("[data-n]").forEach(b => b.onclick = () => { qi.blur(); step2(b.dataset.n); });   // 先收鍵盤再換頁；鍵盤動畫結束後會重新量一次高度（見 step2）
        if (B.querySelector("#pkNew")) B.querySelector("#pkNew").onclick = () => {
          if (qq && !crew.includes(qq)) { qi.blur(); return step2(qq); }
          B.innerHTML = `<div class="clabel">名單外的名字</div><div class="bk-newrow"><input id="pkNN" placeholder="輸入名字" enterkeyhint="done"><button type="button" id="pkNO">下一步</button></div>
            <div class="mg-note" style="margin-top:8px">名單外的名字會用虛線框標出來。常合作的人，建議到「資料庫 → Crew」新增。</div><button type="button" class="linkbtn" id="pkNB" style="margin-top:10px">← 回到名單</button>`;
          const ni = B.querySelector("#pkNN"); ni.focus();
          const go = () => { const v = ni.value.trim(); if (v) step2(v); else ni.focus(); };
          B.querySelector("#pkNO").onclick = go; ni.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) go(); };
          B.querySelector("#pkNB").onclick = step1;
        };
      };
      let comp = false;
      qi.addEventListener("compositionstart", () => comp = true);
      qi.addEventListener("compositionend", () => { comp = false; qq = qi.value.trim(); draw(); });
      qi.addEventListener("input", () => { if (!comp) { qq = qi.value.trim(); draw(); } });
      draw();
    };
    const step2 = (n) => {
      md.querySelector("#pkT").textContent = n;
      [0, 120, 350].forEach(ms => setTimeout(() => { if (md.isConnected) settle(); }, ms));   // 2026-12-16：iOS 收鍵盤時面板偶爾不重畫，點名字後會一片空白；收完鍵盤後重新量一次
      const had = new Set(ct.rows.map((x, k) => splitNames(x.b).includes(n) ? k : -1).filter(k => k >= 0));
      const isIn = had.size > 0;
      let opt = isIn ? "some" : "all";
      let picks = isIn ? new Set(had) : new Set(ct.rows.map((x, k) => k));
      let memoTxt = memo ? (memo(n) || "") : "";
      const sl = slotGet ? slotGet(n) : null;   // { 列: "早午" }
      const slOpen = new Set();   // 點右邊的 ⌄ 才展開早／午／晚
      const draw = () => {
        if (B.querySelector("#pkMemo")) memoTxt = B.querySelector("#pkMemo").value;
        B.innerHTML = `<div class="segc cf-opt">${[["all", "皆可"], ["noLoad", "無法裝車"], ["some", "只有某幾天可"]].map(([v, l]) => `<button type="button" data-v="${v}" class="${opt === v ? "on" : ""}">${l}</button>`).join("")}</div>
          <div class="clabel">排進這幾列${opt === "some" ? "（點一下勾選／取消）" : ""}</div>
          <div class="cf-rows">${ct.rows.map((x, k) => { const others = splitNames(x.b).filter(m => m !== n); const key = T.ctKey(x.a), cur = (sl && sl[key]) || "全天"; return `<button type="button" class="cf-row ${picks.has(k) ? "on" : ""}" data-k="${k}" ${opt === "some" || sl ? "" : "disabled"}><span class="ck"></span><b>${esc(x.a || "（沒有標題）")}</b>${sl && picks.has(k) && slotRow(x.a) ? `<span class="cf-tg${slOpen.has(key) ? " open" : ""}" data-key="${esc(key)}">${cur !== "全天" ? `<em>${esc(cur)}</em>` : ""}<i></i></span>` : ""}</button>${sl && picks.has(k) && slotRow(x.a) && slOpen.has(key) ? `<div class="cf-slot" data-key="${esc(key)}">${SLOT_OPTS.map(o => `<button type="button" data-s="${o}" class="${cur === "全天" || cur.includes(o) ? "on" : ""}">${o}</button>`).join("")}</div>` : ""}`; }).join("")}</div>
          ${memo ? `<div class="pk-memo"><div class="clabel">備註${T.help("只有你看得到，記一下這個人目前的狀況。例如：製作先給全程 2 位，他是額滿後說可以全程，先請他留時間，之後可能改成裝拆。")}</div><textarea id="pkMemo" class="mg-memo" rows="2" placeholder="例如：先留時間，可能改裝拆">${esc(memoTxt)}</textarea></div>` : ""}
          <div class="mg-pkf">${isIn ? `<button type="button" class="danger" id="pkRm">從表格移除</button>` : ""}<button type="button" class="ghost" id="pkBack">返回</button><button type="button" class="pri" id="pkGo">確定</button></div>`;
        B.querySelectorAll(".cf-opt button").forEach(b => b.onclick = () => {
          opt = b.dataset.v;
          picks = opt === "all" ? new Set(ct.rows.map((x, k) => k)) : opt === "noLoad" ? new Set(ct.rows.map((x, k) => isLoadRow(x.a) ? -1 : k).filter(k => k >= 0)) : new Set(had);
          draw();
        });
        B.querySelectorAll(".cf-row").forEach(b => b.onclick = (e) => {
          const tg = e.target.closest(".cf-tg");
          if (tg) { const key = tg.dataset.key; slOpen.has(key) ? slOpen.delete(key) : slOpen.add(key); draw(); return; }
          if (opt !== "some") return;   // 皆可／無法裝車：日期是固定的，只能展開時段
          const k = +b.dataset.k; picks.has(k) ? picks.delete(k) : picks.add(k); draw();
        });
        B.querySelectorAll(".cf-slot button").forEach(b => b.onclick = () => { const key = b.parentElement.dataset.key, cur = sl[key] || "早午晚", on = new Set(SLOT_OPTS.filter(o => cur.includes(o))); if (on.has(b.dataset.s)) { if (on.size === 1) return; on.delete(b.dataset.s); } else on.add(b.dataset.s); const v = SLOT_OPTS.filter(o => on.has(o)).join(""); if (v.length === 3) delete sl[key]; else sl[key] = v; draw(); });
        B.querySelector("#pkBack").onclick = step1;
        const apply = async (set) => {
          // 名單外的新名字：順便建一筆 Crew，之後Call 人、排班都點得到
          if (set.size && !crew.includes(n)) {
            const go = B.querySelector("#pkGo"); if (go) { go.disabled = true; go.textContent = "加入 Crew 名單中…"; }
            try { await store().create("crew", { "姓名": n }); dirty = true; await loadKind("crew", true); if (T.toast) T.toast(`已把「${n}」加進 Crew 名單`); } catch (e) { console.warn(e); }
          }
          const mt = B.querySelector("#pkMemo") ? B.querySelector("#pkMemo").value.trim() : null;
          ct.rows.forEach((x, k) => { const ns = splitNames(x.b).filter(m => m !== n); if (set.has(k)) ns.push(n); x.b = ns.join("、"); });
          shut();
          if (sl) Object.keys(sl).forEach(key => { if (!ct.rows.some((x, k) => set.has(k) && T.ctKey(x.a) === key)) delete sl[key]; });   // 沒排的列不用記
          if (onApply) { onApply(n, set, set.size ? mt : "", sl ? sl : undefined); return; }
          $("c_tblBox").innerHTML = ctTable();
          if (T.toast) T.toast(set.size ? `已把 ${n} 排進 ${set.size} 列` : `已移除 ${n}`);
        };
        B.querySelector("#pkGo").onclick = () => apply(picks);
        const rm = B.querySelector("#pkRm"); if (rm) rm.onclick = () => { if (!rm.dataset.arm) { rm.dataset.arm = 1; rm.textContent = "再按一次確定移除"; return; } apply(new Set()); };
      };
      draw();
    };
    if (name) step2(name); else step1();
  }
  function bindCase(r, isNew) {
    if ($("c_troupe") && $("c_tt")) $("c_troupe").addEventListener("change", () => { const t0 = (data.troupe || []).find(x => x.id === $("c_troupe").value) || {}; $("c_tt").value = t0["抬頭"] || ""; $("c_tn").value = t0["統編"] || ""; });
    const tb = $("c_tblBox");
    if (tb) tb.onclick = (e) => {
      const rm = e.target.closest("[data-rm]"), add = e.target.closest("[data-add]"), who = e.target.closest("[data-who]");
      if (rm) { ctRead(); const [i, j] = rm.dataset.rm.split(":").map(Number); const ns = splitNames(ct.rows[i].b); ns.splice(j, 1); ct.rows[i].b = ns.join("、"); tb.innerHTML = ctTable(); }
      else if (who) pickCrew(who.dataset.who);
      else if (add) pickCrew();
    };
    if ($("c_need")) { $("c_need").style.display = ""; bindNeedAuto($("c_need"), { need: needOf(r) || (ct.err ? null : T.needMigrate(r["Crew 狀態"] || [], T.needCalc({}, ct.rows, slotsOf(r), r["人力分配"], exclOf(r)).have)) || {}, rows: () => { try { ctRead(); } catch (e) {} return ct.rows || []; }, slots: slotsOf(r), plan: () => ($("c_plan") ? $("c_plan").value : r["人力分配"]), excl: exclOf(r), stt: r["Crew 狀態"] || [] }); }
    [["c_subOn", "c_subBox", "c_td"], ["c_tourOn", "c_tourBox", "c_tour"]].forEach(([ck, box, input]) => { if ($(ck)) $(ck).onchange = () => { $(box).style.display = $(ck).checked ? "" : "none"; if ($(ck).checked) $(input).focus(); }; });
    const regen = () => {   // 新增時：日期改了就重新產生表格（已經填的名字照日期保留）
      if (ct.mode !== "new") return;
      ctRead(); const keep = {}; ct.rows.forEach(x => { if (x.b) keep[x.a] = x.b; });
      ct.rows = T.callRows($("c_s").value, $("c_e").value || $("c_s").value, $("c_l").value).map(x => ({ key: "", a: x[0], b: keep[x[0]] || "" }));
      $("c_tblBox").innerHTML = ctTable();
    };
    $("c_s").onchange = () => { if (!$("c_e").value || $("c_e").value < $("c_s").value) $("c_e").value = $("c_s").value; regen(); };
    $("c_e").onchange = regen; $("c_l").onchange = regen;
    if ($("c_addCrew")) $("c_addCrew").onclick = () => { if (!ct.rows.length) { if (T.toast) T.toast("先填進場日期，表格出現後再加人"); return; } pickCrew(); };
    if ($("c_addRow")) $("c_addRow").onclick = () => { ctRead(); ct.rows.push({ key: "", a: "", b: "" }); $("c_tblBox").innerHTML = ctTable(); };
    if ($("c_fillDays")) $("c_fillDays").onclick = () => {
      ctRead(); const have = new Set(ct.rows.map(x => x.a.replace(/\s*\(.*$/, "").trim()));
      T.callRows($("c_s").value, $("c_e").value, $("c_l").value).forEach(([label]) => { if (!have.has(label.replace(/\s*\(.*$/, "").trim())) ct.rows.push({ key: "", a: label, b: "" }); });
      $("c_tblBox").innerHTML = ctTable();
    };
  }
  const num = (v) => { const t = String(v || "").replace(/[,\s$]/g, ""); return t === "" || isNaN(+t) ? null : +t; };

  async function save(k, id, r) {
    const btn = $("mgSave"), errEl = $("mgErr"); errEl.textContent = "";
    const vals = {}; let content = null;
    if (k === "cases") {
      const name = $("c_name").value.trim(); if (!name) { errEl.textContent = "請填案名"; return; }
      const s = $("c_s").value, e = $("c_e").value || s, l = $("c_l").value;
      if (!s) { errEl.textContent = "請填進場日期"; return; }
      Object.assign(vals, { "案名": name, "進場日期": { start: s, end: e > s ? e : null }, "裝車時間": l ? { start: l } : null });
      if ($("c_troupe")) vals["劇團"] = $("c_troupe").value && $("c_troupe").value !== "__new" ? [$("c_troupe").value] : [];
      if ($("c_venue")) vals["進場地點"] = $("c_venue").value && $("c_venue").value !== "__new" ? [$("c_venue").value] : [];
      if ($("c_lp")) vals["裝車地點"] = $("c_lp").value.trim();
      if ($("c_plan")) vals["人力分配"] = $("c_plan").value.trim();
      if ($("c_tour")) vals["巡演"] = $("c_tourOn").checked ? ($("c_tour").value.trim() || null) : null;
      if (!id) vals["職位"] = "負責人";
      if ($("c_need") && $("c_need")._read) Object.assign(vals, $("c_need")._read());
      if (!vals["Crew 狀態"] || !vals["Crew 狀態"].length) vals["Crew 狀態"] = ["尚未開始"];
      if ($("c_tdr")) { vals["負責人時段費"] = num($("c_tdr").value); vals["負責人整筆費用"] = num($("c_flat").value); }
      if ($("c_td")) vals["負責人姓名"] = $("c_subOn").checked ? ($("c_td").value.trim() || null) : null;
      ctRead();
      if (!id) content = { notes: ["抬頭：", "統編："], table: ct.rows.filter(x => x.a || x.b).map(x => [x.a, x.b]) };
      else if (ct && ct.mode === "google") content = { notes: $("c_notes") ? $("c_notes").value.split("\n") : ct.notes, table: ct.rows.filter(x => x.a || x.b).map(x => [x.a, x.b]) };
    } else {
      for (const [name, type] of T.SCHEMA[k].fields) {
        const el = $("f_" + name); if (!el) continue;
        vals[name] = type === "number" ? num(el.value) : el.value.trim();
      }
      const tf = T.SCHEMA[k].fields[0][0];
      if (!vals[tf]) { errEl.textContent = `請填${tf}`; return; }
    }
    // Notion：自訂的單選值（例如巡演名稱）會自動新增選項；沒有的欄位略過
    btn.disabled = true; btn.textContent = "儲存中…";
    try {
      if (k === "cases" && $("c_tt") && vals["劇團"] && vals["劇團"][0]) {   // 抬頭、統編寫回劇團
        const tid = vals["劇團"][0], t0 = (data.troupe || []).find(x => x.id === tid) || {};
        const tt = $("c_tt").value.trim(), tn = $("c_tn").value.trim();
        if (tt !== (t0["抬頭"] || "") || tn !== (t0["統編"] || "")) {
          try { await store().update("troupe", tid, { "抬頭": tt, "統編": tn }); data.troupe = null; await loadKind("troupe", true); }
          catch (e) { console.warn("抬頭統編沒寫回劇團", e); }   // 寫不回劇團也不影響案子本身
        }
      }
      if (id) {
        await store().update(k, id, vals);
        if (content && T.cfg.mode === "google") await store().update(k, id, { "內容": content });
        if (k === "cases" && ct && ct.mode === "notion") {   // Notion：只把改過的列寫回頁面裡的表格
          const e2 = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const ups = ct.rows.filter(x => x.key && ct.orig[x.key] !== x.a + "\u0001" + x.b).map(x => ({ old_str: `<tr data-b="${x.key}">`, new_str: `<tr data-b="${x.key}"><td><b>${e2(x.a)}</b></td><td>${e2(x.b).replace(/\n/g, "<br>")}</td></tr>` }));
          if (ups.length) { const m = await window.claude.use("mcp"); await m.callTool("Notion", "notion-update-page", { page_id: id, command: "update_content", content_updates: ups }); }
        }
      }
      else await store().create(k, vals, k === "cases" ? content : null);
      dirty = true;
      const md = ov.querySelector(".mg-modal"); if (md) md.remove();
      await loadKind(k, true);
      if (id) { edit(k, id); if (T.toast) T.toast("已儲存"); } else list();
    } catch (e) { errEl.textContent = "儲存失敗：" + ((e && e.message) || e); btn.disabled = false; btn.textContent = id ? "儲存" : "新增"; }
  }

  // 往下拉重新整理：清掉這頁的資料重新向雲端讀
  T.manageRefresh = async () => {
    if (!ov || ov.querySelector(".mg-modal") || $("mgCancel") || ov.querySelector(".ie-ed.open, .kv.ie.ie-inl")) return false;   // 編輯中不重新整理
    const kinds = Object.keys(data); data = {}; fields = {};
    if (reBoard) { busy("換景中，請稍候…"); try { await Promise.all(kinds.map(k => loadKind(k, true))); } catch (e) { fail(e); return true; } reBoard(); }
    else { await Promise.all(kinds.filter(k => k !== tab).map(k => loadKind(k, true).catch(() => {}))); await list(true); }
    return true;
  };
  T.openManage = open;
  T.closeManage = close;
})();
