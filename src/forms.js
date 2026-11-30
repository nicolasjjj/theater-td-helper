// 劇場幫幫｜一鍵填好製作的 Google 表單
// 1. 技術頭在 iPhone 用「捷徑」（或電腦書籤）讀一次製作表單的題目 → 存成範本（只有題目，沒有任何人的資料）
// 2. Crew 點「?f=表單代號」的連結 → 用自己的資料卡對應題目 → 打開「已經填好」的 Google 表單 → 自己檢查、上傳影本、送出
// 填好的資料從 Crew 的手機直接交給 Google，劇場幫幫的伺服器不經手。
(() => {
  const T = window.__tdh = window.__tdh || {};
  const SITE = "https://theater-helper.j7897063.workers.dev";
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const toast = (m) => T.toast && T.toast(m);
  const formUrl = (id) => `https://docs.google.com/forms/d/e/${id}/viewform`;
  const crewLink = (id) => `${SITE}/?f=${id}`;

  // ---------- 讀題目的程式（貼進 iPhone 捷徑或書籤） ----------
  const CORE = `var d=window.FB_PUBLIC_LOAD_DATA_;if(!d){try{var ss=document.getElementsByTagName('script');for(var k=0;k<ss.length;k++){var tx=ss[k].textContent||'';var p=tx.indexOf('FB_PUBLIC_LOAD_DATA_');if(p>=0){var a=tx.indexOf('[',p),b=tx.lastIndexOf(']');if(a>0&&b>a){d=JSON.parse(tx.slice(a,b+1));break}}}}catch(err){}}var m=location.pathname.match(/\\/forms\\/d\\/e\\/([^\\/]+)/);if(!d||!m){R(0)}else{var T={0:'short',1:'para',2:'radio',3:'select',4:'check',5:'scale',7:'grid',9:'date',10:'time',13:'file'};var q=(d[1][1]||[]).map(function(x){var e=(x[4]||[])[0]||[];return[x[1]||'',T[x[3]]||('t'+x[3]),e[0]||0,(e[1]||[]).map(function(o){return o[0]}).filter(function(o){return o}),e[2]?1:0]}).filter(function(x){return x[2]});R('${SITE}/#ftpl='+encodeURIComponent(JSON.stringify({i:m[1],t:String(d[1][8]||d[3]||'').trim(),q:q})))}`;
  // 捷徑：把題目直接傳到劇場幫幫存好，只回傳短網址給「打開 URL」（網址太長 iPhone 會打不開）
  const SHORTCUT_JS = `function R(u){if(!u){completion('${SITE}/#ftpl=none');return}var j=decodeURIComponent(u.split('#ftpl=')[1]);fetch('${SITE}/api/forms',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({t:JSON.parse(j)})}).then(function(r){return r.json()}).then(function(x){completion(x&&x.t?'${SITE}/#fsaved='+x.t.i:'${SITE}/#ftpl=none')}).catch(function(){completion('${SITE}/#ftpl=none')})}${CORE}`;
  const BOOKMARK_JS = `javascript:(function(){function R(u){if(!u){alert('這頁不是 Google 表單，或還沒登入 Google');return}location.href=u}${CORE}})()`;

  // ---------- 範本 ----------
  async function api(path, body) {
    const tok = await T.google.session();
    const r = await fetch("/api/forms" + path, { method: body ? "POST" : "GET", headers: Object.assign({ Authorization: "Bearer " + tok }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(j.detail || j.error || ("伺服器 " + r.status));
    return j;
  }
  const getTpl = async (id) => { const r = await fetch("/api/forms/" + encodeURIComponent(id)); if (r.status === 404) return null; const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.detail || j.error || ("伺服器 " + r.status)); return j.t; };
  async function saveTpl(t) {
    let tok = ""; try { if (T.cfg && T.cfg.mode === "google" && T.google) tok = await T.google.session(); } catch (e) {}
    const r = await fetch("/api/forms", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, tok ? { Authorization: "Bearer " + tok } : {}), body: JSON.stringify({ t }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.detail || j.error || ("伺服器 " + r.status));
    return j.t;
  }
  // 貼上的連結 → 表單代號（forms.gle 短網址要問伺服器轉址到哪）
  async function idOfLink(s) {
    s = String(s || "").trim();
    let m = s.match(/\/forms\/d\/e\/([\w-]{20,})/); if (m) return m[1];
    m = s.match(/[?&]f=([\w-]{20,})/); if (m) return m[1];
    if (/^https:\/\/forms\.gle\//.test(s)) { const r = await fetch("/api/form?u=" + encodeURIComponent(s)).then(x => x.json()).catch(() => ({})); m = String(r.url || "").match(/\/forms\/d\/e\/([\w-]{20,})/); if (m) return m[1]; }
    if (/^[\w-]{30,}$/.test(s)) return s;
    return "";
  }

  // ---------- 題目 → 資料卡的哪一格 ----------
  const FILE_HINT = [[/正面/, "idFront"], [/反面|背面/, "idBack"], [/身分證|身份證/, "idFront"], [/存摺|帳戶|銀行/, "bankbook"], [/護照/, "passport"], [/照片|大頭|個人照/, "photo"]];
  const FILE_NAME = { idFront: "身分證正面.jpg", idBack: "身分證反面.jpg", bankbook: "存摺封面.jpg", passport: "護照.jpg", photo: "個人照.jpg" };
  function mapForm(tpl, me) {
    me = me || {};
    const role = (T.cfg && T.cfg.role) || "";
    const bank = () => [me.bankCode ? `(${me.bankCode})` : "", me.bankName || "", me.branch || ""].filter(Boolean).join(" ").trim();
    const dietTxt = () => [me.diet, (me.noEat || []).length ? "不吃" + me.noEat.join("、") : "", me.allergy].filter(Boolean).join("；");
    return (tpl.q || []).map(([title, type, entry, opts, req]) => {
      const t = String(title || "").toLowerCase(), has = (re) => re.test(t);
      const out = { title, type, entry, req: !!req, vals: [], st: "self", note: "" };
      const set = (v, k) => { if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) { out.st = "missing"; out.need = k; return out; } out.vals = Array.isArray(v) ? v : [String(v)]; out.st = "auto"; out.key = k; return out; };
      const pick = (want) => {   // 選擇題：資料卡的值對到選項
        // 「=不牛」這種寫法代表要整個選項就是「不牛」（或「不牛/…」），避免「不牛」誤中「不牛奶」
        const hit = opts.filter(o => want.some(w => { if (!w) return false; o = String(o); if (w[0] === "=") { const x = w.slice(1); return o === x || o.startsWith(x + "/") || o.startsWith(x + "、"); } return o.includes(w); }));
        if (!hit.length) return null;
        return type === "check" ? hit : [hit[0]];
      };
      if (type === "file") {
        const k = (FILE_HINT.find(([re]) => re.test(title)) || [])[1];
        out.st = "file"; out.note = k && me.files && me.files[k] ? `從「我的雲端硬碟 › 劇場幫幫 › 我的資料」選「${FILE_NAME[k]}」` : k ? "資料卡還沒存這張照片，要從手機相簿選" : "要自己上傳";
        return out;
      }
      if (has(/疾病|病史|健康狀況|藥物|身心|懷孕/)) { out.st = "skip"; out.note = "健康相關，請自己決定要不要填"; return out; }
      if (has(/受益人/)) {
        if (has(/關係/) && !has(/姓名|名字/)) return set(me.benRel, "benRel");
        if (has(/電話|手機/) && !has(/姓名|名字/)) return set(me.benPhone, "benPhone");
        if (has(/關係|電話/)) return set([me.benName, me.benRel, me.benPhone].every(Boolean) ? [me.benName, me.benRel, me.benPhone].join("／") : "", "benName");
        return set(me.benName, "benName");
      }
      if (has(/英文|拼音|english/)) return set(me.enName, "enName");
      if (has(/地址|住址|通訊處|戶籍/)) {   // 地址要先判斷：「戶籍地址（請填身分證背面）」不能被當成身分證字號
        if (has(/通訊|聯絡|居住|現居|郵寄|寄送/) || !has(/戶籍/)) {
          if (!me.mailAddr && has(/相同|免填|同上/)) { out.st = "same"; out.note = "跟戶籍地址一樣，免填"; return out; }
          return set(me.mailAddr || me.regAddr, me.mailAddr ? "mailAddr" : "regAddr");
        }
        return set(me.regAddr, "regAddr");
      }
      if (has(/身分證|身份證|統一證號/)) return set(me.idNo, "idNo");
      if (has(/生日|出生/)) return set(type === "date" ? me.birthday : String(me.birthday || "").replace(/-/g, "/"), "birthday");
      if (has(/戶名/)) return set(me.accName, "accName");
      if (has(/代碼/) && has(/銀行/) && !has(/名稱|分行|帳/)) return set(me.bankCode, "bankCode");
      if (has(/名稱|分行|資訊/) && has(/銀行|分行|匯款/)) return set(bank(), "bankName");
      if (has(/帳號|帳戶/)) return set(me.accNo, "accNo");
      if (has(/銀行/)) return set(bank(), "bankName");
      if (has(/信箱|e-?mail|電子郵件/)) return set(me.email, "email");
      if (has(/手機|電話|聯絡方式/)) return set(me.phone, "phone");
      if (has(/職稱|職務|職位|擔任/)) return set(role, "role");
      if (has(/姓名|名字/)) return set(me.name, "name");
      if (has(/飲食|吃|素|葷|餐|過敏/)) {
        if (["check", "radio", "select"].includes(type)) {
          const d = String(me.diet || ""), want = [];
          if (d && d !== "葷食") want.push(d.replace(/（.*）/, ""), ...(d.includes("全素") ? ["全素", "嚴格素", "純素"] : []));
          (me.noEat || []).forEach(x => want.push("不吃" + x, "=不" + x, "不能吃" + x));
          if (!want.length && (d === "葷食" || !d) && !me.allergy) want.push("無特殊", "不挑食", "葷");
          const p = pick(want);
          if (!p) { out.st = d || (me.noEat || []).length ? "self" : "missing"; out.need = "diet"; out.note = d ? "選項對不上，請自己勾" : ""; return out; }
          out.vals = p; out.st = "auto"; out.key = "diet";
          if (me.allergy) out.note = `記得在「其他」補上：${me.allergy}`;
          return out;
        }
        return set(dietTxt(), "diet");
      }
      return out;
    });
  }
  function prefillUrl(tpl, rows, me) {
    const p = new URLSearchParams(); p.append("usp", "pp_url");
    if (me && me.email) p.append("emailAddress", me.email);   // 表單內建的「收集電子郵件」欄位
    rows.filter(r => r.st === "auto").forEach(r => r.vals.forEach(v => p.append("entry." + r.entry, v)));
    return formUrl(tpl.i) + "?" + p.toString();
  }

  // ---------- 傳訊息（Messenger、LINE 都能用：手機用分享，電腦用複製） ----------
  async function shareText(text) {
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(text); toast("已複製，貼到 Messenger 或 LINE"); } catch (e) { prompt("複製這段文字：", text); }
  }
  T.shareText = shareText;
  const crewMsg = (tpl, caseTitle) => `${caseTitle ? `《${caseTitle}》` : ""}${tpl.t ? tpl.t : "個人資料收集"}\n\n有用劇場幫幫的，點這裡一鍵填好（資料卡填過的話大約一分鐘）：\n${crewLink(tpl.i)}\n\n沒有用劇場幫幫的，直接填這份表單：\n${formUrl(tpl.i)}\n\n填好跟我說一聲，謝謝！`;

  // ---------- 畫面 ----------
  const css = document.createElement("style");
  css.textContent = `
  .fm-sec{background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:6px 14px;margin-bottom:12px}
  .fm-sec h2{font-size:14px;font-weight:700;margin:8px 0 4px;display:flex;align-items:center;gap:8px}
  .fm-sec h2 i{font-style:normal;font-size:12px;font-weight:600;color:var(--muted)}
  .fm-q{padding:9px 0;border-bottom:1px solid var(--line);font-size:14px;line-height:1.55}.fm-q:last-child{border-bottom:0}
  .fm-q .t{color:var(--muted);font-size:12.5px}.fm-q .v{font-weight:600;word-break:break-all}.fm-q .n{font-size:12px;color:#c0803a;margin-top:2px}
  .fm-q .fix{border:0;background:transparent;color:var(--accent);font:inherit;font-size:12.5px;font-weight:700;padding:0;cursor:pointer;margin-left:4px}
  .fm-ok h2{color:var(--accent)}.fm-file h2{color:#3B6EA5}.fm-self h2{color:#c0803a}
  .fm-go{display:block;width:100%;border:0;border-radius:14px;padding:14px;font:inherit;font-size:16px;font-weight:700;background:var(--accent);color:var(--accent-ink,#fff);cursor:pointer;margin:6px 0 8px;text-align:center;text-decoration:none}
  .fm-go.ghost{background:transparent;color:var(--ink);border:1.5px solid var(--line)}
  .tdh-ov a.fm-go{color:var(--accent-ink,#fff)}.tdh-ov a.fm-go.ghost{color:var(--ink)}
  .fm-small{font-size:12.5px;color:var(--muted);line-height:1.65;margin:4px 2px 12px}
  .fm-code{display:block;width:100%;box-sizing:border-box;font:12px/1.5 ui-monospace,Menlo,monospace;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px;color:var(--ink);height:96px;margin:6px 0 8px;resize:none}
  .fm-steps{margin:0;padding-left:20px;font-size:14px;line-height:1.8}.fm-steps b{color:var(--accent)}
  .fm-sel{width:100%;height:46px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);font:inherit;font-size:16px;padding:0 10px;margin:6px 0}`;
  document.head.appendChild(css);

  function shell(title, cls) {
    const ov = document.createElement("div"); ov.className = "tdh-ov ph-no-capture fm-ov " + (cls || "");
    ov.innerHTML = `<div class="tdh-in"><div class="tdh-head"><button class="tdh-back" data-close aria-label="返回"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><h1>${esc(title)}</h1></div><div class="fm-body"></div></div>`;
    document.body.appendChild(ov);
    ov.querySelector("[data-close]").onclick = () => ov.remove();
    return [ov, ov.querySelector(".fm-body")];
  }

  // 技術頭：怎麼在 iPhone 讀一次題目
  function guide() {
    const [, b] = shell("讀取製作的表單");
    b.innerHTML = `<div class="fm-small">每份製作表單只要讀一次題目，之後大家點同一個連結就能一鍵填好。讀到的只有題目，沒有任何人的資料。</div>
      <div class="fm-sec"><h2>iPhone：建立「讀表單」捷徑（只要做一次）</h2>
        <ol class="fm-steps">
          <li>先到 iPhone 的 <b>設定 › App › 捷徑 › 進階</b>，打開 <b>允許執行腳本</b>（舊版 iOS 在 設定 › 捷徑 › 進階）。</li>
          <li>打開「捷徑」App，按右上角 <b>＋</b>，名稱取作 <b>劇場幫幫讀表單</b>。</li>
          <li>搜尋並加入動作 <b>在網頁上執行 JavaScript</b>。點開它裡面的程式，<b>全部刪掉</b>，貼上下面複製的這段。</li>
          <li>再搜尋並加入動作 <b>打開 URL</b>，網址那格會自動帶「JavaScript 結果」。</li>
          <li>點最上面名稱旁的 <b>⌄</b> → <b>詳細資訊</b>，打開 <b>在分享表單中顯示</b>，按完成。</li>
          <li>回到捷徑，最上面會出現「接收 <b>任何</b> 輸入，來自 分享表單」，點「任何」，只勾 <b>Safari 網頁</b>。</li>
        </ol>
        <textarea class="fm-code" readonly id="fmSc">${esc(SHORTCUT_JS)}</textarea>
        <button class="fm-go ghost" data-copy="fmSc">複製這段程式</button></div>
      <div class="fm-sec"><h2>每次收到製作的表單</h2>
        <ol class="fm-steps">
          <li>一定要在 <b>Safari</b> 打開表單。在 Messenger、LINE 裡點開的是它們內建的瀏覽器，捷徑不會出現：要按右下角或右上角的 <b>⋯／指南針</b>，選「<b>在 Safari 中打開</b>」。</li>
          <li>確認已經登入 Google、看得到題目。</li>
          <li>按 Safari 下方的分享 → 滑到最下面 → <b>劇場幫幫讀表單</b>。找不到的話按最下面的「編輯動作…」把它加進來。第一次會問要不要允許，按允許。</li>
          <li>會跳回劇場幫幫，選這份表單是哪個案子，就會產生給 Crew 的訊息。</li>
        </ol></div>
      <div class="fm-sec"><h2>用電腦的話</h2>
        <div class="fm-small" style="margin:4px 0">把下面這段存成瀏覽器書籤的網址，在表單頁面點一下那個書籤就好。</div>
        <textarea class="fm-code" readonly id="fmBm">${esc(BOOKMARK_JS)}</textarea>
        <button class="fm-go ghost" data-copy="fmBm">複製書籤程式</button></div>
      <div class="fm-sec"><h2>也可以直接貼連結試試</h2>
        <div class="fm-small" style="margin:4px 0">如果製作的表單「不用登入」就能填，直接貼連結也讀得到。</div>
        <input class="fm-sel" id="fmLink" placeholder="貼上 Google 表單連結" autocomplete="off">
        <button class="fm-go" id="fmTry">讀取題目</button><div class="fm-small" id="fmMsg"></div></div>`;
    b.querySelectorAll("[data-copy]").forEach(x => x.onclick = async () => { const ta = b.querySelector("#" + x.dataset.copy); try { await navigator.clipboard.writeText(ta.value); toast("已複製"); } catch (e) { ta.select(); document.execCommand("copy"); toast("已複製"); } });
    b.querySelector("#fmTry").onclick = async () => {
      const msg = b.querySelector("#fmMsg"); msg.textContent = "讀取中…";
      try {
        const r = await fetch("/api/form?u=" + encodeURIComponent(b.querySelector("#fmLink").value.trim())).then(x => x.json());
        if (!r.ok) { msg.textContent = r.login ? "這份表單要登入 Google 才看得到題目，請用上面的捷徑讀。" : (r.detail || "讀不到"); return; }
        const id = (String(r.url).match(/\/forms\/d\/e\/([\w-]+)/) || [])[1];
        const t = { i: id, t: r.title || "", q: r.items.filter(x => x.entry).map(x => [x.title, x.type, x.entry, x.options || [], x.required ? 1 : 0]) };
        b.closest(".fm-ov").remove(); gotTemplate(t);
      } catch (e) { msg.textContent = "讀不到：" + (e.message || e); }
    };
  }

  // 讀到題目之後：存成範本、選案子、產生給 Crew 的訊息
  async function gotTemplate(raw, saved) {
    const [ov, b] = shell("讀到表單了");
    b.innerHTML = `<div class="fm-small">存檔中…</div>`;
    let tpl;
    try { tpl = saved ? raw : await saveTpl(raw); } catch (e) { b.innerHTML = `<div class="fm-small">沒有存成功：${esc(e.message || e)}</div>`; return; }
    let cases = [];
    try { cases = (await T.store().list("cases")).filter(c => !c["封存"]).sort((a, x) => String(((x["進場日期"] || {}).start) || "").localeCompare(String(((a["進場日期"] || {}).start) || ""))).slice(0, 30); } catch (e) {}
    const rows = mapForm(tpl, T.profile && T.profile.load());
    const n = (st) => rows.filter(r => r.st === st).length;
    b.innerHTML = `<div class="fm-sec"><h2>${esc(tpl.t || "（沒有標題）")}</h2><div class="fm-small" style="margin:2px 0 8px">共 ${tpl.q.length} 題・用你的資料卡試算：可以自動填 ${n("auto")} 題、要上傳 ${n("file")} 題、要自己填 ${rows.length - n("auto") - n("file")} 題</div></div>
      <div class="fm-sec"><h2>這是哪個案子的表單？</h2>
        <select class="fm-sel" id="fmCase"><option value="">（先不選）</option>${cases.map(c => `<option value="${esc(c.id)}">${esc(c["案名"] || "（沒有案名）")}${(c["進場日期"] || {}).start ? "・" + esc(String(c["進場日期"].start).slice(5).replace("-", "/")) : ""}</option>`).join("")}</select>
        <div class="fm-small" style="margin:2px 0 6px">選了之後，案子頁會出現「資料繳交」清單，看得到誰交了。</div></div>
      <button class="fm-go" id="fmSend">傳給 Crew</button>
      <button class="fm-go ghost" id="fmMine">我自己也要填</button>
      <div class="fm-small">給 Crew 的訊息會附兩個連結：用劇場幫幫的人一鍵填好；沒用的人照原本的表單填。Messenger、LINE 都可以貼。</div>`;
    const caseOf = () => cases.find(c => c.id === b.querySelector("#fmCase").value);
    b.querySelector("#fmCase").onchange = async () => {
      const c = caseOf(); if (!c) return;
      try { await T.store().update("cases", c.id, { "製作資料表單": JSON.stringify({ i: tpl.i, t: tpl.t }) }); toast("已連到這個案子"); } catch (e) { toast("沒有存成功：" + (e.message || e)); }
    };
    b.querySelector("#fmSend").onclick = () => { const c = caseOf(); shareText(crewMsg(tpl, c && c["案名"])); };
    b.querySelector("#fmMine").onclick = () => { ov.remove(); fill(tpl.i); };
  }

  function whenReady(fn) { let n = 0; const t = setInterval(() => { if (ready() || ++n > 120) { clearInterval(t); fn(); } }, 700); }
  async function savedOnly(raw, saved) {
    const [ov, b] = shell("讀到表單了");
    ov.style.zIndex = 10001;
    b.innerHTML = `<div class="fm-small">存檔中…</div>`;
    let tpl; try { tpl = saved ? raw : await saveTpl(raw); } catch (e) { b.innerHTML = `<div class="fm-small">沒有存成功：${esc(e.message || e)}</div>`; return; }
    b.innerHTML = `<div class="fm-sec"><h2>${esc(tpl.t || "製作的表單")}</h2><div class="fm-small" style="margin:2px 0 8px">共 ${tpl.q.length} 題，題目已經存好了（只有題目，沒有任何人的資料）。</div></div>
      <button class="fm-go" id="fmCopy">複製表單連結</button>
      <div class="fm-small">接下來回到<b>主畫面上的劇場幫幫</b>，打開這個案子，在「資料收集」貼上這個連結，就能傳給 Crew、記錄誰交了。<br>（這一頁是在 Safari 打開的，跟主畫面的劇場幫幫是分開的，不用在這裡登入。）</div>
      <button class="fm-go ghost" id="fmSend2">直接傳給 Crew</button>`;
    b.querySelector("#fmCopy").onclick = async () => { const u = formUrl(tpl.i); try { await navigator.clipboard.writeText(u); toast("已複製表單連結"); } catch (e) { prompt("複製這個連結：", u); } };
    b.querySelector("#fmSend2").onclick = () => shareText(crewMsg(tpl, ""));
  }
  // 案子頁：貼上表單連結 → 連到這個案子
  async function linkCase(c, s) {
    const id = await idOfLink(s);
    if (!id) throw new Error("看不懂這個連結，請貼完整的表單網址");
    const tpl = await getTpl(id);
    if (!tpl) throw new Error("這份表單還沒讀過題目：請先在 Safari 打開表單，用「劇場幫幫讀表單」捷徑讀一次");
    c["製作資料表單"] = JSON.stringify({ i: tpl.i, t: tpl.t });
    await T.store().update("cases", c.id, { "製作資料表單": c["製作資料表單"] });
    return tpl;
  }
  // Crew：一鍵填表
  async function fill(id) {
    const [ov, b] = shell("一鍵填表");
    b.innerHTML = `<div class="fm-small">讀取表單…</div>`;
    let tpl = null;
    try { tpl = await getTpl(id); } catch (e) { b.innerHTML = `<div class="fm-small">讀不到：${esc(e.message || e)}</div>`; return; }
    if (!tpl) {
      b.innerHTML = `<div class="fm-small">這份表單還沒有人讀過題目，所以沒辦法自動填。<br>請找傳表單給你的技術頭，在劇場幫幫讀一次這份表單；或直接打開表單自己填。</div><a class="fm-go" href="${formUrl(id)}" target="_blank" rel="noopener">直接打開表單</a>`;
      return;
    }
    const me = T.profile && T.profile.load();
    if (!me || !me.agreed) {
      b.innerHTML = `<div class="fm-sec"><h2>${esc(tpl.t)}</h2><div class="fm-small" style="margin:4px 0 8px">先填好你的資料卡，之後每份製作的表單都能一鍵帶入。資料卡只存在你的手機和你自己的 Google 雲端硬碟。</div></div><button class="fm-go" id="fmMe">先填資料卡</button><a class="fm-go ghost" href="${formUrl(id)}" target="_blank" rel="noopener">不用了，直接打開表單</a>`;
      b.querySelector("#fmMe").onclick = () => { ov.remove(); T.profile.open(); const iv = setInterval(() => { if (!document.querySelector(".me-ov")) { clearInterval(iv); fill(id); } }, 800); };
      return;
    }
    draw();
    function draw() {
      const me2 = T.profile.load() || {}, rows = mapForm(tpl, me2);
      const LB = Object.fromEntries((T.profile.FIELDS || []).map(f => [f[0], f[1]]));
      const secret = (r) => ["idNo", "accNo", "passportNo"].includes(r.key);
      const show = (r) => r.vals.map(v => secret(r) ? String(v).slice(0, 1) + "•••••" + String(v).slice(-4) : v).join("、");
      const auto = rows.filter(r => r.st === "auto"), files = rows.filter(r => r.st === "file"), self = rows.filter(r => !["auto", "file"].includes(r.st));
      const missing = rows.filter(r => r.st === "missing" && r.need);
      b.innerHTML = `<div class="fm-sec"><h2>${esc(tpl.t || "製作的表單")}</h2><div class="fm-small" style="margin:2px 0 8px">按下面的按鈕，會打開已經幫你填好的表單。<b>請檢查一遍</b>，上傳照片、補完沒填的，再自己按「提交」。</div></div>
        ${missing.length ? `<div class="me-ban" style="display:block">資料卡還缺：${[...new Set(missing.map(r => LB[r.need] || r.need))].join("、")}　<button class="fix fm-q" id="fmFix" style="border:0;padding:0;background:none;color:var(--accent);font-weight:700;font:inherit">去補 ›</button></div>` : ""}
        <button class="fm-go" id="fmOpen">打開已填好的表單</button>
        <div class="fm-sec fm-ok"><h2>會自動填好<i>${auto.length} 題</i></h2>${auto.map(r => `<div class="fm-q"><div class="t">${esc(r.title)}</div><div class="v">${esc(show(r))}</div>${r.note ? `<div class="n">${esc(r.note)}</div>` : ""}</div>`).join("") || `<div class="fm-q t">沒有</div>`}</div>
        ${files.length ? `<div class="fm-sec fm-file"><h2>要自己上傳<i>${files.length} 題</i></h2>${files.map(r => `<div class="fm-q"><div class="t">${esc(r.title)}</div><div class="n" style="color:var(--muted)">${esc(r.note)}</div></div>`).join("")}</div>` : ""}
        ${self.length ? `<div class="fm-sec fm-self"><h2>要自己填<i>${self.length} 題</i></h2>${self.map(r => `<div class="fm-q"><div class="t">${esc(r.title)}</div>${r.note ? `<div class="n">${esc(r.note)}</div>` : ""}</div>`).join("")}</div>` : ""}
        <button class="fm-go ghost" id="fmDone">我送出了，通知技術頭</button>
        <div class="fm-small">填好的資料是從你的手機直接交給 Google 表單，劇場幫幫不會經手或保存。</div>`;
      const fx = b.querySelector("#fmFix"); if (fx) fx.onclick = () => { T.profile.open(); const iv = setInterval(() => { if (!document.querySelector(".me-ov")) { clearInterval(iv); draw(); } }, 800); };
      b.querySelector("#fmOpen").onclick = () => { window.open(prefillUrl(tpl, rows, me2), "_blank", "noopener"); };
      b.querySelector("#fmDone").onclick = () => shareText(`我已經填好「${tpl.t || "資料表單"}」了 ✅`);
    }
  }

  // ---------- 案子頁：製作資料表單＋繳交清單 ----------
  const parseJ = (s, d) => { try { return JSON.parse(s || "") || d; } catch (e) { return d; } };
  function caseHtml(c, names) {
    const f = parseJ(c["製作資料表單"], null), done = parseJ(c["資料繳交"], []);
    if (!f) return `<div class="mg-h"><span>資料收集</span>${T.help ? T.help("製作寄來個人資料的 Google 表單時，在 iPhone 用捷徑讀一次題目，大家就能用劇場幫幫一鍵填好。") : ""}</div><div class="fm-sec" style="margin-top:6px"><div class="fm-small" style="margin:6px 0">還沒有連結製作的資料表單。讀過題目的表單，把連結貼在這裡：</div><input class="fm-sel" id="fmPaste" placeholder="貼上 Google 表單連結" autocomplete="off"><button type="button" class="fm-go" id="fmLinkBtn">連到這個案子</button><div class="fm-small" id="fmLinkMsg" style="margin:0 2px 6px"></div><button type="button" class="fm-go ghost" id="fmGuide">怎麼讀取製作的表單</button></div>`;
    const list = names.length ? names : [];
    const n = list.filter(x => done.includes(x)).length;
    return `<div class="mg-h"><span>資料收集</span><span style="font-size:12.5px;color:var(--muted);font-weight:600">${n} / ${list.length} 已交</span></div>
      <div class="fm-sec" style="margin-top:6px"><div class="fm-small" style="margin:6px 0 2px">${esc(f.t || "製作的資料表單")}</div>
      <div class="mg-kvs">${list.map(x => `<div class="kv fm-done" data-who="${esc(x)}" style="cursor:pointer"><span style="flex:1;color:var(--ink);font-size:15px">${esc(x)}</span><b style="flex:0 0 auto;text-align:right;color:${done.includes(x) ? "var(--accent)" : "var(--muted)"};font-weight:${done.includes(x) ? 700 : 500}">${done.includes(x) ? "✓ 已交" : "未交"}</b></div>`).join("") || `<div class="fm-small">Call Time 表還沒有人</div>`}</div>
      <div class="fm-small" style="margin:6px 0">點名字切換「已交／未交」。不管對方用什麼方式跟你說，都在這裡勾，就不會重複問。</div>
      <button type="button" class="fm-go" id="fmCrew">傳表單給 Crew</button>
      ${list.length && n < list.length ? `<button type="button" class="fm-go ghost" id="fmRemind">提醒還沒交的人</button>` : ""}
      <button type="button" class="fm-go ghost" id="fmFillMe">我自己也要填</button></div>`;
  }
  function caseBind(root, c, names, refresh) {
    const f = parseJ(c["製作資料表單"], null);
    const g = root.querySelector("#fmGuide"); if (g) g.onclick = guide;
    const lb = root.querySelector("#fmLinkBtn");
    if (lb) lb.onclick = async () => { const msg = root.querySelector("#fmLinkMsg"); msg.textContent = "連結中…"; try { await linkCase(c, root.querySelector("#fmPaste").value); toast("已連到這個案子"); refresh && refresh(); } catch (e) { msg.textContent = e.message || e; } };
    if (!f) return;
    root.querySelectorAll(".fm-done").forEach(el => el.onclick = async () => {
      const done = parseJ(c["資料繳交"], []), who = el.dataset.who;
      const next = done.includes(who) ? done.filter(x => x !== who) : done.concat([who]);
      c["資料繳交"] = JSON.stringify(next);
      try { await T.store().update("cases", c.id, { "資料繳交": c["資料繳交"] }); } catch (e) { toast("沒有存成功"); }
      refresh && refresh();
    });
    const tpl = { i: f.i, t: f.t };
    const b1 = root.querySelector("#fmCrew"); if (b1) b1.onclick = () => shareText(crewMsg(tpl, c["案名"]));
    const b2 = root.querySelector("#fmRemind"); if (b2) b2.onclick = () => { const done = parseJ(c["資料繳交"], []); const left = names.filter(x => !done.includes(x)); shareText(`《${c["案名"] || ""}》的資料表單還沒收到：${left.join("、")}\n\n有用劇場幫幫的，一鍵填好：\n${crewLink(f.i)}\n\n直接填表單：\n${formUrl(f.i)}\n\n麻煩有空填一下，謝謝！`); };
    const b3 = root.querySelector("#fmFillMe"); if (b3) b3.onclick = () => fill(f.i);
  }

  // ---------- 打開 App 時：?f=表單（Crew）、#ftpl=題目（捷徑讀完跳回來） ----------
  try {
    const u = new URL(location.href), f = u.searchParams.get("f");
    if (f && /^[\w-]{20,120}$/.test(f)) { localStorage.setItem("tdh.pendingForm", f); u.searchParams.delete("f"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
    const fs = location.hash.match(/#fsaved=([\w-]{20,120})/);
    if (fs) { localStorage.setItem("tdh.pendingSaved", fs[1]); history.replaceState(null, "", u.pathname + u.search); }
    const h = location.hash.match(/#ftpl=(.*)$/);
    if (h) {
      if (h[1] !== "none") localStorage.setItem("tdh.pendingTpl", decodeURIComponent(h[1])); else setTimeout(() => toast("讀不到題目：請在 Safari 打開表單、確認看得到題目再試一次"), 2500);
      history.replaceState(null, "", u.pathname + u.search);
    }
  } catch (e) {}
  const ready = () => T.cfg && T.cfg.mode === "google" && T.google && document.querySelector(".tdh-tabbar") && !document.querySelector(".tdh-ov:not(.fm-ov):not(.me-ov), .tdh-tour");
  let tries = 0;
  const iv = setInterval(() => {
    if (++tries > 900) return clearInterval(iv);
    const pf = localStorage.getItem("tdh.pendingForm"), pt = localStorage.getItem("tdh.pendingTpl"), psv = localStorage.getItem("tdh.pendingSaved");
    if (!pf && !pt && !psv) return clearInterval(iv);
    if (psv && (tries > 4 || ready())) {   // 捷徑已經存好題目
      clearInterval(iv); localStorage.removeItem("tdh.pendingSaved");
      getTpl(psv).then(t => { if (!t) { toast("找不到剛剛讀的表單，請再試一次"); return; } if (T.cfg && T.cfg.mode === "google") whenReady(() => gotTemplate(t, true)); else savedOnly(t, true); }).catch(e => toast("讀不到：" + (e.message || e)));
      return;
    }
    if (pt && tries > 4 && !(T.cfg && T.cfg.mode === "google")) {   // 在 Safari 開、還沒登入：先存題目，回到 App 再連到案子
      clearInterval(iv); localStorage.removeItem("tdh.pendingTpl");
      let raw; try { raw = JSON.parse(pt); } catch (e) { toast("讀到的題目格式不對"); return; }
      savedOnly(raw); return;
    }
    if (!ready()) return;
    clearInterval(iv);
    localStorage.removeItem("tdh.pendingForm"); localStorage.removeItem("tdh.pendingTpl");
    if (pt) { try { gotTemplate(JSON.parse(pt)); } catch (e) { toast("讀到的題目格式不對"); } }
    else if (pf) fill(pf);
  }, 700);

  T.forms = { guide, fill, gotTemplate, mapForm, prefillUrl, idOfLink, caseHtml, caseBind, SHORTCUT_JS, BOOKMARK_JS };
})();
