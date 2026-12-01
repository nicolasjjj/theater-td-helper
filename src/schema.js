// 劇場幫幫｜資料欄位（劇場幫幫雲端；舊的 Notion、Google 試算表搬家時也照這份對應）
// 欄位型別：title 標題、text 文字、number 數字、select 單選、multi 多選、rel:xxx 關聯、date 日期（可有結束日）、url 網址、checkbox 勾選、content 內文
(() => {
  const NEED_KINDS = [["全程", 6, "blue"], ["裝拆", 9, "yellow"], ["裝台", 6, "green"], ["拆台", 6, "orange"], ["裝車", 3, "gray"], ["卸車", 3, "purple"]];
  const STATUS = [["尚未開始", "gray"], ["等待製作確認", "gray"], ["全部完成", "default"]];
  NEED_KINDS.forEach(([k, n, c]) => { for (let i = 1; i <= n; i++) STATUS.push([`${k}缺${i}`, c]); });
  const AREAS = ["雙北地區", "桃竹苗地區", "中部地區", "南部地區", "東部地區", "海外地區"];
  const HOMES = ["台北", "新北", "桃園", "台中", "台南", "高雄", "其他"];
  const SCHEMA = {
    cases: { db: "劇場の案子", tab: "案子", label: "案子", icon: "🎪", fields: [
      ["案名", "title"], ["職位", "select", ["負責人", "Crew"]], ["劇團", "rel:troupe"], ["進場日期", "date"], ["進場地點", "rel:venue"],
      ["裝車時間", "date"], ["裝車時刻", "text"], ["裝車地點", "text"], ["人力分配", "text"], ["Crew 狀態", "multi", STATUS.map(x => x[0])],
      ["問過的人", "rel:crew"], ["摳的人", "rel:crew"], ["負責人姓名", "text"], ["負責人時段費", "number"], ["負責人整筆費用", "number"],
      ["Crew時段費", "number"], ["前置", "text"], ["前置段數", "number"], ["打卡", "text"], ["時段表資料夾", "url"], ["巡演", "select", []],
      ["封存", "checkbox"], ["內容", "content"], ["Crew 備註", "text"], ["我的出席", "text"], ["找我的人", "text"], ["支出", "text"], ["時段表試算表", "url"], ["製作資料表單", "text"], ["資料繳交", "text"], ["問人紀錄", "text"], ["Crew 時段", "text"]] },
    crew: { db: "劇場のCrew", tab: "人員", label: "人員", icon: "👷", fields: [
      ["姓名", "title"], ["電話", "text"], ["時段費", "number"], ["居住地區", "select", HOMES], ["車號", "text"], ["時段費紀錄", "text"], ["備註", "text"], ["找人圈", "text"]] },
    venue: { db: "劇場の場館", tab: "場館", label: "場館", icon: "🏛️", fields: [
      ["場館名稱", "title"], ["地區", "select", AREAS], ["地址", "text"]] },
    troupe: { db: "劇場の劇團", tab: "劇團", label: "劇團", icon: "🎭", fields: [
      ["劇團名稱", "title"], ["抬頭", "text"], ["統編", "text"], ["寄送地址", "text"], ["聯絡人", "text"], ["電話", "text"]] },
  };
  // 網頁本體用舊名稱（TD姓名…）；資料庫用新名稱
  const ALIAS = { "負責人姓名": "TD姓名", "負責人時段費": "TD時段費", "負責人整筆費用": "TD整筆費用" };
  const BACK = Object.fromEntries(Object.entries(ALIAS).map(([a, b]) => [b, a]));
  const LEAD = ["TD", "負責人"];
  const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const WK = "日一二三四五六";
  // 新案子的 Call Time 表格：裝車、每一天、卸車
  function callRows(start, end, load) {
    const rows = [];
    if (load) { const l = new Date(load + "T00:00:00"); rows.push([`裝車 ${l.getMonth() + 1}/${l.getDate()} (${WK[l.getDay()]})`, ""]); }
    if (start) {
      const d = new Date(start + "T00:00:00"), e = new Date((end || start) + "T00:00:00");
      for (let g = 0; d <= e && g < 60; g++, d.setDate(d.getDate() + 1)) rows.push([`${d.getMonth() + 1}/${d.getDate()} (${WK[d.getDay()]})`, ""]);
      rows.push([`${e.getMonth() + 1}/${e.getDate()} (${WK[e.getDay()]}) 拆台`, ""]);   // 進場最後一天的拆台另外一列（拆台常常是另一批人）
    }
    if (load) rows.push(["卸車", ""]);
    return rows;
  }
  // 表格列的「身分」：裝車、卸車、拆台不管後面寫什麼日期都算同一列；其他列看日期（去掉星期）
  const ctKey = (a) => { a = String(a || ""); return /裝車/.test(a) ? "裝車" : /卸車/.test(a) ? "卸車" : /拆台/.test(a) ? "拆台" : a.replace(/\s*\(.*$/, "").trim(); };
  // 我在這一檔哪幾天：{ off: [不在的列], sub: 代班的人 }
  const attOf = (r) => { try { const j = JSON.parse((r && r["我的出席"]) || "{}") || {}; return { off: Array.isArray(j.off) ? j.off : [], sub: String(j.sub || "") }; } catch (e) { return { off: [], sub: "" }; } };
  const hex32 = () => Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, "0")).join("");
  window.__tdh = window.__tdh || {};
  Object.assign(window.__tdh, { SCHEMA, ALIAS, BACK, LEAD, STATUS, NEED_KINDS, isoDay, callRows, ctKey, attOf, hex32 });
  // 內建常用場館：新使用者第一次建立資料時自動放進去（名稱, 地區）
  window.__tdh.BUILTIN_VENUES = [["ET實驗劇場", "雙北地區"], ["NT國家劇院", "雙北地區"], ["北藝中心_大劇院", "雙北地區"], ["北藝中心_球劇場", "雙北地區"], ["北藝中心_藍盒子", "雙北地區"], ["南村劇場", "雙北地區"], ["城市舞台", "雙北地區"], ["戲曲中心_多功能廳", "雙北地區"], ["戲曲中心_大表演廳", "雙北地區"], ["戲曲中心_小表演廳", "雙北地區"], ["水源劇場", "雙北地區"], ["空總劇場", "雙北地區"], ["華山烏梅劇場", "雙北地區"], ["萬座曉劇場", "雙北地區"], ["西門紅樓", "雙北地區"], ["親子劇場", "雙北地區"], ["遊心劇場", "雙北地區"], ["新竹縣政府文化局_實驗劇場", "桃竹苗地區"], ["新竹縣政府文化局_演藝廳", "桃竹苗地區"], ["桃園米倉劇場", "桃竹苗地區"], ["台中歌劇院_中劇院", "中部地區"], ["台中歌劇院_大劇場", "中部地區"], ["台中歌劇院_大劇院", "中部地區"], ["台中歌劇院_小劇場", "中部地區"], ["員林演藝廳", "中部地區"], ["台南原生劇場", "南部地區"], ["台南吳園", "南部地區"], ["大東文化中心演藝廳", "南部地區"], ["屏東演藝廳", "南部地區"], ["衛武營_戲劇院", "南部地區"], ["衛武營_繪景工廠", "南部地區"], ["屏東藝術館", "南部地區"], ["高雄中山堂", "南部地區"], ["宜蘭傳藝中心_蔣渭水演藝廳", "東部地區"], ["廣藝廳", ""]];
})();
