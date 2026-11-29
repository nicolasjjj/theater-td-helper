"""搬家：舊的 Notion 使用者 → 看到搬家畫面 → Google 登入 → 從 Notion 搬過來 → 資料、關聯、Call Time 表格都在"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from fake_notion import Fake
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8804), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.tour','1');localStorage.setItem('tdh.seeded','1');['find','live','close'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://127.0.0.1:8804/"
async def main():
    fk = Fake(); fg = FakeGoogle(); fc = FakeCloud()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await ctx.add_init_script(CLOCK); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: (errs.append(str(e)), print("PAGEERR", e)))
        pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        async def napi(route):
            r = route.request; body = json.loads(r.post_data) if r.post_data else None
            st, js = fk.handle(r.method, r.url.split("/api", 1)[1], body)
            await route.fulfill(status=st, content_type="application/json", body=json.dumps(js))
        async def gapi(route):
            r = route.request; u = r.url
            if "/api/data" in u:
                st, js = fc.handle(r.method, u, json.loads(r.post_data) if r.post_data else None, r.headers.get("authorization"))
                if st != 200: print("CLOUD", st, r.method, u, js)
                return await route.fulfill(status=st, json=js)
            if "/api/google/config" in u: return await route.fulfill(json={"clientId": "cid", "ready": True})
            if "/api/google/token" in u: return await route.fulfill(json={"access_token": "at", "expires_in": 3600, "refresh_token": "rt", "email": "me@gmail.com", "name": "冠佑", "session": "S1", "session_exp": 9e15, "uid": "u1"})
            if "/api/google/refresh" in u: return await route.fulfill(json={"access_token": "at", "expires_in": 3600, "session": "S1", "session_exp": 9e15, "uid": "u1"})
            if "accounts.google.com" in u:
                st = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)["state"][0]
                return await route.fulfill(status=302, headers={"Location": U + "?code=abc&state=" + st})
            st, js = fg.handle(r.method, u, json.loads(r.post_data) if r.post_data else None)
            await route.fulfill(status=st, json=js)
        await pg.route("**/api/v1/**", napi)
        for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**"]: await pg.route(pat, gapi)
        async def shot(n): await pg.wait_for_timeout(400); await pg.screenshot(path=str(OUT / f"{n}.png"))
        # 舊版 Notion 使用者的設定
        await pg.goto(U); await pg.wait_for_timeout(600)
        await pg.evaluate("window.__tdh.findDatabases('ntn_x').then(db=>window.__tdh.setCfg({mode:'notion',token:'ntn_x',db,tdName:'冠佑',role:'TD',team:'舞台組',named:true}))")
        await pg.reload(); await pg.wait_for_timeout(1200); await shot("m1_move")
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3000); await shot("m2_choose")
        await pg.click('[data-src="notion"]'); await pg.wait_for_timeout(9000); await shot("m3_after")
        R = fc.recs.get("u1", {})
        print("KINDS", {k: sum(1 for v in R.values() if v["kind"] == k) for k in ["cases", "crew", "venue", "troupe"]})
        live = [v["v"] for v in R.values() if v["kind"] == "cases" and v["v"].get("案名") == "午後的信"][0]
        ct = json.loads(live["內容"]); print("NOTES", ct["notes"]); print("TABLE", len(ct["table"]), ct["table"][:2])
        print("REL", live["摳的人"], live["劇團"], live["進場日期"], live["TD時段費" if "TD時段費" in live else "負責人時段費"], "打卡" , live["打卡"][:40].replace("\n", "|"))
        crew_ids = {k for k, v in R.items() if v["kind"] == "crew"}
        print("REL OK", all(x in crew_ids for x in live["摳的人"].split(",")))
        print("PREFS", fc.prefs, "MODE", await pg.evaluate("window.__tdh.cfg.mode"))
        await pg.wait_for_timeout(1500); await shot("m4_app")
        print("FIND", (await pg.inner_text("body"))[:200].replace("\n", " / "))
        await pg.click('.card:has-text("夏夜的排練場") .tblBtn'); await pg.wait_for_timeout(2500); await shot("m5_table")
        print("TBL", (await pg.inner_text("body"))[:300].replace("\n", " / "))
        # 已經切到 Google、沒有 Notion 設定的人：設定裡貼權杖，單次搬家
        await pg.evaluate("window.__tdh.setCfg({token:'',db:null})"); fc.recs["u1"] = {}
        await pg.evaluate("window.__tdh.snap.clear()"); await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.evaluate("window.__tdh.gstore.addBuiltinVenues(true)"); await pg.wait_for_timeout(800)
        print("BEFORE", {k: sum(1 for v in fc.recs["u1"].values() if v["kind"] == k) for k in ["cases", "crew", "venue", "troupe"]})
        await pg.evaluate("window.__tdh.openSettings()"); await pg.wait_for_timeout(800)
        await pg.click('[data-imp="notion"]'); await pg.wait_for_timeout(300); await shot("m6_token")
        await pg.fill("#tdhTok", "ntn_x"); await pg.click("#tdhTokGo"); await pg.wait_for_timeout(8000); await shot("m7_done")
        print("IMPMSG", await pg.inner_text("#tdhImpMsg"), "TOKEN LEFT", await pg.evaluate("window.__tdh.cfg.token"))
        print("AFTER", {k: sum(1 for v in fc.recs["u1"].values() if v["kind"] == k) for k in ["cases", "crew", "venue", "troupe"]})
        vn = [v["v"]["場館名稱"] for v in fc.recs["u1"].values() if v["kind"] == "venue"]; print("DUP VENUES", [x for x in set(vn) if vn.count(x) > 1])
        print("errors:", errs[:10])
        await b.close()
try: asyncio.run(main())
except Exception as e: print("FAIL", str(e)[:300])
srv.shutdown()
