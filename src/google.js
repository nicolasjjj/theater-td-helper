// 劇場幫幫｜Google 登入、劇場幫幫雲端資料庫的憑證、Google 雲端硬碟（時段表）
// 用「授權碼」流程：網頁導到 Google 登入 → 回到網頁 → 經過 /api/google 換成權杖。
// 權限只有 drive.file：只能看到這個 app 自己建立的檔案，碰不到使用者其他的雲端資料。
(() => {
  const T = window.__tdh;
  const SCOPE = "openid email profile https://www.googleapis.com/auth/drive.file";
  const AT = "tdh.gat";   // 存短效權杖（約一小時）
  let conf = null, access = (() => { try { return JSON.parse(localStorage.getItem(AT) || "null"); } catch (e) { return null; } })();
  const redirect = () => location.origin + "/";
  const err = (code, message) => Object.assign(new Error(message), { code });

  async function config() {
    // 2026-12-10：沒拿到（網路斷掉、電腦睡醒、逾時）不要記住，下次按再重拿一次。
    // 之前失敗結果會一直留著，分頁開久了按「建立 Google 試算表」就永遠顯示「還沒開通」，要重新整理才好。
    if (!conf) conf = Promise.race([
      fetch("/api/google/config", { cache: "no-store" }).then(r => r.json()),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 8000)),
    ]).then(c => { if (!c || !c.ready) conf = null; return c || { clientId: "", ready: false }; })
      .catch(() => { conf = null; return { clientId: "", ready: false }; });
    return conf;
  }
  function saveAccess(tok, sec) {
    access = { t: tok, exp: Date.now() + (sec - 120) * 1000 };
    try { localStorage.setItem(AT, JSON.stringify(access)); } catch (e) {}
  }

  const G = {
    get email() { return T.cfg.gEmail || ""; },
    get signedIn() { return !!T.cfg.gRefresh; },
    CAL_SCOPE: "https://www.googleapis.com/auth/calendar.app.created",
    hasCal() { return /calendar/.test(T.cfg.gScope || ""); },
    // 2026-12-20：結案「支出」可以從 Gmail 匯入發票 PDF（只讀、只在使用者按下時才搜尋）
    GMAIL_SCOPE: "https://www.googleapis.com/auth/gmail.readonly",
    hasGmail() { return /gmail\.readonly/.test(T.cfg.gScope || ""); },
    async ready() { return (await config()).ready; },
    // 導到 Google 登入；回來後頁面會重新載入。after：回來後要自動做的事（例如 "sheet"）
    async login(after, extra) {
      const c = await config();
      if (!c.ready) throw err("not_configured", "Google 登入還沒設定好");
      const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
      try { localStorage.setItem("tdh.gstate", JSON.stringify({ state, after: after || "", hash: location.hash })); } catch (e) {}
      const q = new URLSearchParams({ client_id: c.clientId, redirect_uri: redirect(), response_type: "code", scope: SCOPE + (extra ? " " + extra : "") + (extra !== G.CAL_SCOPE && /calendar/.test(T.cfg.gScope || "") ? " " + G.CAL_SCOPE : "") + (extra !== G.GMAIL_SCOPE && G.hasGmail() ? " " + G.GMAIL_SCOPE : ""), access_type: "offline", prompt: "consent", include_granted_scopes: "true", state });
      if (T.cfg.gEmail) q.set("login_hint", T.cfg.gEmail);
      location.href = "https://accounts.google.com/o/oauth2/v2/auth?" + q;
      await new Promise(() => {});
    },
    logout() {
      T.setCfg({ gRefresh: "", gEmail: "", gRoot: "", gSheetDir: "", gSession: "", gSessionExp: 0, cloud: "", gScope: "" });
      access = null; try { localStorage.removeItem(AT); } catch (e) {}
    },
    async token() {
      if (access && access.exp > Date.now()) return access.t;
      if (!T.cfg.gRefresh) throw err("google_login", "請先登入 Google");
      const r = await fetch("/api/google/refresh", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ refresh_token: T.cfg.gRefresh }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { if (r.status === 401) G.logout(); throw err(r.status === 401 ? "google_login" : "tool_error", r.status === 401 ? "Google 登入過期了，請重新登入" : "Google 暫時沒有回應"); }
      saveAccess(j.access_token, j.expires_in || 3600);
      if (j.session) T.setCfg({ gSession: j.session, gSessionExp: j.session_exp || 0, cloud: j.uid || T.cfg.cloud || "" });
      if (j.scope) T.setCfg({ gScope: j.scope });
      return access.t;
    },
    // 劇場幫幫雲端資料庫的登入憑證（30 天）：快過期就用 Google 換一張新的
    async session(force) {
      if (!force && T.cfg.gSession && (T.cfg.gSessionExp || 0) > Date.now() + 864e5) return T.cfg.gSession;
      access = null; await G.token();
      if (!T.cfg.gSession) throw err("google_login", "請重新登入 Google");
      return T.cfg.gSession;
    },
    // 呼叫劇場幫幫雲端資料庫
    async cloud(path, body) {
      for (let i = 0; i < 2; i++) {
        const tok = await G.session(i > 0);
        const res = await fetch("/api/data" + path, { method: body === undefined ? "GET" : "POST", headers: Object.assign({ Authorization: "Bearer " + tok }, body === undefined ? {} : { "Content-Type": "application/json" }), body: body === undefined ? undefined : JSON.stringify(body) });
        if (res.status === 401 && i === 0) continue;
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw err(res.status === 401 ? "google_login" : "tool_error", res.status === 401 ? "Google 登入過期了，請重新登入" : (j.detail || j.error || ("雲端 " + res.status)));
        return j;
      }
    },
    // 呼叫 Google API（自動帶權杖、過期重試一次）
    async api(url, opt = {}) {
      for (let i = 0; i < 2; i++) {
        const tok = await G.token();
        const res = await fetch(url, { method: opt.method || "GET", headers: Object.assign({ Authorization: "Bearer " + tok }, opt.body !== undefined ? { "Content-Type": "application/json" } : {}, opt.headers || {}), body: opt.body !== undefined ? (typeof opt.body === "string" ? opt.body : JSON.stringify(opt.body)) : undefined });
        if (res.status === 401 && i === 0) { access = null; continue; }
        if (res.status === 204) return {};
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw err(res.status === 404 ? "not_found" : res.status === 403 ? "forbidden" : "tool_error", (j.error && j.error.message) || ("Google " + res.status));
        return j;
      }
    },
    // 雲端硬碟：找或建立資料夾（drive.file 只看得到這個 app 建的資料夾）
    async folder(name, parent) {
      const q = `name = '${name.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false` + (parent ? ` and '${parent}' in parents` : "");
      const r = await G.api("https://www.googleapis.com/drive/v3/files?" + new URLSearchParams({ q, fields: "files(id,name)", pageSize: "5" }));
      if (r.files && r.files[0]) return r.files[0].id;
      const made = await G.api("https://www.googleapis.com/drive/v3/files?fields=id", { method: "POST", body: Object.assign({ name, mimeType: "application/vnd.google-apps.folder" }, parent ? { parents: [parent] } : {}) });
      return made.id;
    },
    async fileOk(id) {
      if (!id) return false;
      try { const m = await G.api(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,trashed`); return !!m.id && !m.trashed; } catch (e) { return false; }
    },
    async rootFolder() {
      if (await G.fileOk(T.cfg.gRoot)) return T.cfg.gRoot;
      const id = await G.folder("劇場幫幫"); T.setCfg({ gRoot: id }); return id;
    },
    // 時段表放在「劇場幫幫 / 案名 / 時段表」；建不出來就放在「劇場幫幫」這一層
    async caseSheetFolder(name) {
      const root = await G.rootFolder();
      const nm = String(name || "").replace(/[\\/]/g, "／").trim();
      if (!nm) return root;
      try { return await G.folder("時段表", await G.folder(nm, root)); } catch (e) { return root; }
    },
    async sheetFolder() {
      if (await G.fileOk(T.cfg.gSheetDir)) return T.cfg.gSheetDir;
      const id = await G.folder("時段表", await G.rootFolder()); T.setCfg({ gSheetDir: id }); return id;
    },
  };
  T.google = G;

  // 從 Google 登入頁回來：用授權碼換權杖
  T.googleReturn = (async () => {
    const u = new URL(location.href), code = u.searchParams.get("code"), state = u.searchParams.get("state"), e = u.searchParams.get("error");
    if (!code && !e) return null;
    let saved = {}; try { saved = JSON.parse(localStorage.getItem("tdh.gstate") || "{}"); localStorage.removeItem("tdh.gstate"); } catch (x) {}
    history.replaceState(null, "", "/" + (saved.hash || ""));
    if (e) return { error: e === "access_denied" ? "你取消了 Google 登入。" : "Google 登入失敗：" + e };
    if (!state || state !== saved.state) return { error: "Google 登入失敗，請再試一次。" };
    const r = await fetch("/api/google/token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, redirect_uri: redirect() }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { error: "Google 登入失敗：" + (j.detail || j.error || r.status) };
    saveAccess(j.access_token, j.expires_in || 3600);
    if (j.uid && T.cfg.cloud && T.cfg.cloud !== j.uid) { T.setCfg({ cloudReady: false }); if (T.snap) T.snap.clear(); }   // 換了另一個帳號
    if (j.session) T.setCfg({ gSession: j.session, gSessionExp: j.session_exp || 0, cloud: j.uid || "" });
    T.setCfg(Object.assign({ gEmail: j.email || T.cfg.gEmail || "", gName: j.name || T.cfg.gName || "", gPic: j.picture || T.cfg.gPic || "" }, j.refresh_token ? { gRefresh: j.refresh_token } : {}));
    // 登入畫面上「雲端硬碟」那一項沒打勾：Google 不給存取檔案的權限
    if (j.scope) T.setCfg({ gScope: j.scope });
    if (j.scope && !/drive\.file|auth\/drive\b/.test(j.scope)) { try { sessionStorage.setItem("tdh.noScope", "1"); } catch (e) {} }
    else { try { sessionStorage.removeItem("tdh.noScope"); } catch (e) {} }
    return { ok: true, after: saved.after || "" };
  })();
})();
