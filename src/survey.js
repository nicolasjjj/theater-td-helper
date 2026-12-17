// 劇場幫幫｜打卡後的一題問卷（2026-12-06）
// 畫面跟「回報問題」同一種：從下方滑上來的卡片（ak-ov／ak-sh，樣式在 asks.js）。
// 題目、觸發時機（第一次 punch_recorded 或 timesheet_generated，2 秒後）都和 PostHog 問卷「你最想用劇場幫幫做什麼？」一樣；
// 答案用 PostHog 問卷的事件格式送出（survey shown／sent／dismissed），所以 PostHog 後台的回答統計照舊。
// 上線時要把 PostHog 那份問卷改成「api」類型，不然會跳出兩個。
(() => {
  const T = window.__tdh = window.__tdh || {};
  const SID = "01a22d96-e9cb-0000-53f2-6d7cf66222fa", QID = "41b381c9-4f49-4ad1-ba40-ff220d142f42";
  const QUESTION = "你最想用劇場幫幫做什麼？";
  const CHOICES = ["打卡算時段", "時段表", "記錄案子跟人員", "Call 人", "同步行事曆", "其他（自己填）"];
  const LS = "tdh.svy.punch";                       // done：回答過或關掉過，不再問
  // 2026-12-10：12-06 以前是 PostHog 自己的問卷視窗，回答過的紀錄存在 seenSurvey_<問卷 ID>（後面可能多一段 _第幾輪）。
  // 這裡沒看那個紀錄，答過的人被問了第二次（3 天內 2 位）。有那個紀錄就當作問過了。
  const seenOld = () => { try { for (let k = 0; k < localStorage.length; k++) { const n = localStorage.key(k) || ""; if (n.indexOf("seenSurvey_" + SID) === 0) return true; } } catch (e) {} return false; };
  const get = () => { try { const v = localStorage.getItem(LS); if (v) return v; if (seenOld()) { localStorage.setItem(LS, "old"); return "old"; } return null; } catch (e) { return null; } };
  const set = (v) => { try { localStorage.setItem(LS, v); } catch (e) {} };
  const base = () => ({ $survey_id: SID, $survey_name: QUESTION });
  let showing = false, timer = 0;
  // 2026-12-18：「問過了」也存在帳號的雲端設定，換手機、換電腦不會再被問一次（有人在電腦答過，換手機又跳出來）
  const online = () => { const c = T.cfg || {}; return c.mode === "google" && c.named && (c.gSession || c.gRefresh) && T.gstore && T.gstore.surveySet; };
  const toCloud = async (v) => { if (!online()) return; try { await T.gstore.surveySet(v); T.setCfg({ svy: v }); } catch (e) {} };   // 沒存成功：下次打開再補
  const askedBefore = async () => {
    if (get()) return true;
    let v = (T.cfg || {}).svy || "";
    if (!v && online()) v = await T.gstore.surveyGet();
    if (v) { set(v); T.setCfg({ svy: v }); }
    return !!v;
  };
  // 讀不到雲端時先不要問（下次打卡再看），寧可少問一次
  const ask = async () => { try { if (!(await askedBefore())) show(); } catch (e) {} };
  // 這台以前就問過、帳號裡還沒有紀錄：打開 App 後補上
  setTimeout(() => { try { const v = get(); if (v && !(T.cfg || {}).svy) toCloud(v); } catch (e) {} }, 4000);

  function show() {
    if (showing || get() || document.querySelector(".ak-ov,.tdh-tour,.tdh-ov,#tdhInApp,.mg-modal,.modal.on")) return;
    showing = true;
    const ov = document.createElement("div"); ov.className = "ak-ov svy-ov";
    ov.innerHTML = `<div class="ak-sh"><div class="ak-grab"></div>
      <div class="ak-hd"><h3>${QUESTION}</h3><button type="button" class="svy-x">先不要</button></div>
      <div class="ak-sub">選一個最重要的就好</div>
      <div class="ak-body"><div class="ak-chips svy-ch">${CHOICES.map((c, i) => `<button type="button" class="ak-c" data-i="${i}">${c}</button>`).join("")}</div>
      <input class="ak-q svy-o" maxlength="200" placeholder="想用來做什麼？" style="display:none;margin-top:10px"></div>
      <button type="button" class="ak-done svy-go">送出</button></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add("in"));
    T.track && T.track("survey shown", base());
    let sel = -1, sent = false;
    const other = ov.querySelector(".svy-o"), go = ov.querySelector(".svy-go");
    const close = () => { showing = false; ov.classList.remove("in"); setTimeout(() => ov.remove(), 250); };
    const dismiss = () => { if (!sent) { set("dismissed"); toCloud("dismissed"); T.track && T.track("survey dismissed", Object.assign(base(), { $set: { ["$survey_dismissed/" + SID]: true } })); } close(); };
    ov.querySelector(".svy-ch").addEventListener("click", (e) => {
      const b = e.target.closest(".ak-c"); if (!b) return;
      ov.querySelectorAll(".ak-c").forEach(x => x.classList.toggle("on", x === b)); sel = +b.dataset.i;
      other.style.display = sel === CHOICES.length - 1 ? "block" : "none"; if (other.style.display === "block") other.focus();
    });
    go.onclick = () => {
      if (sel < 0) { go.textContent = "先選一個"; setTimeout(() => (go.textContent = "送出"), 1200); return; }
      const ans = sel === CHOICES.length - 1 && other.value.trim() ? other.value.trim().slice(0, 200) : CHOICES[sel];   // 自己填的字也會送給 PostHog 看（只看得到回答，沒有姓名）
      sent = true; set("done"); toCloud("done");
      T.track && T.track("survey sent", Object.assign(base(), { $survey_response: ans, $survey_questions: [{ id: QID, question: QUESTION, response: ans }], $set: { ["$survey_responded/" + SID]: true } }));
      const sh = ov.querySelector(".ak-sh");
      sh.innerHTML = `<div class="ak-grab"></div><div class="ak-hd"><h3>謝謝你</h3></div><div class="ak-sub">你的回答會直接影響接下來先做什麼。</div><button type="button" class="ak-done svy-ok">關閉</button>`;
      sh.querySelector(".svy-ok").onclick = close; setTimeout(close, 4000);
    };
    ov.querySelector(".svy-x").onclick = dismiss;
    ov.onclick = (e) => { if (e.target === ov) dismiss(); };
  }

  // 等 analytics.js 把 T.track 換成正式版之後，攔住這兩個事件
  const hook = () => {
    const orig = T.track; if (!orig || orig.__svy) return;
    const w = function (ev) { try { if ((ev === "punch_recorded" || ev === "timesheet_generated") && !get()) { clearTimeout(timer); timer = setTimeout(ask, 2000); } } catch (e) {} return orig.apply(this, arguments); };
    w.__svy = true; T.track = w;
  };
  hook(); setTimeout(hook, 0);
  T.surveyPreview = show;   // 測試用：T.surveyPreview() 立刻跳出（不看有沒有回答過；先 localStorage.removeItem("tdh.svy.punch")）
})();
