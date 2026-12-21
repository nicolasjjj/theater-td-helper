  // ---------- 劇場幫幫：時段表（Google 試算表與 Excel 共用） ----------
  // 這段程式由 build.py 插進網頁本體，可以直接用網頁裡的 SLOTS、fmtSeg、lateSeg、md、wk、ruleLines、colL、rgb、EXP_TAB、EXP_ROWS。
  // 版面：一行標題 → 深色表頭（組別色塊＋日期）→ 每人兩列（上：上下班時間，下：段數）→ 總計 → 說明。不凍結。
  const T_EXP = () => window.__tdh && window.__tdh.expense;
  function prettyPlan(s) {
    const P = { ink: "#1F1D1A", muted: "#6E685F", time: "#3F3B35", line: "#DDD8CE", head: "#2B2A27", head2: "#3A3833", white: "#FFFFFF",
      zebra: "#F6F4EF", seg: "#DDEBE3", segInk: "#24513F", totRow: "#E8E4DB", warn: "#C0803A", red: "#B3261E" };
    const GC = { "進場": ["#3B6EA5", "#5383BA"], "裝車": ["#6B7280"], "裝台": ["#3F9A5A"], "拆台": ["#C27A1A"], "卸車": ["#7A5AA8"], "交通": ["#6B7280"] };
    const gColor = (g) => { const a = GC[g.group] || ["#6B7280"]; return a[((g.week || 1) - 1) % a.length]; };
    const FONT = "Noto Sans TC";
    const nDay = s.allCols.length;
    const C = { pad: 0, name: 1, rate: 2, prep: 3, day0: 4 };   // 最前面留一欄空白，文字不貼邊
    C.dEnd = C.day0 + nDay; C.total = C.dEnd; C.pay = C.dEnd + 1; C.send = C.dEnd + 2; C.note = C.dEnd + 3;
    const W = C.note + 1, row = () => Array(W).fill("");
    const CW = Array(W).fill(72);
    CW[C.pad] = 18; CW[C.name] = 118; CW[C.rate] = 64; CW[C.prep] = 104; CW[C.total] = 70; CW[C.pay] = 92; CW[C.send] = 92; CW[C.note] = 170;
    s.allCols.forEach((col, k) => { CW[C.day0 + k] = col.d.slot ? 64 : 72; });
    // 2026-12-21：裝車前置（+0.5／+1 段）放到「前置」欄：「12/13（日）」換行寫前置內容；前置欄寬度照最長的一行拉寬，不讓一行被切成兩行
    const preOf = (p) => { const L = []; let S = 0; if (p.role !== "TD") p.cells.forEach((cell, k) => { const x = cell.raw; if (!cell.text || !x || !x.pre) return; const d = s.allCols[k].d.date, rest = (x.note || []).slice(1); L.push(`${md(d)}（${wk(d)}）` + (rest.length ? "\n" + rest.join("、") : "")); S += x.pre; }); return { L, S }; };
    const prepTxt = (p) => [p.prep || "", ...preOf(p).L].filter(Boolean).join("\n");
    const fw = (v, f) => Math.max(0, ...String(v).split("\n").map(ln => { let w = 0; for (const ch of ln) w += /[\u2E80-\uFF60]/.test(ch) ? f * 1.34 : f * 0.8; return w; }));
    CW[C.prep] = Math.min(360, Math.max(104, Math.ceil(Math.max(0, ...s.people.map(p => fw(prepTxt(p), 9))) + 26)));
    const EXPS = (s.exps || []).slice(), NX = EXPS.length ? EXPS.length + 2 : EXP_ROWS;   // 支出明細：有記帳的話先填進去，格子不夠就多開幾列
    const expRef = `'${EXP_TAB}'!G${2 + NX + 1}`;
    const lead = window.TDN();

    const rows = [];
    const R = { title: 0, grp: 1, date: 2 };
    const t0 = row(); t0[C.name] = s.title; rows.push(t0);
    const g1 = row(), g2 = row();
    g1[C.name] = "人員"; g1[C.rate] = "時段費"; g1[C.prep] = "前置";
    s.groups.forEach(g => { g1[C.day0 + g.start] = g.glabel.replace("\n", ""); });
    s.allCols.forEach((col, k) => { g2[C.day0 + k] = `${md(col.d.date)} ${wk(col.d.date)}`; });
    g1[C.total] = "時段數"; g1[C.pay] = "金額"; g1[C.send] = "匯款金額"; g1[C.note] = "備註";
    rows.push(g1, g2);

    const lines = (v) => String(v).split("\n").length;
    const personStart = rows.length, heights = [], tagCells = [];   // tagCells：有「午+、晚+、超+」補充的格子，補充文字另外上色
    s.people.forEach((p) => {
      const a = row(), b = row(), ra = rows.length + 1, rb = ra + 1;
      a[C.name] = p.name;
      b[C.name] = p.roleText.replace(/\n/g, " ");
      a[C.rate] = p.flat ? "整筆" : (p.rate || "");
      a[C.prep] = prepTxt(p);
      b[C.prep] = p.prepSeg === "" ? "" : p.prepSeg;
      { const pr = preOf(p); if (pr.S) b[C.prep] = (+b[C.prep] || 0) + pr.S; }
      p.cells.forEach((cell, k) => {
        const x = cell.raw;
        if (!cell.text || !x) return;
        const t = [];
        if (x.lunch) t.push(`午+${fmtSeg(x.lunch)}`);
        if (x.dinner) t.push(`晚+${fmtSeg(x.dinner)}`);
        const ls = x.adj === null || x.adj === undefined ? lateSeg(x.tin, x.tout) : 0;
        if (ls) t.push(`超+${fmtSeg(ls)}`);
        (x.pre ? [] : (x.note || [])).forEach(n => t.push(n));   // 有前置的：前置與內容已經放在「前置」欄
        const tm = x.slot ? SLOTS[x.slot] : `${x.tin || "?"}\n${x.tout || "?"}`;
        a[C.day0 + k] = tm + (t.length ? "\n" + t.join(" ") : "");
        if (t.length) tagCells.push({ r: rows.length, c: C.day0 + k, text: a[C.day0 + k], at: tm.length + 1 });
        b[C.day0 + k] = cell.seg === "" ? "" : cell.seg - (x.pre || 0);
      });
      const segFrom = colL(C.prep), segTo = colL(C.dEnd - 1);
      a[C.total] = `=SUM(${segFrom}${rb}:${segTo}${rb})`;
      a[C.pay] = p.flat !== null && p.flat !== undefined ? p.flat
        : p.subSeg ? `=(${colL(C.total)}${ra}-${p.subSeg})*N(${colL(C.rate)}${ra})+${p.subSeg * p.subRate}`   // 代班的段數比照 TD 時段費
        : `=IF(N(${colL(C.rate)}${ra})=0,"",${colL(C.total)}${ra}*${colL(C.rate)}${ra})`;
      if (p.role === "TD") {
        a[C.send] = `=IF(${colL(C.pay)}${ra}="","",${colL(C.pay)}${ra}+N(${expRef}))`;
        a[C.note] = `=IF(N(${expRef})>0,"${lead}墊款 "&TEXT(${expRef},"#,##0")&" 元"&CHAR(10)&"詳見「${EXP_TAB}」分頁","")`;
      } else { a[C.send] = `=${colL(C.pay)}${ra}`; if (p.subSeg) a[C.note] = `代班 ${fmtSeg(p.subSeg)} 段比照${lead}時段費 ${p.subRate}`; }
      rows.push(a, b);
      // 列高：照「換行後」的行數算（中文字一個字一格寬），讓前置內容、格子裡的字、備註都能全部露出來
      const vis = (v, px, f) => String(v).split("\n").reduce((n, ln) => { let w = 0; for (const ch of ln) w += /[\u2E80-\uFF60]/.test(ch) ? f * 1.34 : f * 0.8; return n + Math.max(1, Math.ceil(w / Math.max(20, px - 16))); }, 0);
      let la = 1;
      a.forEach((v, c) => { if (typeof v !== "string" || v.startsWith("=") || !v) return; la = Math.max(la, vis(v, CW[c] || 72, c === C.note ? 9.5 : c === C.prep ? 9 : c >= C.day0 ? 11.5 : 11)); });
      heights.push(Math.max(40, la * 17 + 20), 28);
    });
    const last = rows.length;
    const ft = row(), sumCol = (c) => `=SUM(${colL(c)}${personStart + 1}:${colL(c)}${last})`;
    ft[C.dEnd - 1 >= C.day0 ? C.dEnd - 1 : C.prep] = "總計"; ft[C.total] = sumCol(C.total); ft[C.pay] = sumCol(C.pay); ft[C.send] = sumCol(C.send);
    const legEnd = C.dEnd - 1 >= C.day0 ? C.prep + 1 : C.prep;   // 午+／晚+／超+ 說明放在總計列左邊（姓名～前置）
    ft[C.name] = "午+ 午餐誤餐　晚+ 晚餐誤餐　超+ 超過 22:00";
    rows.push(ft);
    rows.push(row());
    const ruleR = rows.length; const ru = row(); ru[C.name] = ruleLines(s.late).join("\n"); rows.push(ru);

    // 支出明細表
    const rows2 = [["", `${s.short}・支出明細`, "", "", "", "", "", ""], ["", "發票日期", "廠商", "內容", "單據類型", "發票號碼", "金額", "備註"]];
    for (let i = 0; i < NX; i++) rows2.push(EXPS[i] && T_EXP() ? T_EXP().sheetRow(EXPS[i]) : ["", "", "", "", "", "", "", ""]);
    rows2.push(["", "總計", "", "", "", "", `=SUM(G3:G${2 + NX})`, `←${lead}墊付總金額`]);
    if (s.expDir) rows2.push(["", `=HYPERLINK("${s.expDir}","單據連結：${s.expDir}")`, "", "", "", "", "", ""]);   // 2026-12-21：最下面多一行，放所有單據的雲端硬碟資料夾連結

    const reqs = (SID, SID2, target = "sheets") => {
      const G = (a, b, c, d, sid = SID) => ({ sheetId: sid, startRowIndex: a, endRowIndex: b, startColumnIndex: c, endColumnIndex: d });
      const TF = (o = {}) => { const x = Object.assign({}, o); const col = x.color || P.ink; delete x.color; return Object.assign({ fontFamily: FONT, fontSize: 10, bold: false, foregroundColorStyle: { rgbColor: rgb(col) } }, x); };
      const fmt = (range, f, fields) => ({ repeatCell: { range, cell: { userEnteredFormat: f }, fields: fields.split(",").map(x => "userEnteredFormat." + x).join(",") } });
      const bg = (range, hex) => fmt(range, { backgroundColorStyle: { rgbColor: rgb(hex) } }, "backgroundColorStyle");
      const tx = (range, o, extra = {}, more = "") => fmt(range, Object.assign({ textFormat: TF(o) }, extra), "textFormat" + (more ? "," + more : ""));
      const al = (range, h) => fmt(range, { horizontalAlignment: h }, "horizontalAlignment");
      const line = (hex, style = "SOLID") => ({ style, colorStyle: { rgbColor: rgb(hex) } });
      const colW = (c0, c1, px, sid = SID) => ({ updateDimensionProperties: { range: { sheetId: sid, dimension: "COLUMNS", startIndex: c0, endIndex: c1 }, properties: { pixelSize: px }, fields: "pixelSize" } });
      const rowH = (a, b, px, sid = SID) => ({ updateDimensionProperties: { range: { sheetId: sid, dimension: "ROWS", startIndex: a, endIndex: b }, properties: { pixelSize: px }, fields: "pixelSize" } });
      const merge = (range) => ({ mergeCells: { range, mergeType: "MERGE_ALL" } });
      const out = [
        { updateSheetProperties: { properties: { sheetId: SID, gridProperties: { frozenRowCount: 0, frozenColumnCount: 0, hideGridlines: true } }, fields: "gridProperties.frozenRowCount,gridProperties.frozenColumnCount,gridProperties.hideGridlines" } },
        // 全表：置中、上下置中、自動換行、白底
        fmt(G(0, rows.length, 0, W), { horizontalAlignment: "CENTER", verticalAlignment: "MIDDLE", wrapStrategy: "WRAP", backgroundColorStyle: { rgbColor: rgb(P.white) }, textFormat: TF() }, "horizontalAlignment,verticalAlignment,wrapStrategy,backgroundColorStyle,textFormat"),
        // 標題：一行
        merge(G(R.title, R.title + 1, C.name, W)), al(G(R.title, R.title + 1, C.name, W), "LEFT"),
        tx(G(R.title, R.title + 1, 0, W), { fontSize: 15, bold: true }),
        rowH(R.title, R.title + 1, 44),
        // 表頭：深色底白字
        bg(G(R.grp, R.date + 1, 0, W), P.head),
        bg(G(R.date, R.date + 1, C.day0, C.dEnd), P.head2),
        tx(G(R.grp, R.date + 1, 0, W), { bold: true, fontSize: 11, color: P.white }),
        ...[C.name, C.rate, C.prep, C.total, C.pay, C.send, C.note].map(c => merge(G(R.grp, R.date + 1, c, c + 1))),
        al(G(R.grp, R.date + 1, C.name, C.name + 1), "LEFT"),
        rowH(R.grp, R.grp + 1, 28), rowH(R.date, R.date + 1, 30),
        // 人員區
        fmt(G(personStart, last, C.rate, C.rate + 1), { numberFormat: { type: "NUMBER", pattern: "#,##0" } }, "numberFormat"),
        tx(G(personStart, last, C.rate, C.rate + 1), { color: P.muted }),
        fmt(G(personStart, last + 1, C.pay, C.send + 1), { numberFormat: { type: "NUMBER", pattern: "$#,##0" } }, "numberFormat"),
        tx(G(personStart, last, C.total, C.send + 1), { fontSize: 12, bold: true }),
        tx(G(personStart, last, C.send, C.send + 1), { fontSize: 12, bold: true, color: P.red }),
        tx(G(personStart, last, C.note, C.note + 1), { color: P.muted, fontSize: 9 }, { horizontalAlignment: "LEFT" }, "horizontalAlignment"),
        // 總計列
        bg(G(last, last + 1, 0, W), P.totRow),
        tx(G(last, last + 1, 0, W), { fontSize: 12, bold: true }),
        tx(G(last, last + 1, C.send, C.send + 1), { fontSize: 12, bold: true, color: P.red }),
        al(G(last, last + 1, legEnd, C.dEnd), "RIGHT"),
        merge(G(last, last + 1, C.name, legEnd)),
        tx(G(last, last + 1, C.name, legEnd), { color: P.warn, fontSize: 9 }, { horizontalAlignment: "LEFT", verticalAlignment: "MIDDLE", wrapStrategy: "WRAP" }, "horizontalAlignment,verticalAlignment,wrapStrategy"),
        rowH(last, last + 1, 36),
        { updateBorders: { range: G(last, last + 1, 0, W), top: line(P.ink, "SOLID_MEDIUM"), bottom: line(P.ink, "SOLID_MEDIUM") } },
        rowH(last + 1, last + 2, 10),
        // 說明
        merge(G(ruleR, ruleR + 1, C.name, W)),
        fmt(G(ruleR, ruleR + 1, 0, W), { horizontalAlignment: "LEFT", verticalAlignment: "MIDDLE" }, "horizontalAlignment,verticalAlignment"),
        tx(G(ruleR, ruleR + 1, 0, W), { color: P.muted, fontSize: 9 }),
        rowH(ruleR, ruleR + 1, ruleLines(s.late).length * 15 + 12),
        ...CW.map((px, k) => colW(k, k + 1, px)),
      ];
      // 組別：彩色色塊（表頭第一列）
      s.groups.forEach(g => {
        const c0 = C.day0 + g.start, c1 = c0 + g.n;
        if (g.n > 1) out.push(merge(G(R.grp, R.grp + 1, c0, c1)));
        out.push(bg(G(R.grp, R.grp + 1, c0, c1), gColor(g)));
      });
      // 每個人兩列：上面名字／上下班時間，下面職位／段數。底色只有一個規則：一人白、一人淺灰，交錯
      s.people.forEach((p, i) => {
        const r = personStart + i * 2, base = i % 2 ? P.zebra : P.white;
        out.push(bg(G(r, r + 2, 0, W), base));
        [C.rate, C.total, C.pay, C.send, C.note].forEach(cc => out.push(merge(G(r, r + 2, cc, cc + 1))));
        out.push(al(G(r, r + 2, C.name, C.name + 1), "LEFT"));
        out.push(tx(G(r, r + 1, C.name, C.name + 1), { fontSize: 12, bold: true }));
        out.push(tx(G(r + 1, r + 2, C.name, C.name + 1), { color: P.muted, fontSize: 9 }));
        out.push(tx(G(r, r + 1, C.prep, C.dEnd), { color: P.time, fontSize: 10 }));
        out.push(tx(G(r, r + 1, C.prep, C.prep + 1), { color: P.time, fontSize: 9 }));   // 前置內容字再小一點
        out.push(al(G(r, r + 1, C.prep, C.prep + 1), "LEFT"));
        out.push(tx(G(r + 1, r + 2, C.prep, C.dEnd), { bold: true, fontSize: 11, color: P.segInk }));
        out.push(rowH(r, r + 1, heights[i * 2]), rowH(r + 1, r + 2, heights[i * 2 + 1]));
        out.push({ updateBorders: { range: G(r + 1, r + 2, 0, W), bottom: line(P.line) } });
        if (i > 0) out.push({ updateBorders: { range: G(r, r + 1, 0, W), top: line(P.line) } });   // 跨兩列合併的格子（時段費、時段數…）要從上一格補線
        if (target !== "sheets") {   // Excel：直接把有段數的格子塗淺綠
          const b = rows[r + 1];
          for (let c = C.prep; c < C.dEnd; c++) if (b[c] !== "") out.push(bg(G(r + 1, r + 2, c, c + 1), P.seg));
        }
        // 段數格子之間留一點縫，看起來一格一格
        out.push({ updateBorders: { range: G(r + 1, r + 2, C.prep, C.dEnd), innerVertical: line(base, "SOLID_THICK") } });
      });
      // 分隔線：人員｜前置與每天｜各組別｜時段數以後
      const vline = (c) => out.push({ updateBorders: { range: G(personStart, last, c, c + 1), left: line(P.ink, "SOLID_MEDIUM") } });
      vline(C.prep); s.groups.forEach(g => vline(C.day0 + g.start)); vline(C.total);
      // 補充文字（午+、晚+、超+）用淡橘色小字，和上下班時間區隔
      if (target === "sheets") tagCells.forEach(t => out.push({ updateCells: { range: G(t.r, t.r + 1, t.c, t.c + 1), fields: "userEnteredValue,textFormatRuns",
        rows: [{ values: [{ userEnteredValue: { stringValue: t.text }, textFormatRuns: [{ startIndex: 0, format: { foregroundColorStyle: { rgbColor: rgb(P.time) }, fontSize: 10 } }, { startIndex: t.at, format: { foregroundColorStyle: { rgbColor: rgb(P.warn) }, fontSize: 9 } }] }] }] } }));
      if (target === "sheets") {    // Google 試算表：有填段數就自動變淺綠（之後改資料也會跟著變）
        const ranges = s.people.map((p, i) => G(personStart + i * 2 + 1, personStart + i * 2 + 2, C.prep, C.dEnd));
        if (ranges.length) out.push({ addConditionalFormatRule: { index: 0, rule: { ranges, booleanRule: {
          condition: { type: "NOT_BLANK" }, format: { backgroundColorStyle: { rgbColor: rgb(P.seg) } } } } } });
      }
      // 支出明細表
      const E = (a, b, c, d) => G(a, b, c, d, SID2);
      const eLast = rows2.length - 1 - (s.expDir ? 1 : 0);
      out.push(
        { updateSheetProperties: { properties: { sheetId: SID2, gridProperties: { frozenRowCount: 0, hideGridlines: true } }, fields: "gridProperties.frozenRowCount,gridProperties.hideGridlines" } },
        fmt(E(0, eLast + 1, 0, 8), { verticalAlignment: "MIDDLE", wrapStrategy: "WRAP", textFormat: TF() }, "verticalAlignment,wrapStrategy,textFormat"),
        merge(E(0, 1, 1, 8)), tx(E(0, 1, 1, 8), { fontSize: 15, bold: true }, { horizontalAlignment: "LEFT" }, "horizontalAlignment"),
        bg(E(1, 2, 1, 8), P.head), tx(E(1, 2, 1, 8), { bold: true, color: P.white }, { horizontalAlignment: "CENTER" }, "horizontalAlignment"),
        fmt(E(2, eLast, 1, 2), { horizontalAlignment: "CENTER", numberFormat: { type: "DATE", pattern: "yyyy/m/d" } }, "horizontalAlignment,numberFormat"),
        fmt(E(2, eLast, 5, 6), { horizontalAlignment: "CENTER" }, "horizontalAlignment"),   // 2026-12-21：發票號碼置中
        fmt(E(2, eLast + 1, 6, 7), { horizontalAlignment: "LEFT", numberFormat: { type: "NUMBER", pattern: "$#,##0" } }, "horizontalAlignment,numberFormat"),   // 金額靠左
        bg(E(eLast, eLast + 1, 1, 8), P.totRow), tx(E(eLast, eLast + 1, 1, 8), { bold: true, fontSize: 11 }),
        merge(E(eLast, eLast + 1, 1, 6)), fmt(E(eLast, eLast + 1, 1, 6), { horizontalAlignment: "RIGHT" }, "horizontalAlignment"),
        tx(E(eLast, eLast + 1, 6, 7), { bold: true, fontSize: 11, color: P.red }),
        tx(E(eLast, eLast + 1, 7, 8), { color: P.muted, fontSize: 9 }),
        { updateBorders: { range: E(1, eLast + 1, 1, 8), innerHorizontal: line(P.line), bottom: line(P.ink, "SOLID_MEDIUM") } },
        { updateBorders: { range: E(eLast, eLast + 1, 1, 8), top: line(P.ink, "SOLID_MEDIUM") } },
        ...(s.expDir ? [merge(E(eLast + 1, eLast + 2, 1, 8)), tx(E(eLast + 1, eLast + 2, 1, 8), { fontSize: 10, color: P.muted }, { horizontalAlignment: "LEFT" }, "horizontalAlignment"), rowH(eLast + 1, eLast + 2, 28, SID2)] : []),
        ...(s.expDir && target === "sheets" ? [{ updateCells: { range: E(eLast + 1, eLast + 2, 1, 2), fields: "userEnteredValue,textFormatRuns", rows: [{ values: [{ userEnteredValue: { stringValue: "單據連結：" + s.expDir }, textFormatRuns: [{ startIndex: 0, format: { fontSize: 10, foregroundColorStyle: { rgbColor: rgb(P.muted) } } }, { startIndex: 5, format: { fontSize: 10, underline: true, link: { uri: s.expDir }, foregroundColorStyle: { rgbColor: { red: 0.07, green: 0.33, blue: 0.8 } } } }] }] }] } }] : []),
        colW(0, 1, 16, SID2), colW(1, 2, 95, SID2), colW(2, 3, 150, SID2), colW(3, 4, 170, SID2), colW(4, 5, 110, SID2), colW(5, 6, 115, SID2), colW(6, 7, 90, SID2), colW(7, 8, 200, SID2),
        rowH(0, 1, 40, SID2), rowH(1, 2, 30, SID2), rowH(2, eLast, 26, SID2), rowH(eLast, eLast + 1, 32, SID2),
      );
      return out;
    };
    return { rows, rows2, reqs, W, C, last };
  }

  // ---------- 時段表截圖卡片（全螢幕、手機直拿自動橫放）：照 Google 試算表的樣子 ----------
  // 一人兩列：上面上下班時間（分兩行，補段橘字），下面綠色段數；前置內容全部寫在前置格
  function wideShotHtml(s) {
    const GC = { "進場": ["#3B6EA5", "#5383BA"], "裝車": ["#6B7280"], "裝台": ["#3F9A5A"], "拆台": ["#C27A1A"], "卸車": ["#7A5AA8"], "交通": ["#6B7280"] };
    const gColor = (g) => { const a = GC[g.group] || ["#6B7280"]; return a[((g.week || 1) - 1) % a.length]; };
    const tags = (x) => {
      const t = [];
      if (x.lunch) t.push(`午+${fmtSeg(x.lunch)}`);
      if (x.dinner) t.push(`晚+${fmtSeg(x.dinner)}`);
      const ls = x.adj === null || x.adj === undefined ? lateSeg(x.tin, x.tout) : 0;
      if (ls) t.push(`超+${fmtSeg(ls)}`);
      (x.note || []).forEach(n => t.push(n));
      return t.length ? `<span class="c-e">${t.map(esc).join(" ")}</span>` : "";
    };
    const grand = s.people.reduce((a, p) => a + (p.pay || 0), 0), segs = s.people.reduce((a, p) => a + p.total, 0);
    const vn = [...new Set(s.weeks.map(w => w.venue).filter(Boolean))];
    let h = `<div class="tsc"><div class="c-wm">劇場幫幫</div><div class="k">舞台技術人員時段統計表</div><div class="t">${esc(s.short)}</div>${vn.length ? `<div class="v">@${esc(vn.join("、"))}</div>` : ""}
      <table><tr class="c-h"><th rowspan="2" class="l">姓名</th><th rowspan="2">職稱</th><th rowspan="2">時段費</th><th rowspan="2">前置</th>${s.groups.map(g => `<th colspan="${g.n}" style="background:${gColor(g)}">${esc(g.glabel.replace("\n", ""))}</th>`).join("")}<th rowspan="2">時段數</th><th rowspan="2">金額</th></tr>
      <tr class="c-h d">${s.allCols.map(col => `<th>${md(col.d.date)}<small> ${wk(col.d.date)}</small></th>`).join("")}</tr>`;
    s.people.forEach((p, i) => {
      const z = i % 2 ? " z" : "";
      const rate = p.flat ? "整筆" : p.rate ? money(p.rate) : `<em>未填</em>`;
      h += `<tr class="c-a${z}"><td rowspan="2" class="c-n">${esc(p.name)}</td><td rowspan="2" class="c-r">${esc(p.roleText).replace(/\n/g, "<br>")}</td><td rowspan="2" class="c-rt">${rate}</td><td class="c-p">${p.prep ? esc(p.prep).replace(/\n/g, "<br>") : ""}</td>`
        + p.cells.map(cell => { const x = cell.raw; return cell.text && x ? `<td>${x.slot ? esc(SLOTS[x.slot]) : `${esc(x.tin || "?")}<br>${esc(x.tout || "?")}`}${tags(x)}</td>` : `<td></td>`; }).join("")
        + `<td rowspan="2" class="c-b">${fmtSeg(p.total)}</td><td rowspan="2" class="c-b c-m">${p.pay !== null && p.pay !== undefined ? "$" + money(p.pay) : "—"}</td></tr>`;
      h += `<tr class="c-bb${z}"><td>${p.prepSeg !== "" ? `<span class="c-s">${fmtSeg(p.prepSeg)}</span>` : ""}</td>`
        + p.cells.map(cell => cell.text && cell.raw ? `<td><span class="c-s">${cell.seg === "" ? "?" : fmtSeg(cell.seg)}</span></td>` : `<td></td>`).join("") + `</tr>`;
    });
    h += `<tr class="c-t"><td colspan="4" class="c-tl"><span class="c-l"><i>午+</i>午餐誤餐　<i>晚+</i>晚餐誤餐　<i>超+</i>超過 22:00</span></td><td colspan="${s.allCols.length}" class="c-tr">總計</td><td class="c-b">${fmtSeg(segs)}</td><td class="c-b c-m">$${money(grand)}</td></tr></table>
      <div class="c-f">${ruleLines(s.late).map(esc).join("<br>")}</div></div>`;
    return h;
  }
  (() => { const st = document.createElement("style"); st.textContent = `
  .tsc .c-wm{position:absolute;top:14px;right:20px;font-size:10.5px;font-weight:700;letter-spacing:.12em;color:#B8B1A6;opacity:.75}
  .shot-wide .tsc{position:relative;display:inline-block;background:#fff;color:#1F1D1A;padding:18px 20px 24px;font-family:"Noto Sans TC",-apple-system,"PingFang TC",sans-serif;width:max-content}
  .tsc .k{font-size:11px;letter-spacing:.15em;color:#8a847a}.tsc .t{font-size:20px;font-weight:700;margin:2px 0 1px;white-space:nowrap}.tsc .v{font-size:12px;color:#6E685F}
  .tsc table{border-collapse:separate;border-spacing:0;font-variant-numeric:tabular-nums;margin-top:8px}
  .tsc th,.tsc td{white-space:nowrap;text-align:center;vertical-align:middle}
  .tsc td{border:0;border-bottom:1px solid #DDD8CE;padding:3px 6px;font-size:11px;display:table-cell;background:transparent}
  .tsc .c-h th{background:#2B2A27;color:#fff;font-weight:700;font-size:11px;padding:5px 6px}.tsc .c-h th.l{text-align:left}
  .tsc .c-h.d th{background:#3A3833;font-size:10.5px;font-weight:500}.tsc .c-h small{opacity:.7}
  .tsc tr.c-a td{border-bottom:0;padding-bottom:1px;color:#3F3B35;line-height:1.25;font-size:10.5px}.tsc tr.c-bb td{padding-top:0;padding-bottom:4px}
  .tsc tr.z td{background:#F6F4EF}.tsc .c-n{text-align:left;font-weight:700;font-size:12px;color:#1F1D1A!important}.tsc .c-r{color:#3F3B35;font-size:10.5px;line-height:1.3}.tsc .c-rt{font-size:11px;color:#3F3B35}.tsc .c-rt em{font-style:normal;color:#C0803A}.tsc tr.c-a td.c-n,.tsc tr.c-a td.c-r,.tsc tr.c-a td.c-rt,.tsc tr.c-a td.c-b{border-bottom:1px solid #DDD8CE!important}
  .tsc .c-p{font-size:9.5px;line-height:1.3;text-align:left!important}
  .tsc .c-s{display:inline-block;background:#DDEBE3;color:#24513F;font-weight:700;border-radius:4px;padding:1px 6px;font-size:11px}
  .tsc .c-e{display:block;font-size:9px;color:#C0803A;font-weight:700}
  .tsc .c-b{font-weight:700!important;font-size:13px!important}.tsc .c-m{color:#B3261E!important}
  .tsc .c-t td{background:#E8E4DB;font-weight:700;border-top:2px solid #1F1D1A;padding:6px}.tsc .c-t td.c-tr{text-align:right}
  .tsc .c-f{margin-top:8px;font-size:9.5px;color:#6E685F;line-height:1.5;width:0;min-width:100%}
  .tsc .c-l{font-size:10px;font-weight:500;color:#3F3B35}.tsc .c-l i{font-style:normal;color:#C0803A;font-weight:700;margin-right:1px}.tsc .c-t td.c-tl{text-align:left!important}
  .tsc .c-h th.l,.tsc td.c-n,.tsc .c-t td.c-tl{padding-left:16px!important}.tsc td.c-n{padding-right:12px!important}.tsc td.c-p{padding-left:12px!important}.tsc>.k,.tsc>.t,.tsc>.v{padding-left:16px}.tsc .c-f{padding-left:16px}.tsc .c-b.c-m{padding-right:14px!important}`; document.head.appendChild(st); })();
