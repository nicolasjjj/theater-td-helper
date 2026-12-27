// 劇場幫幫｜第一次打開：小教學＋幾筆【測試】資料
(() => {
  const T = window.__tdh;
  const TAG = "【測試】";
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const solo = () => T.solo && T.solo();

  // ---------- 測試資料 ----------
  async function seedSamples(force) {   // force：冠佑在設定裡按「載入測試資料」，已經有自己的資料也照放（先清掉舊的測試資料）
    const st = T.store();
    const ex = (r) => /^（範例）/.test(String(r["案名"] || ""));
    const [cs, cr, vn, tr] = await Promise.all(["cases", "crew", "venue", "troupe"].map(k => st.list(k, true).catch(() => [{}])));
    if (force) { try { await removeSamples(); } catch (e) {} }
    else if (cs.filter(r => !ex(r)).length || cr.length || tr.length) return false;   // 已經有自己的資料就不放
    for (const r of cs.filter(ex)) { try { await st.remove("cases", r.id); } catch (e) {} }   // 換成更完整的測試資料
    const t1 = await st.create("troupe", { "劇團名稱": TAG + "光點劇團", "抬頭": "光點劇團有限公司（測試）", "統編": "12345678", "寄送地址": "台北市中正區（測試地址）", "聯絡人": "王製作", "電話": "0900-000-001" });
    const t2 = await st.create("troupe", { "劇團名稱": TAG + "小島劇場", "聯絡人": "李舞監", "電話": "0900-000-002" });
    const names = ["王小明", "陳阿美", "林大偉"], homes = ["台北", "新北", "桃園"];
    if (!solo()) for (let i = 0; i < names.length; i++) await st.create("crew", { "姓名": TAG + names[i], "居住地區": homes[i], "電話": "0900-000-10" + i, "備註": "測試用，可以刪掉" });
    const vid = (vn[0] || {}).id ? [vn[0].id] : [];
    const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return T.isoDay(d); };
    const mon = (() => { const d = new Date(); return -((d.getDay() + 6) % 7); })();   // 這週一距離今天幾天
    const N = names.map(n => TAG + n), all3 = N.join("、"), two = N.slice(0, 2).join("、");
    // 打卡、時段費的範例：讓結案的時段表、給 Crew 有東西可以看（只填到昨天）
    const tdy = day(0);
    const punchOf = (s0, e0, l0, offD) => {
      const md = (x) => { const d = new Date(x + "T00:00:00"); return `${d.getMonth() + 1}/${d.getDate()}`; };
      const out = [];
      if (l0 && l0 < tdy) out.push(`${md(l0)} 裝車 早`);
      const d = new Date(s0 + "T00:00:00"), e = new Date(e0 + "T00:00:00");
      for (let i = 0; d <= e; i++, d.setDate(d.getDate() + 1)) {
        const x = T.isoDay(d); if (x >= tdy) break; if (offD && offD.includes(x)) continue;
        const last = x === e0;
        out.push(last ? `${md(x)} 拆台 1300-2330 晚0.5` : i === 0 ? `${md(x)} 進場 0900-2200 午0.25` : `${md(x)} 進場 ${i % 2 ? "1000-2230" : "0900-2200"}`);
        if (i === 1) out.push(`${TAG}陳阿美 1300-2200 註:下午才到`);
      }
      if (!solo()) out.push(`$${TAG}王小明 1300`, `$${TAG}陳阿美 1200`, `$${TAG}林大偉 1200`);
      return out.join("\n");
    };
    // 2026-12-03：人力需求用按天設定（裝台、拆台、裝卸車 3 人，演出 2 人），標籤照 Call Time 算出來，不寫死
    const needOf = (rows) => { const days = {}; rows.forEach(([a], i) => { const k = T.ctKey(a), isSet = i <= 2 && !/裝車/.test(a); days[k] = /裝車|卸車|拆台/.test(a) || isSet ? 3 : 2; }); return { mode: "day", days, skip: [] }; };
    const mk = async (title, s0, e0, l0, troupe, _stat, fill, part, offD) => {
      const big = (a, i, arr) => i === 0 || i === arr.length - 1 || i <= 2 || /拆台/.test(a);
      const rows = T.callRows(s0, e0, l0, [], offD || []).map(([a], i, arr) => [a, solo() ? "" : fill ? (big(a, i, arr) ? all3 : two) : N[0]]);   // 還在Call 人的那檔：先排了一個人
      const need = needOf(rows);
      // 示範「某幾段」：裝台第二天早午 3 人、晚上 2 人，林大偉那天只來早午
      let slots = {}; if (part && !solo()) { const k = T.ctKey(rows[2][0]); need.days[k] = { "早": 3, "午": 3, "晚": 2 }; slots = { [N[2]]: { [k]: "早午" } }; }
      let stat = _stat; try { const c = T.needCalc(need, rows.map(([a, b]) => ({ a, b: [T.cfg.tdName, b].filter(Boolean).join("、") })), slots, "", { all: [(T.cfg.tdName || "").trim()], byKey: {} }); stat = T.needTags([], c.short, need); } catch (e) {}
      await st.create("cases", { "案名": TAG + title, "職位": solo() ? "Crew" : "負責人", "找我的人": solo() ? TAG + "李技術" : "", "劇團": [troupe], "進場日期": { start: s0, end: e0 }, "裝車時間": l0 ? { start: l0 } : null, "裝車地點": l0 ? "測試倉庫" : "", "進場地點": vid,
        "人力分配": "裝台、拆台、裝卸車 3 人，演出 2 人", "需要人數": solo() ? "" : JSON.stringify(need), ...(Object.keys(slots).length ? { "Crew 時段": JSON.stringify(slots) } : {}), "Crew 狀態": solo() ? _stat : stat, ...(offD && offD.length ? { "略過日期": JSON.stringify(offD) } : {}),
        ...(fill ? { "打卡": punchOf(s0, e0, l0, offD), "負責人時段費": solo() ? 1200 : 1500, "前置": solo() ? "" : "技術協調會議、勘景", "前置段數": solo() ? null : 1 } : {}) }, { notes: ["抬頭：", "統編："], table: rows });
    };
    // 2026-12-03：三檔都是週一進場、週日結束（前一天週日裝車）
    // 過去的戲：兩週，第一週每天進場，第二週只去週四到週日（週日拆台）
    await mk("《國姓藝術節》", day(mon - 35), day(mon - 22), day(mon - 36), t1, ["全部完成"], true, false, [day(mon - 28), day(mon - 27), day(mon - 26)]);
    await mk("《勸世好姐妹》", day(mon), day(mon + 6), day(mon - 1), t1, ["全部完成"], true, true);
    if (!solo()) await mk("《請叫我成功》", day(mon + 28), day(mon + 34), day(mon + 27), t2, ["全程缺1", "裝拆缺2"], false);
    // 2026-12-04：一檔別人 Call 我的 Crew 案子：週一進場到隔週週日，第二週週一到週三不 Call（未來的戲，沒有打卡）
    { const cs0 = day(mon + 42), ce0 = day(mon + 55), cOff = [day(mon + 49), day(mon + 50), day(mon + 51)];
      await st.create("cases", { "案名": TAG + "《我的初戀是隻貓》", "職位": "Crew", "找我的人": TAG + "李技術", "劇團": [t2], "進場日期": { start: cs0, end: ce0 }, "裝車時間": null, "裝車地點": "", "進場地點": vid,
        "人力分配": "", "需要人數": "", "Crew 狀態": ["全部完成"], "略過日期": JSON.stringify(cOff) }, { notes: ["抬頭：", "統編："], table: T.callRows(cs0, ce0, null, [], cOff).map(([x]) => [x, ""]) }); }
    return true;
  }
  async function removeSamples(onStep) {
    const st = T.store(), tf = { cases: "案名", crew: "姓名", venue: "場館名稱", troupe: "劇團名稱" };
    let n = 0;
    for (const k of ["cases", "crew", "venue", "troupe"]) {
      const rows = (await st.list(k, true)).filter(r => String(r[tf[k]] || "").startsWith(TAG));
      // Google 試算表刪列會讓後面的列往上移：從最後一筆往前刪
      for (const r of rows.reverse()) { await st.remove(k, r.id); n++; if (onStep) onStep(n); }
    }
    return n;
  }
  T.removeSamples = removeSamples; T.seedSamples = seedSamples;

  // ---------- 小教學：聚光燈指出畫面上的位置 ----------
  const vis = (sel) => { if (!sel) return null; const els = [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; }); return els[0] || null; };
  const TOURS = {
    main: () => solo() ? [
      [null, "歡迎使用劇場幫幫", "你的職稱是 Crew，畫面只留下你需要的：每天記自己的上下班，結案時直接拿到自己的時段明細。我們先放了幾筆名字有「【測試】」的案子讓你試玩，之後到「設定」可以一鍵刪掉。"],
      ['.tdh-tabbar [data-t="cases"]', "我的案子", "最常用的放在最左邊：每一檔的日期、地點、Call你的人，點一下就到。"],
      ['.tdh-tabbar [data-t="live"]', "打卡", "進場那幾天，每天在這裡記上下班時間，段數會自動算好。"],
      ['.tdh-tabbar [data-t="close"]', "我的明細", "結束後到這裡，填上時段費，就能截圖或複製文字傳給製作方。"],
      [".tdh-menu", "左上角 ☰ 是選單", "「＋ 新增案子」：接到案子就建一筆。"],
      [".tdh-menu", "有問題直接說", "選單最下面的「回報問題・調整功能」：用起來卡卡的、算錯了，或想要怎麼改，打字、附截圖或螢幕錄影，直接傳給開發者。"],
      [".tdh-gearh, #mgGear", "右上角齒輪是設定", "你的名字、職稱、外觀，還有重看教學、刪掉【測試】資料，都在這裡。"],
      [null, "接下來試試看", ["crew", "punch"].includes((T.cfg || {}).who) ? "先在【測試】案子上按一次上下班，看段數怎麼自動算；或直接建一筆你接的案子：案名、日期、Call你的人。" : "把你下一檔戲建進來，只要案名和進場日期，1 分鐘；有了自己的案子，打卡和明細才有東西可以用。也可以先在【測試】案子上按一次上下班試試看。", "todo"],
    ] : [
      [null, "歡迎使用劇場幫幫", "給劇場人的工作小幫手：Call 人、每天打卡、結案算時段表。我們先放了幾筆名字有「【測試】」的資料讓你試玩，之後到「設定」可以一鍵刪掉。"],
      ['.tdh-tabbar [data-t="cases"]', "我的案子", "最常用的放在最左邊：每一檔的資料和 Call Time，點一下就到。"],
      ['.tdh-tabbar [data-t="find"]', "Call 人", "還缺人的案子都在這裡。勾選案子、複製邀請訊息，直接貼到 LINE 問人。"],
      ['.tdh-tabbar [data-t="live"]', "打卡", "進場時每天記上下班時間，段數自動算；誤餐、沒上班也能記。"],
      ['.tdh-tabbar [data-t="close"]', "結案", "算好每個人的段數和費用，一鍵產生時段表，存到你的 Google 雲端硬碟。"],
      [".tdh-menu", "左上角 ☰ 是選單", "「＋ 新增案子」：確定接了就建一筆。\n「資料庫」：劇團、Crew、場館。"],
      [".tdh-menu", "有問題直接說", "選單最下面的「回報問題・調整功能」：用起來卡卡的、算錯了，或想要怎麼改，打字、附截圖或螢幕錄影，直接傳給開發者。"],
      [".tdh-gearh, #mgGear", "右上角齒輪是設定", "你的名字、職稱、外觀，還有重看教學、刪掉【測試】資料，都在這裡。"],
      [null, "接下來試試看", ["crew", "punch"].includes((T.cfg || {}).who) ? "先在【測試】案子上按一次上下班，看段數怎麼自動算；或直接建一個你接的案子，Crew、場館、劇團都可以在用到的時候打字搜尋、當場新增。按標題旁的「?」可以重看教學。" : "把你下一檔戲建進來，只要案名和進場日期，1 分鐘；Crew、場館、劇團都可以在用到的時候打字搜尋、當場新增。也可以先在【測試】案子上按一次上下班試試看。按標題旁的「?」可以重看教學。", "todo"],
    ],
    qhint: () => [
      [".tdh-qh", "想知道這一頁怎麼用？", "按右上角的「?」，隨時帶你看一次。"],
    ],
    news: () => [
      ['.tdh-tabbar [data-t="cases"]', "「我的案子」搬到這裡", "最常點的放到最下面最左邊，一個按鍵就到。"],
    ],
    cases: () => [
      ["#mgList .mg-it, #mgList .mg-mc", "案子小卡片", "每一檔一張卡片：職位、案名、日期、場館，還缺人的會標出來。點一下進去看細節，也能直接編輯。"],
      [".mg.embed .mg-add", "右下角新增", "接到案子就按 ＋ 建一筆，填案名和日期就好。"],
      ["#mgQ", "上面可以搜尋", "打案名、劇團、場館，馬上找到那一檔。"],
      ["#mgSubTabs", "切換篩選", `全部、當${window.ROLE && !/^crew$/i.test(window.ROLE()) ? window.ROLE() : "TD"}、當Crew、月份、還缺人、已結束，依需求切換。\n除了「全部」和「已結束」，都只列還沒結束的案子。`],
      // 2026-12-04：第一次到案子頁就告訴他可以同步行事曆（已經開了同步的人不提）
      ...(T.cfg.mode === "google" && !(T.cal && T.cal.on()) ? [["#mgGear", "可以同步到行事曆", "Google 日曆、iPhone 的 Apple 行事曆都可以。右上角齒輪（設定）→「Google 日曆」打開同步，每個案子的進場日期會自動放進一個新的「劇場幫幫」日曆；Apple 行事曆加入同一個 Google 帳號就看得到。\n只會新增這個日曆，不會動到你原本行事曆裡的內容。"]] : []),
    ],
    board: () => [
      [".mg.embed #mgBody .mg-card.mg-kvs", "基本資料", "職位、案名、進場日期、進場地點。每一列點一下就能直接改，改了就自動存好，也會同步到 Google 日曆。進場日期是日曆：點第一天、再點最後一天；只去裝拆、中間不用去的日子，打開「自訂哪幾天」點掉就好。"],
      [".mg.embed .mg-more", "更多資料", "劇團、抬頭統編收在這裡，需要時再打開。"],
      ['.mg.embed [data-ie="plan"]', "人力分配筆記", "用「1 帶幾」記每天要幾個人，例如「全程1帶2，裝2天+拆台1帶6」，一眼就知道。"],
      ['.mg.embed [data-ie="need"]', "還缺", "填這一檔需要幾個人，排進 Call Time 後會自動算還缺幾個。還缺人的案子會出現在「Call 人」，勾選就能複製邀請訊息。"],
      ['.mg.embed .kv.ie[data-ie="need"]', "人力需求", "點開照 Call Time 每一天設定要幾個人；早午晚人數不同的那天切到「某幾段」。排進表格後會自動算還缺幾個，標籤和Call 人頁跟著變。"],
      [".mg.embed #ctSec", "Call Time 表格", "每天排了誰都在這裡。「＋ Crew」把答應的人排進來；「編輯列」可以改日期、加減列。人多的時候表格可以左右滑，日期那欄會固定。"],
      [".mg.embed .mg-shots", "截圖給製作", "點開變成全螢幕卡片：人員名單（每天的便當數）、抬頭統編，直接用手機截圖傳出去。"],
      [".mg.embed #mgGoClose", "去結案", "演出結束後，從這裡直接到結案，算時段費、產生時段表。"],
    ],
    // 結案的每個頁籤：第一次點開時各帶一次
    close_sheet: () => [
      ["#punchView .tourcard", "合併成一張時段表", "巡演或同一個製作的好幾檔，勾這裡選要一起合併的案子，就會出成一張時段表。"],
      ["#punchView .tsx", "時段表預覽", "跟建立出來的 Google 試算表長得一樣。點一下表格，會變成全螢幕，可以放大、橫放、直接截圖。"],
      ["#tsMake", "建立 Google 試算表", "存到你雲端硬碟的「劇場幫幫 / 案名 / 時段表」，可以直接改段數或時段費，金額會自動重算，連結可以傳給製作。"],
      ["#tsXlsx", "下載 Excel 檔", "製作要 Excel 的話，從這裡下載。"],
      ["#pBackCase", "回到案子", "每個頁籤最下面都有「回到案子」，直接回到這一檔的案子看板，不用再從列表找。"],
    ],
    close_give: () => [
      ["#punchView .cmShot", "點名字，打開他的表格", "每個 Crew 一張自己的時段明細：每天的上下班、段數和金額。點開變成全螢幕表格，直接截圖傳給他對帳。"],
    ],
    close_exp: () => [
      ["#punchView .ex-add", "拍單據", "拍發票、收據，或選照片／PDF，自動讀出日期、廠商、金額，先變成可以修改的卡片。"],
      ["#punchView #exList", "支出明細", "依日期排好；建立時段表試算表時，會一起寫進「支出明細表」。"],
    ],
    find: () => [
      ["#list .card", "點卡片就是勾選", "這裡只會出現還缺人的案子（全部找齊就不會出現）。可以一次勾好幾張。勾了之後卡片會展開要複製的訊息；訊息右下角「修改內容」可以補充文字，主要訊息不會被改到。"],
      ["#list .card .peekBtn", "看訊息", "還不想勾、只想先看訊息內容，點這裡展開，再點一次收起。"],
      ["#list .card .tblBtn", "看排班", "案名旁邊的 › 會跳到這個案子的看板，看 Call Time 排了誰。"],
      [null, "貼給要問的人", "按下面「複製」之後，打開 LINE 或 Messenger，在要問的人（或群組）的對話框長按 →「貼上」送出，就是這個樣子。", "chat"],
      ["#list .card .ak-row", "問人紀錄", "傳出去之後，回來點這裡記錄問了誰。這裡會一直顯示「已問幾人　未回幾人」。"],
      [null, "記錄問了誰", "打開後按「記錄問了誰」，點名字就算問過；再點一次取消。名單照你的Call 人圈順序排。", "akpick"],
      [null, "誰回了、誰還沒回", "對方回了就點「可以」或「不行」；排進 Call Time 的人會自動算「可以」。超過 2 天沒回會標紅。點名字可以寫註記（例如只有 3/5 可以）。往右滑直接排進 Call Time，往左滑刪掉這筆紀錄。", "aktrack"],
      ['.tdh-tabbar [data-t="find"]', "紅點提醒", "有人超過 2 天還沒回，下面「Call 人」的圖示右上角會出現紅點，提醒你回來看看要不要再問、或改問別人。"],
    ],
    live: () => [
      ["#caseSel", "選案子", "進場中的案子會自動選好，也可以在這裡換。"],
      ["#pSum .sum", "累積時段", "你這一檔累積的段數。點一下看自己的時段明細；下面的進度條是這一檔過了幾天。"],
      ["#punchView .stage:not(.st-裝車):not(.st-卸車) .day .times", "每天記上下班", "打上班、下班的時間（例如 0900、2200），或點下面常用的時間，這一天的段數就自動算好。", "union:.qrow"],
      ["#punchView .stage:not(.st-裝車):not(.st-卸車) .day .more", "誤餐、演後收拾、沒上班", "點「誤餐 / 演後收拾 / 沒上班」就會像這樣展開：午餐、晚餐休息不夠時記誤餐，演出超時收拾就選「演後收拾」，段數會自動加上去；整天沒來就按「當天沒上班」。", "open"],
      ["#pSheet.show .sh-in", "修改其他人", "有人上下班時間跟你不一樣、誤餐不同或沒來，點下面他的名字就會打開這個畫面：填他自己的上下班、誤餐，或標「缺席」。空白就是跟你一樣。", "tap:#punchView .stage:not(.st-裝車):not(.st-卸車) .day .crew .pchip:not(.add):not(.off)"],
    ],
    close: () => solo() ? [
      ["#caseSel", "選案子", "選要結算的那一檔。"],
      ["#punchView .card.prep", "我的時段費", "填上你每一段的時段費，下面的金額會自動算好。"],
      ["#punchView .mine-card", "我的時段明細", "每天的段數和金額。按下面的按鈕可以全螢幕截圖，或複製文字傳給製作方。"],
    ] : [
      ["#caseSel", "選案子", "選要結案的那一檔。"],
      ["#punchView .ptabs", "三個步驟", "時段費 → 時段表 → 時段明細，照順序點就好。"],
      ["#punchView .card.rates", "Crew 時段費", "點名字填他一段多少錢；「全部套用」可以一次填給還沒填的人。時段表和每個人的時段明細會自動算好金額。"],
      ["#punchView .card.prep", "我的時段費 / 前置時段", "你自己的時段費，還有前置工作（技協、開會）的段數，點一下那一列就能填。"],
      ['#punchView .ptabs button[data-t="sheet"]', "下一步：時段表", "填好時段費，到「時段表」預覽、建立 Google 試算表；「時段明細」每個人有自己的明細表格。想看說明就按標題旁的「?」。"],
    ],
  };
  function runTour(name, onDone) {
    if (document.querySelector(".tdh-tour")) return;
    // 從「讀表單」書籤或一鍵填表的連結進來時，先不要跳教學（下次打開再看）
    try { if (document.querySelector(".fm-ov, .me-ov") || ["tdh.pendingSaved", "tdh.pendingTpl", "tdh.pendingForm"].some(k => localStorage.getItem(k))) { if (onDone) onDone(); return; } } catch (e) {}
    const tapSel = (st) => st[3] && String(st[3]).startsWith("tap:") ? st[3].slice(4) : "";
    const S = TOURS[name]().filter(st => !st[0] || vis(st[0]) || (tapSel(st) && vis(tapSel(st))) || name === "main" || name === "news");
    let undo = null;   // 教學時幫忙打開的畫面，離開這一步時關掉
    let laterT = 0;    // 待辦那一步「晚點再說」暫停的計時
    try { T.track && T.track("tour_started", { tour: name, total: S.length }); } catch (e) {}
    if (!S.length) { if (onDone) onDone(); return; }
    // 2026-12-07：主教學上次看到一半就離開 → 這次從離開的那一步接著看（不要每次從第 1 步重來）
    let i = 0;
    if (name === "main") { const at = parseInt(ls("tdh.tour.main.at") || "0", 10); if (at > 0 && at < S.length) i = at; }
    const el = document.createElement("div"); el.className = "tdh-tour";
    el.innerHTML = `<div class="tt-spot"></div><div class="tt-card"><button class="tt-skip" type="button">跳過全部教學</button><h2></h2><p></p>
      <div class="tt-dots">${S.map(() => "<i></i>").join("")}</div>
      <div class="tt-btns"><button type="button" class="tt-prev">上一步</button><button type="button" class="tt-next">下一步</button></div></div>`;
    if (name === "qhint") { el.classList.add("tt-qhint"); ls("tdh.tour.qhint", "1"); }
    document.body.appendChild(el);
    const spot = el.querySelector(".tt-spot"), card = el.querySelector(".tt-card");
    const place = () => {
      const t = vis(S[i][0]);
      if (!t) { spot.classList.remove("on"); el.classList.remove("hasT"); card.classList.remove("top"); return; }
      let r = t.getBoundingClientRect(); const pad = 6, k = S[i][3];
      if (k && String(k).startsWith("union:")) {   // 框住好幾個區塊（例如上下班＋常用時間）
        [...t.parentElement.querySelectorAll(k.slice(6))].map(e => e.getBoundingClientRect()).filter(b => b.height).forEach(b => {
          r = { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) };
        });
        r = { left: r.left, top: r.top, width: r.right - r.left, height: r.bottom - r.top };
      }
      Object.assign(spot.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
      spot.classList.add("on"); el.classList.add("hasT");
      card.classList.toggle("top", !document.documentElement.classList.contains("tt-sheet") && r.top + r.height / 2 > window.innerHeight * 0.5);
      spot.classList.remove("pulse"); void spot.offsetWidth; spot.classList.add("pulse");
    };
    const draw = (dir) => {
      if (undo) { try { undo(); } catch (e) {} undo = null; }
      const [sel, h, p, kind] = S[i];
      if (tapSel(S[i]) && !vis(sel)) {   // 先幫他點開，再指給他看
        const b = vis(tapSel(S[i]));
        if (b) { b.scrollIntoView({ block: "center" }); b.click(); document.documentElement.classList.add("tt-sheet"); undo = () => { document.documentElement.classList.remove("tt-sheet"); const sh = document.getElementById("pSheet"); if (sh) sh.classList.remove("show"); }; }
      }
      el.querySelector("h2").textContent = h; el.querySelector("p").textContent = p;
      let td = el.querySelector(".tt-todo"); if (td) td.remove();
      const dm = el.querySelector(".tt-demo"); if (dm) dm.remove();
      // 2026-12-02：Call 人教學最後一頁：複製出來的訊息貼到聊天室的樣子（用畫面上第一張自己的案子；只有【測試】案子時才用測試的）
      if (kind === "chat") {
        const pres = [...document.querySelectorAll("#list .card pre")], pre = pres.find(x => !/【測試】/.test(x.closest(".card").textContent)) || pres[0], msg = (pre && pre.textContent.trim()) || "《午後的信》\n3/1(一)裝台\n3/2(二)拆台\n@水源劇場";
        const e2 = (x) => String(x).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
        el.querySelector("p").insertAdjacentHTML("afterend", `<div class="tt-demo" aria-hidden="true"><div class="tt-chat"><div class="tt-ch-h"><span class="av"></span><b>王小明</b></div><div class="tt-ch-b"><div class="tt-ch-msg">${e2(msg.split("\n").slice(0, 6).join("\n"))}</div><small>已讀</small></div><div class="tt-ch-in"><span>Aa</span></div></div></div>`);
      }
      // 2026-12-02：問人紀錄視窗的示意圖
      if (kind === "akpick") el.querySelector("p").insertAdjacentHTML("afterend", `<div class="tt-demo" aria-hidden="true"><div class="tt-ak"><div class="tt-ak-h">記錄問了誰</div><div class="tt-ak-g">① 常找的</div><div class="tt-ak-cs"><span class="on">王小明</span><span class="on tap">陳大華</span><span>林小美</span></div><div class="tt-ak-g">② 偶爾找</div><div class="tt-ak-cs"><span>張阿凱</span><span>李安安</span></div></div></div>`);
      if (kind === "aktrack") el.querySelector("p").insertAdjacentHTML("afterend", `<div class="tt-demo" aria-hidden="true"><div class="tt-ak"><div class="tt-ak-h">問人紀錄</div>
        <div class="tt-ak-r"><b>王小明<small class="late">3 天前</small></b><i class="on">還沒回</i><i>可以</i><i>不行</i></div>
        <div class="tt-ak-r slide"><em><svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="3.6"/><path d="M3.5 19.5c.8-3.6 3.4-5.5 6.5-5.5 1.4 0 2.7.4 3.8 1.1M18 13v7M14.5 16.5h7"/></svg></em><b>陳大華<small>只有 3/5 可以</small></b><i>還沒回</i><i class="on y">可以</i><i>不行</i></div>
        <div class="tt-ak-r"><b>林小美</b><i>還沒回</i><i>可以</i><i class="on n">不行</i></div>
        <div class="tt-ak-more">＋ 記錄再問了誰</div></div></div>`);
      if (kind === "swipe") el.querySelector("p").insertAdjacentHTML("beforebegin", `<div class="tt-demo" aria-hidden="true"><div class="tt-ph"><div class="tt-pg back"><i></i><i></i><i></i></div><div class="tt-pg front"><b></b><i></i><i></i><i></i><i></i></div><span class="tt-fg"></span></div></div>`);
      if (kind === "todo") {
        // 2026-12-04：加「試試打卡功能」（帶到【測試】案子的打卡頁，打卡後會跳一題問卷）
        // 2026-12-07：主要按鈕看身分：Crew／試試打卡 → 打卡放第一個；統籌／其他・先看看 → 「建立你的第一個案子」放第一個（先看看的人看完教學多半停住、沒建案子）
        const pt = ["live", "試試打卡功能", "用【測試】案子按一次上下班，看段數怎麼自動算"], cs = ["cases", "建立你的第一個案子", "填案名和進場日期就好，1 分鐘；劇團、場館打字搜尋，沒有的當場新增"];
        const items = ["crew", "punch"].includes((T.cfg || {}).who) ? [pt, cs] : [cs, pt];
        el.querySelector("p").insertAdjacentHTML("afterend", `<div class="tt-todo">${items.map(([k, a, b], n) => `<button type="button" data-go="${k}"${n ? "" : ' class="main"'}><i>${n + 1}</i><span><b>${a}</b><small>${b}</small></span></button>`).join("")}</div>`);
        el.querySelectorAll(".tt-todo [data-go]").forEach(b => b.onclick = () => { const k = b.dataset.go; go = k; T._tourGo = k; done(); setTimeout(() => { T.showTab && T.showTab(k, k === "cases" ? { add: true } : {}); qHint(); }, 260); });
      }
      el.querySelectorAll(".tt-dots i").forEach((d, k) => d.classList.toggle("on", k === i));
      requestAnimationFrame(() => document.documentElement.style.setProperty("--tt-card-h", card.offsetHeight + "px"));   // 打開的畫面要讓出教學卡的高度
      el.querySelector(".tt-prev").style.visibility = i ? "" : "hidden";
      el.querySelector(".tt-next").textContent = i === S.length - 1 ? (name === "main" ? "晚點再說" : "知道了") : "下一步";
      // 2026-12-10：待辦這一步，「晚點再說」就在原本「下一步」的位置，連按「下一步」的人最後一下會直接按掉（4 位新使用者有 3 位這樣結束、都沒試打卡）
      // → 改成不顯眼的次要按鈕，而且出現後 1.5 秒內按了沒反應，讓眼睛先看到上面的待辦
      const nx = el.querySelector(".tt-next"); clearTimeout(laterT); nx.disabled = false; nx.classList.remove("tt-later");
      if (kind === "todo" && i === S.length - 1) { nx.classList.add("tt-later"); nx.disabled = true; laterT = setTimeout(() => { nx.disabled = false; }, 1500); }
      const t = vis(sel);
      if (t && kind === "open" && t.tagName === "DETAILS") t.open = true;   // 展開給他看
      const msc = t && t.closest("#mgScroll");
      if (msc) {   // 案子頁：在自己的捲動區裡捲到目標
        const r = t.getBoundingClientRect();
        if (r.top < 130 || r.bottom > window.innerHeight - (card.offsetHeight + 30)) msc.scrollBy({ top: r.top - 150, behavior: "smooth" });
      } else if (t) {
        // 打卡頁上方「我目前累積」會黏在頂端：把目標捲到它下面，不要被擋住
        const st = [...document.querySelectorAll(".pstick")].map(e => e.getBoundingClientRect()).filter(b => b.height && b.top < 200 && !t.closest(".pstick"));
        const topLim = Math.max(70, ...st.map(b => b.bottom + 16)), r = t.getBoundingClientRect();
        const ub = kind && String(kind).startsWith("union:") ? Math.max(r.bottom, ...[...t.parentElement.querySelectorAll(kind.slice(6))].map(e => e.getBoundingClientRect().bottom)) : r.bottom;
        if (r.top < topLim || ub > window.innerHeight - (card.offsetHeight + 30)) window.scrollBy({ top: r.top - topLim, behavior: "smooth" });
      }
      setTimeout(place, t || undo ? 500 : 0);
      if (dir) { card.classList.remove("l", "r"); void card.offsetWidth; card.classList.add(dir); }
    };
    const onRs = () => place(); window.addEventListener("resize", onRs);
    let how = "todo", go = "";   // 使用分析：怎麼離開教學（done 看完、skip 跳過全部教學、todo 點了待辦；go：點了哪一個待辦 live／cases）
    // 使用分析：教學開著時切走或關掉 App（看教學看到一半就離開）
    let gone = false;
    const onHide = (e) => {
      if (gone || !el.isConnected || (e.type !== "pagehide" && document.visibilityState !== "hidden")) return;
      gone = true;
      try { T.track && T.track("tour_abandoned", { tour: name, step: i + 1, total: S.length }, { transport: "sendBeacon" }); } catch (e) {}
      // 2026-12-07：中途離開也要記起來，不然下次打開 App 又整個跳出來（有人 3 天打開 7 次，每次都被同一個教學擋住）
      // 各頁小教學：離開一次就算看過（按標題旁的「?」可以重看）；主教學：記住看到第幾步，下次接著看
      if (name === "main") ls("tdh.tour.main.at", String(i)); else ls("tdh.tour." + name, "1");
    };
    document.addEventListener("visibilitychange", onHide); window.addEventListener("pagehide", onHide);
    const done = () => { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", onHide); try { T.track && T.track("tour_finished", Object.assign({ tour: name, how, step: i + 1, total: S.length }, go ? { go } : {})); } catch (e) {} if (undo) { try { undo(); } catch (e) {} undo = null; } ls("tdh.tour." + name, "1"); if (name === "main") { try { localStorage.removeItem("tdh.tour.main.at"); } catch (e) {} ls("tdh.tour", "1"); ls("tdh.tour.news", "1"); try { localStorage.removeItem("tdh.tour.off"); } catch (e) {} } window.removeEventListener("resize", onRs); el.classList.remove("in"); setTimeout(() => el.remove(), 250); if (onDone) onDone(); };
    el.querySelector(".tt-next").onclick = () => { if (i < S.length - 1) { i++; draw("r"); } else { how = "done"; done(); } };
    el.querySelector(".tt-prev").onclick = () => { if (i) { i--; draw("l"); } };
    // 2026-12-01：右上角「跳過全部教學」：這次和之後各頁的教學都不再自動跳，改提醒怎麼重看
    el.querySelector(".tt-skip").onclick = () => { how = "skip"; done(); ls("tdh.tour", "1"); ls("tdh.tour.news", "1"); ls("tdh.tour.off", "1"); setTimeout(rewatchTip, 320); };
    if (name === "qhint") el.addEventListener("click", (e) => {   // 直接按圈起來的「?」→ 打開這一頁的教學
      const q = vis(S[0][0]); if (!q) return; const r = q.getBoundingClientRect();
      if (Math.abs(e.clientX - (r.left + r.width / 2)) < 26 && Math.abs(e.clientY - (r.top + r.height / 2)) < 26) { how = "done"; done(); el.remove(); q.click(); }
    });
    draw(); requestAnimationFrame(() => el.classList.add("in"));
  }
  const showTour = (onDone) => runTour("main", onDone);
  T.showTour = showTour; T.runTour = runTour;
  const curView = () => { const b = document.querySelector(".tdh-tabbar button.on"); return b ? b.dataset.t : ""; };
  // 2026-12-08：各頁教學不再自動跳（內容和主教學重複，有人以為「看完了怎麼又出現」），按標題旁的「?」才看。
  // 主教學看完後，第一次切到別的分頁時指一次「?」在哪裡（按過「跳過全部教學」的人已經看過重看提醒，不再指）
  const hintOk = () => !!ls("tdh.tour") && !ls("tdh.tour.off") && !ls("tdh.tour.qhint");
  let hintT = null;
  function qHint() {
    clearTimeout(hintT);
    if (!hintOk()) return;
    let n = 0; const wait = () => {
      if (!hintOk()) return;
      if (!document.querySelector(".tdh-tour,.tdh-ov,.mg-modal,.modal.on,#tdhA2hs") && vis(".tdh-qh")) return runTour("qhint");
      if (++n < 12) hintT = setTimeout(wait, 400);
    };
    hintT = setTimeout(wait, 700);
  }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".tdh-tabbar [data-t]"); if (b && b.dataset.t !== curView()) qHint(); }, true);
  // 結案頁籤：時段表、給 Crew、支出 第一次點開時帶一次
  const curPtab = () => { const b = document.querySelector("#punchView .ptabs button.on"); return b ? b.dataset.t : ""; };
  function tabTour() {
    if (curView() !== "close") return;
    const v = "close_" + curPtab();
    if (!TOURS[v] || document.querySelector(".tdh-ov,.tdh-tour,.mg.embed")) return;
    runTour(v);
  }
  // 案子頁（列表、看板）：標題旁放「?」，按了才看這一頁的教學
  document.addEventListener("tdh:mg", (e) => {
    const v = e.detail, tt = document.getElementById("mgTitle");
    let q = document.getElementById("mgQh");
    if (tt && !q) { q = document.createElement("button"); q.type = "button"; q.id = "mgQh"; q.className = "tdh-qh"; q.textContent = "?"; q.setAttribute("aria-label", "這一頁怎麼用"); q.onclick = (ev) => { ev.stopPropagation(); if (q.dataset.t) runTour(q.dataset.t); }; tt.insertAdjacentElement("afterend", q); }
    if (q) { q.dataset.t = v || ""; q.hidden = !v; }
  });
  // 標題旁的「?」：重看這一頁的教學
  document.addEventListener("DOMContentLoaded", () => setTimeout(() => {
    document.querySelectorAll("#findView header h1, #punchView header h1").forEach(h1 => {
      const b = document.createElement("button"); b.type = "button"; b.className = "tdh-qh"; b.textContent = "?"; b.setAttribute("aria-label", "這一頁怎麼用");
      b.onclick = (e) => { e.stopPropagation(); const v = curView(); if (v === "close" && TOURS["close_" + curPtab()]) return tabTour(); runTour(TOURS[v] ? v : "main"); };
      h1.insertAdjacentElement("afterend", b);
    });
  }, 300));
  const css = document.createElement("style");
  css.textContent = `
  .tdh-tour{position:fixed;inset:0;z-index:9800;background:rgba(0,0,0,0);display:flex;align-items:flex-end;justify-content:center;padding:16px 14px calc(18px + env(safe-area-inset-bottom));transition:background .25s}
  .tdh-tour.in{background:rgba(0,0,0,.5)}.tdh-tour.in.hasT{background:transparent}
  .tt-spot{position:fixed;border-radius:14px;pointer-events:none;opacity:0;box-shadow:0 0 0 9999px rgba(0,0,0,.55);transition:left .4s cubic-bezier(.2,.8,.2,1),top .4s cubic-bezier(.2,.8,.2,1),width .4s cubic-bezier(.2,.8,.2,1),height .4s cubic-bezier(.2,.8,.2,1),opacity .25s}
  .tt-spot.on{opacity:1}
  .tt-qhint .tt-skip,.tt-qhint .tt-dots,.tt-qhint .tt-prev{display:none}.tt-qhint .tt-btns{margin-top:16px}.tt-qhint .tt-spot{border-radius:50%}
  .tt-qhint .tt-spot::after,.tt-qhint .tt-spot.pulse::after{border-radius:50%;animation:ttPulse 1.4s ease-out infinite}
  .tt-qhint .tt-spot::before{content:"";position:absolute;left:55%;top:70%;width:26px;height:26px;border-radius:50%;background:rgba(242,196,109,.55);border:2px solid #f2c46d;animation:ttPoke 1.4s ease-in-out infinite}
  @keyframes ttPoke{0%,100%{transform:translate(10px,12px)}45%,60%{transform:translate(-4px,-6px) scale(.85)}}
  .tt-spot::after{content:"";position:absolute;inset:-3px;border-radius:16px;border:3px solid #f2c46d}
  .tt-spot.pulse::after{animation:ttPulse 1.6s ease-out 2}
  @keyframes ttPulse{0%{transform:scale(1);opacity:1}70%{transform:scale(1.12);opacity:0}100%{opacity:0}}
  .tt-card{position:relative;width:100%;max-width:440px;background:var(--card,#fff);color:var(--ink,#1d1b18);border-radius:24px;padding:24px 22px 18px;box-shadow:0 20px 50px -20px rgba(0,0,0,.5);transform:translateY(40px);opacity:0;transition:transform .4s cubic-bezier(.2,.9,.25,1.05),opacity .25s}
  .tt-card.top{position:fixed;top:calc(14px + env(safe-area-inset-top));left:14px;right:14px;width:auto;margin:0 auto}
  .tdh-tour.in .tt-card{transform:none;opacity:1}
  .tt-card.r{animation:ttR .32s cubic-bezier(.2,.8,.2,1)}.tt-card.l{animation:ttL .32s cubic-bezier(.2,.8,.2,1)}
  @keyframes ttR{from{transform:translateX(18px);opacity:.4}}@keyframes ttL{from{transform:translateX(-18px);opacity:.4}}
  .tt-skip{position:absolute;right:14px;top:12px;border:0;background:transparent;color:var(--muted,#8a8378);font:inherit;font-size:14px;padding:6px 8px;cursor:pointer}
  html.tt-sheet #pSheet .sh-in{max-height:calc(100% - var(--tt-card-h,260px) - 40px - var(--stick-top,0px))!important}
  @media (max-height:720px){.tt-card{padding:18px 18px 14px!important;border-radius:20px}.tt-card h2{font-size:18px!important;margin-bottom:6px!important}.tt-card p{font-size:14px!important;line-height:1.6!important}.tt-dots{margin:10px 0!important}.tt-btns button{padding:10px!important;font-size:15px!important}}
  .tt-card h2{font-size:20px;font-weight:800;margin:0 0 8px;padding-right:44px}
  .tt-card p{font-size:15px;line-height:1.75;color:var(--muted,#6e685f);margin:0;white-space:pre-line}
  .tt-dots{display:flex;gap:6px;margin:16px 0 14px}.tt-dots i{width:7px;height:7px;border-radius:4px;background:var(--line,#ddd);transition:width .3s,background .3s}.tt-dots i.on{width:22px;background:var(--accent,#2f5d50)}
  .tt-btns{display:flex;gap:10px}.tt-btns button{flex:1;border-radius:14px;padding:12px;font:inherit;font-weight:700;font-size:15.5px;cursor:pointer;border:1.5px solid var(--line,#ddd);background:transparent;color:inherit}
  .tt-btns .tt-next{background:var(--accent,#2f5d50);border-color:transparent;color:var(--accent-ink,#fff)}
  .tt-btns .tt-next.tt-later{background:transparent;border-color:var(--line,#ddd);color:var(--muted,#8a8378);font-weight:600;transition:opacity .3s}.tt-btns .tt-next.tt-later:disabled{opacity:.35;cursor:default}
  .tt-demo{display:flex;justify-content:center;margin:2px 0 14px}
  .tt-ak{width:100%;max-width:310px;margin-top:12px;border-radius:16px;border:1.5px solid var(--line,#ddd);background:var(--card,#fff);padding:10px 12px;font-size:12.5px;text-align:left;overflow:hidden}
  .tt-ak-h{font-weight:700;font-size:13.5px;margin-bottom:6px}.tt-ak-g{color:var(--muted,#888);font-size:11.5px;margin:6px 0 4px}
  .tt-ak-cs{display:flex;flex-wrap:wrap;gap:6px}.tt-ak-cs span{border:1.5px solid var(--line,#ddd);border-radius:999px;padding:3px 10px}.tt-ak-cs span.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)}
  .tt-ak-cs span.tap{animation:ttTap 1.6s .4s infinite}
  @keyframes ttTap{0%,100%{transform:none}10%{transform:scale(.9)}20%{transform:none}}
  .tt-ak-r{position:relative;display:flex;align-items:center;gap:4px;padding:7px 0;border-top:1px solid var(--line,#eee)}.tt-ak-r b{flex:1;min-width:0;font-weight:600;display:flex;flex-direction:column}.tt-ak-r b small{font-weight:400;font-size:10.5px;color:var(--muted,#888)}.tt-ak-r b small.late{color:#c0392b;font-weight:700}
  .tt-ak-r i{font-style:normal;font-size:11px;border:1px solid var(--line,#ddd);border-radius:999px;padding:2px 6px;color:var(--muted,#888)}.tt-ak-r i.on{background:var(--ink,#333);border-color:var(--ink,#333);color:var(--card,#fff)}.tt-ak-r i.on.y{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)}.tt-ak-r i.on.n{background:#9b9b9b;border-color:#9b9b9b;color:#fff}
  .tt-ak-r.slide em{position:absolute;left:-12px;top:0;bottom:0;width:0;background:var(--accent);color:var(--accent-ink,#fff);font-style:normal;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:nowrap;animation:ttSlideE 2.6s .6s infinite}
  .tt-ak-r.slide b,.tt-ak-r.slide i{animation:ttSlideR 2.6s .6s infinite}.tt-ak-r.slide em svg{width:20px;height:20px;flex:0 0 auto;fill:none;stroke:var(--accent-ink,#fff);stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
  @keyframes ttSlideE{0%,15%{width:0}40%,70%{width:72px}90%,100%{width:0}}
  @keyframes ttSlideR{0%,15%{transform:none}40%,70%{transform:translateX(60px)}90%,100%{transform:none}}
  .tt-ak-more{border-top:1px solid var(--line,#eee);padding-top:8px;text-align:center;color:var(--accent);font-weight:700}
  .tt-chat{width:100%;max-width:300px;border-radius:16px;overflow:hidden;border:1.5px solid var(--line,#ddd);background:#8ea4c4;font-size:13px;margin-top:12px}
  .tt-ch-h{display:flex;align-items:center;gap:8px;padding:8px 12px;background:#2b3a4f;color:#fff}.tt-ch-h .av{width:22px;height:22px;border-radius:50%;background:#c9d3e2}
  .tt-ch-b{display:flex;flex-direction:column;align-items:flex-end;padding:12px 10px 10px;gap:3px}
  .tt-ch-msg{white-space:pre-wrap;text-align:left;max-width:86%;background:#8de07a;color:#14260f;border-radius:14px 4px 14px 14px;padding:8px 11px;line-height:1.5;animation:ttChat .5s .3s both}
  .tt-ch-b small{font-size:10.5px;color:#eef2f8}
  .tt-ch-in{padding:7px 10px;background:#fff}.tt-ch-in span{display:block;border-radius:999px;background:#eef0f3;color:#9aa0a8;padding:4px 12px;font-size:12px}
  @keyframes ttChat{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}
  .tt-ph{position:relative;width:132px;height:150px;border-radius:18px;border:2px solid var(--line,#ddd);overflow:hidden;background:var(--bg,#f4f1ea)}
  .tt-pg{position:absolute;inset:0;padding:22px 12px;display:flex;flex-direction:column;gap:9px}
  .tt-pg i{display:block;height:9px;border-radius:5px;background:var(--line,#ddd)}.tt-pg i:nth-child(2){width:70%}.tt-pg i:nth-child(3){width:85%}
  .tt-pg.back{opacity:.55}
  .tt-pg.front{background:var(--card,#fff);box-shadow:-8px 0 20px rgba(0,0,0,.18);animation:ttPage 2.8s cubic-bezier(.45,0,.2,1) infinite}
  .tt-pg.front b{display:block;height:12px;width:55%;border-radius:6px;background:var(--accent,#2f5d50);opacity:.8;margin-bottom:4px}
  .tt-fg{position:absolute;left:4px;top:72px;width:26px;height:26px;margin:-13px 0 0 -5px;border-radius:50%;background:color-mix(in srgb,var(--accent,#2f5d50) 35%,transparent);border:2px solid var(--accent,#2f5d50);animation:ttFinger 2.8s cubic-bezier(.45,0,.2,1) infinite}
  @keyframes ttPage{0%,12%{transform:none}62%{transform:translateX(100%)}63%,82%{transform:translateX(100%);opacity:0}100%{transform:none;opacity:1}}
  @keyframes ttFinger{0%{transform:scale(1.3);opacity:0}10%{transform:scale(1);opacity:1}62%{transform:translateX(110px);opacity:1}72%,100%{transform:translateX(110px);opacity:0}}
  .tt-todo{display:flex;flex-direction:column;gap:8px;margin-top:14px}
  .tt-todo button{display:flex;align-items:center;gap:12px;text-align:left;border:1.5px solid var(--line,#ddd);background:transparent;color:inherit;border-radius:14px;padding:11px 14px;font:inherit;cursor:pointer;transition:transform .12s,border-color .2s}
  .tt-todo button:active{transform:scale(.98);border-color:var(--accent,#2f5d50)}
  .tt-todo i{font-style:normal;width:26px;height:26px;border-radius:50%;background:var(--accent,#2f5d50);color:var(--accent-ink,#fff);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;flex:0 0 auto}
  .tt-todo button.main{border-color:var(--accent,#2f5d50);background:var(--accent,#2f5d50);color:var(--accent-ink,#fff)}
  .tt-todo button.main small{color:inherit;opacity:.85}.tt-todo button.main i{background:var(--accent-ink,#fff);color:var(--accent,#2f5d50)}.tt-todo button.main::after{border-color:currentColor}
  .tt-todo b{display:block;font-size:15px}.tt-todo small{display:block;font-size:12.5px;color:var(--muted,#888);margin-top:1px}
  .tt-todo button::after{content:"";margin-left:auto;width:7px;height:7px;border-right:2px solid var(--muted,#999);border-top:2px solid var(--muted,#999);transform:rotate(45deg);flex:0 0 auto}
  header .tdh-qh,.tdh-qh{display:inline-flex!important;align-items:center;justify-content:center;width:22px!important;height:22px!important;min-width:0!important;border-radius:50%!important;border:1.5px solid var(--muted,#999)!important;background:transparent!important;color:var(--muted,#999)!important;font:700 12px/1 -apple-system,sans-serif!important;padding:0!important;margin:0 auto 0 10px!important;cursor:pointer;opacity:.75;flex:0 0 auto;box-shadow:none!important}`;
  document.head.appendChild(css);

  // 設定完成、第一次進到主畫面：放測試資料＋小教學
  document.addEventListener("DOMContentLoaded", () => setTimeout(async () => {
    if (document.querySelector(".tdh-ov,#tdhInApp") || !T.cfg.named || !T.cfg.mode) return;
    let seeding = null;
    if (!ls("tdh.seeded")) { ls("tdh.seeded", "1"); seeding = seedSamples().catch(e => { console.warn("測試資料沒放成功", e); return false; }); }
    const after = async () => { if (seeding && await seeding && T.refreshNow) T.refreshNow(); };
    // 2026-12-04：設定時選「試試打卡功能」的人：教學結束（看完或跳過）直接帶到打卡頁（【測試】《勸世好姐妹》會自動選好）
    if (!ls("tdh.tour")) showTour(() => { after(); if (T._tourGo) return; if (T.cfg.who === "punch") { setTimeout(() => { T.showTab && T.showTab("live"); qHint(); }, 260); } });
    else { after(); if (!ls("tdh.tour.news") && T.ui && T.ui() === "D1") runTour("news"); }
    a2hsLater();
  }, 900));

  // ---------- 跳過全部教學之後：告訴他之後怎麼重看 ----------
  function rewatchTip() {
    if (document.querySelector(".tdh-rewatch")) return;
    const el = document.createElement("div"); el.className = "tdh-tour tdh-rewatch";
    el.innerHTML = `<div class="tt-card"><h2>之後想看再看</h2>
      <p>教學都先幫你關掉了，不會再自動跳出來。想看的時候，按頁面標題旁的「?」，或按右上角齒輪（設定）→「再看一次使用教學」。</p>
      <div class="tt-btns" style="margin-top:18px"><button type="button" class="tt-next">知道了</button></div></div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add("in"));
    try { T.track && T.track("tour_rewatch_tip_shown", {}); } catch (e) {}
    el.querySelector(".tt-next").onclick = () => { el.classList.remove("in"); setTimeout(() => el.remove(), 250); };
  }

  // ---------- iPhone：設定好、教學看完之後，才建議「加到主畫面」 ----------
  // 2026-12-01：原本在設定頁最上面就請大家先去加主畫面，很多人直接離開。現在設定存在雲端，從主畫面打開只要再登入一次就會找回設定。
  const isIOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isPWA = () => window.navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  function showA2HS(force) {
    if (document.getElementById("tdhA2hs")) return;
    if (!force) {
      if (!isIOS || isPWA() || !T.cfg.named || ls("tdh.a2hs.off")) return;
      const n = +(ls("tdh.a2hs.n") || 0), last = ls("tdh.a2hs.day") || "", today = new Date().toISOString().slice(0, 10);
      if (n >= 3 || last === today) return;   // 一天最多一次，總共最多三次
      ls("tdh.a2hs.n", String(n + 1)); ls("tdh.a2hs.day", today);
    }
    const SHARE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
    const el = document.createElement("div"); el.id = "tdhA2hs";
    el.innerHTML = `<style>
      #tdhA2hs{position:fixed;inset:0;z-index:2147482000;background:rgba(0,0,0,.35);display:flex;align-items:flex-end;opacity:0;transition:opacity .2s}
      #tdhA2hs.in{opacity:1}
      #tdhA2hs .sh{width:100%;background:var(--card,#fff);color:var(--ink,#1d1b18);border-radius:20px 20px 0 0;padding:20px 20px calc(18px + env(safe-area-inset-bottom));transform:translateY(30px);transition:transform .25s}
      #tdhA2hs.in .sh{transform:none}
      #tdhA2hs h2{font-size:19px;margin:0 0 6px}
      #tdhA2hs p{font-size:14.5px;line-height:1.6;margin:0 0 10px;color:var(--muted,#6e685f)}
      #tdhA2hs ol{margin:4px 0 12px;padding-left:22px;font-size:15px;line-height:1.9}
      #tdhA2hs .ok{background:#e4f2e8;color:#23784b;border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.55;margin-bottom:14px}
      #tdhA2hs button{width:100%;border:0;border-radius:14px;padding:14px;font:inherit;font-size:16px;font-weight:700;background:var(--accent,#2f5d50);color:var(--accent-ink,#fff)}
      #tdhA2hs .no{background:transparent;color:var(--muted,#8a8378);font-weight:400;font-size:13.5px;padding:10px;margin-top:4px}
    </style><div class="sh" role="dialog" aria-label="加到主畫面">
      <h2>📱 加到主畫面，下次一點就開</h2>
      <p>像 App 一樣全螢幕，打卡、Call 人都更快。</p>
      <ol><li>按 Safari 下方的分享按鈕 ${SHARE}</li><li>往下滑，選「加入主畫面」</li><li>從主畫面打開「劇場幫幫」，按一次「登入 Google」</li></ol>
      <div class="ok">✓ 你的設定和資料都存在雲端，從主畫面打開登入後會自動找回，不用重新設定。</div>
      <button type="button" class="y">知道了</button><button type="button" class="no">不要再提醒</button></div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add("in"));
    try { T.track && T.track("pwa_tip_shown", { n: +(ls("tdh.a2hs.n") || 0) }); } catch (e) {}
    const close = (how) => { try { T.track && T.track("pwa_tip_dismissed", { how }); } catch (e) {} if (how === "never") ls("tdh.a2hs.off", "1"); el.classList.remove("in"); setTimeout(() => el.remove(), 220); };
    el.querySelector(".y").onclick = () => close("ok");
    el.querySelector(".no").onclick = () => close("never");
    el.onclick = (e) => { if (e.target === el) close("outside"); };
  }
  // 等教學、設定畫面都關掉，再多等幾秒才出現（不要一進來就打斷）
  function a2hsLater() {
    if (!isIOS || isPWA()) return;
    let calm = 0, tries = 0;
    const tick = () => {
      if (++tries > 120) return;   // 最多等 4 分鐘
      const busy = document.querySelector(".tdh-tour,.tdh-ov,#tdhInApp,.modal.on,.mg-modal");
      calm = busy ? 0 : calm + 1;
      if (calm >= 3) showA2HS(false); else setTimeout(tick, 2000);
    };
    setTimeout(tick, 4000);
  }
  T.showA2HS = showA2HS;
})();
