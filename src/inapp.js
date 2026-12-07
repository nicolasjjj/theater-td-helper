// 劇場幫幫｜在 LINE、Facebook、Instagram 等 App 內建瀏覽器打開時：先請大家改用 Safari / Chrome
// 2026-12-01：Android 一鍵改用 Chrome；iPhone 先試直接跳 Safari，不行再教複製網址；加上 App 畫面預覽；送出使用分析事件
(() => {
  const ua = navigator.userAgent || "";
  const inApp = /\bLine\//i.test(ua) ? "LINE" : /FBAN|FBAV|FB_IAB|Messenger/i.test(ua) ? "Facebook / Messenger" : /Instagram/i.test(ua) ? "Instagram" : /Notion/i.test(ua) ? "Notion" : /MicroMessenger/i.test(ua) ? "WeChat" : "";
  if (!inApp) return;
  // LINE 支援這個參數：會自動改用手機預設的瀏覽器打開
  if (inApp === "LINE" && !/[?&]openExternalBrowser=1/.test(location.search)) {
    const u = new URL(location.href); u.searchParams.set("openExternalBrowser", "1");
    location.replace(u.toString()); return;
  }
  const ios = /iPhone|iPad|iPod/i.test(ua), android = /Android/i.test(ua);
  const br = ios ? "Safari" : "Chrome";
  // seen=1：這個人已經看過功能預覽，換到 Safari／Chrome 後登入頁就不再顯示一次；utm_ 來源標記（例如 IG 首頁連結）也一起帶過去
  const url = (() => { const u = new URL(location.origin + "/"); u.searchParams.set("seen", "1"); try { new URL(location.href).searchParams.forEach((v, k) => { if (/^utm_/.test(k)) u.searchParams.set(k, v); }); } catch (e) {} return u.toString(); })();
  // 使用分析：analytics.js 比這裡晚載入，先排隊，它載入後會一起送出
  const track = (ev, p) => { try { const T = window.__tdh = window.__tdh || {}; (T._phq = T._phq || []).push([ev, Object.assign({ app: inApp, os: ios ? "ios" : android ? "android" : "other" }, p || {})]); } catch (e) {} };
  // 直接跳到外部瀏覽器的網址：只有 Android 有用（2026-12-01 實測：iPhone 的 IG、Messenger 都會擋 x-safari-https，按了沒反應，所以 iPhone 不放這顆按鈕）
  const outUrl = android
    ? `intent://${location.host}/${url.slice(url.indexOf("?"))}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`
    : "";
  const show = () => {
    // 已看過預覽：同一個瀏覽器按「繼續」後的登入頁不再重複；網址加上 seen=1，用「⋯ 在 Safari 打開」時也會帶過去
    window.__tdhPeekSeen = true;
    try { const u = new URL(location.href); if (u.searchParams.get("seen") !== "1") { u.searchParams.set("seen", "1"); history.replaceState(history.state, "", u.toString()); } } catch (e) {}
    const ov = document.createElement("div"); ov.id = "tdhInApp";
    ov.innerHTML = `<style>
      #tdhInApp{position:fixed;inset:0;z-index:2147483000;background:#f4f1ea;color:#1d1b18;font-family:-apple-system,"PingFang TC","Noto Sans TC",sans-serif;overflow:auto;padding:calc(22px + env(safe-area-inset-top)) 20px 40px}
      #tdhInApp .hd{display:flex;align-items:center;gap:12px;margin-bottom:14px}
      #tdhInApp .ic{width:48px;height:48px;border-radius:12px;display:block}
      #tdhInApp .nm{font-size:19px;font-weight:800;line-height:1.2}#tdhInApp .nm small{display:block;font-size:13px;font-weight:400;color:#6e685f;margin-top:2px}
      #tdhInApp .ia-slogan{all:unset;display:block;font-size:23px;font-weight:800;line-height:1.3;margin:2px 0 4px;color:#2f5d50}
      #tdhInApp .ia-slogan2{all:unset;display:block;font-size:14.5px;line-height:1.5;color:#4a453e;margin-bottom:12px}
      #tdhInApp .peek{display:flex;gap:10px;overflow-x:auto;margin:4px -20px 16px;padding:2px 20px 6px;scroll-snap-type:x mandatory;scrollbar-width:none}
      #tdhInApp .peek::-webkit-scrollbar{display:none}
      #tdhInApp .peek figure{margin:0;flex:0 0 33%;scroll-snap-align:start}
      #tdhInApp .peek img{width:100%;display:block;border-radius:14px}
      #tdhInApp .peek figcaption{font-size:12px;color:#4a453e;text-align:center;margin-top:6px;font-weight:600}
      #tdhInApp h1{font-size:21px;margin:0 0 6px;font-weight:800}
      #tdhInApp p{font-size:15px;line-height:1.65;margin:0 0 12px;color:#4a453e}
      #tdhInApp b{color:#2f5d50}
      #tdhInApp button{width:100%;border:0;border-radius:14px;padding:15px;font:inherit;font-size:16.5px;font-weight:700;background:#2f5d50;color:#fff;cursor:pointer}
      #tdhInApp .box{background:#fff;border:1.5px solid #e4ded2;border-radius:16px;padding:14px 16px;margin:14px 0}
      #tdhInApp .box h2{font-size:15px;margin:0 0 8px}
      #tdhInApp ol{margin:0 0 10px;padding-left:22px;font-size:15px;line-height:1.85}
      #tdhInApp .url{font-size:14px;background:#f4f1ea;border-radius:10px;padding:10px 12px;word-break:break-all;margin:8px 0 10px}
      #tdhInApp .ghost{background:#e7efe9;color:#2f5d50}
      #tdhInApp .hint{display:none;font-size:14px;color:#9a4f0f;background:#fbe8d8;border-radius:10px;padding:9px 12px;margin:10px 0 0}
      #tdhInApp .skip{background:transparent;color:#8a8378;font-weight:400;font-size:13.5px;text-decoration:underline;margin-top:6px}
      @media (prefers-color-scheme:dark){#tdhInApp .ia-slogan{color:#8cc7ad}#tdhInApp .ia-slogan2{color:#c9c3b8}#tdhInApp{background:#1b1a18;color:#eee}#tdhInApp p,#tdhInApp .peek figcaption{color:#c9c3b8}#tdhInApp .box{background:#262522;border-color:#3a3833}#tdhInApp .url{background:#1b1a18}#tdhInApp b{color:#8cc7ad}#tdhInApp .ghost{background:#2c3a33;color:#bfe3d0}}
    </style>
    <div class="hd"><img class="ic" src="/icon-192.png?v=3" alt=""><div class="nm">劇場幫幫<small>給劇場人的案子管理工具</small></div></div>
    <div class="ia-slogan">一個 App 搞定所有案子管理</div>
    <div class="ia-slogan2">Call 人、排班、打卡、時段表、日曆，全部在同一個地方</div>
    <div class="peek" aria-label="App 畫面預覽">
      <figure><img src="/peek/1.jpg?v=5" alt="Call 人" loading="lazy"><figcaption>Call 人：勾案子、複製訊息</figcaption></figure>
      <figure><img src="/peek/2.jpg?v=5" alt="打卡" loading="lazy"><figcaption>每天打卡，段數自動算</figcaption></figure>
      <figure><img src="/peek/3.jpg?v=5" alt="時段表" loading="lazy"><figcaption>時段表一鍵變 Google 試算表</figcaption></figure>
    </div>
    <h1>用 ${br} 打開就能開始</h1>
    <p>你現在在 <b>${inApp}</b> 裡面的瀏覽器，這裡記不住登入，Google 登入也常常失敗。換到 ${br} 只要一下下。</p>
    ${outUrl ? `<button id="tdhIAGo">用 ${br} 打開</button><div class="hint" id="tdhIAHint">沒有跳過去嗎？用下面的方法，一樣很快。</div>` : ""}
    <div class="box">
      <h2>${outUrl ? "沒反應的話：" : "方法一：用「⋯」選單"}</h2>
      <ol><li>按右上角或右下角的「⋯」</li><li>選「${ios ? "在外部瀏覽器開啟／在 Safari 中打開" : "用瀏覽器開啟／在 Chrome 中開啟"}」</li></ol>
      ${outUrl ? `<p style="font-size:14px;margin:0">找不到的話，複製網址到 ${br} 貼上：</p>` : `<h2 style="margin-top:14px">方法二：複製網址</h2><p style="font-size:14px;margin:0">按下面的按鈕，打開 ${br}，在上方網址列貼上：</p>`}
      <div class="url">${url}</div>
      <button class="${outUrl ? "ghost" : ""}" id="tdhIACopy">複製網址</button></div>
    <button class="skip" id="tdhIASkip">我知道了，還是在這裡繼續</button>`;
    document.body.appendChild(ov);
    track("inapp_wall_shown");
    const go = ov.querySelector("#tdhIAGo");
    if (go) go.onclick = () => {
      track("inapp_open_clicked");
      let left = false; const onHide = () => { left = true; };
      document.addEventListener("visibilitychange", onHide, { once: true });
      location.href = outUrl;
      setTimeout(() => {
        document.removeEventListener("visibilitychange", onHide);
        if (!left && document.visibilityState === "visible") { ov.querySelector("#tdhIAHint").style.display = "block"; track("inapp_open_failed"); }
      }, 1600);
    };
    ov.querySelector("#tdhIACopy").onclick = async (e) => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText(url); }
      catch (x) { const t = document.createElement("textarea"); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (y) {} t.remove(); }
      b.textContent = "已複製！到 " + br + " 貼上";
      track("inapp_copy_clicked");
    };
    ov.querySelector("#tdhIASkip").onclick = () => { track("inapp_skip_clicked"); ov.remove(); };
  };
  if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
})();
