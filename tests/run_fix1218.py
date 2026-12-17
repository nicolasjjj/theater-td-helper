"""2026-12-18：三日報告（12-16）建議 2、3
A. 問卷「問過了」存在帳號裡：換裝置不再問、舊設定不會把紀錄洗掉、舊裝置會補上、讀不到雲端時不問
B. close_tab_opened：進結案停在哪個分頁（enter）、自己點了哪個分頁（tap）、戲演完了沒、時段費填了沒"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8824), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8824/"

async def main():
    fg = FakeGoogle(); fc = FakeCloud(); CAL = {}; DOWN = {"on": False}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await ctx.add_init_script(CLOCK); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: (errs.append(str(e)), print("PAGEERR", e)))
        pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
        pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        async def gapi(route):
            r = route.request; u = r.url
            if "/api/google/config" in u: return await route.fulfill(json={"clientId": "cid", "ready": True})
            if "/api/google/token" in u: return await route.fulfill(json={"access_token": "at", "expires_in": 3600, "refresh_token": "rt", "email": "friend@gmail.com", "session": "S1", "session_exp": 9e15, "uid": "u1"})
            if "/api/google/refresh" in u: return await route.fulfill(json={"access_token": "at", "expires_in": 3600, "session": "S1", "session_exp": 9e15, "uid": "u1"})
            if "accounts.google.com" in u:
                st = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)["state"][0]
                return await route.fulfill(status=302, headers={"Location": U + "?code=abc&state=" + st})
            if "/calendar/v3/" in u:
                path = urllib.parse.urlparse(u).path.split("/calendar/v3")[1]; body = json.loads(r.post_data) if r.post_data else None
                if path == "/calendars" and r.method == "POST": CAL["cal"] = {}; return await route.fulfill(json={"id": "cal1", "summary": body["summary"]})
                if path.startswith("/calendars/cal1/events"):
                    evs = CAL.setdefault("cal", {}); rest = path[len("/calendars/cal1/events"):].strip("/")
                    if not rest and r.method == "GET":
                        qs = urllib.parse.parse_qs(urllib.parse.urlparse(u).query); pe = (qs.get("privateExtendedProperty") or ["tdh=1"])[0]; kk, vv = pe.split("=", 1)
                        return await route.fulfill(json={"items": [e for e in evs.values() if e["extendedProperties"]["private"].get(kk) == vv]})
                    if rest and r.method == "GET": return await route.fulfill(json=evs[rest]) if rest in evs else await route.fulfill(status=404, json={"error": {"message": "Not Found"}})
                    if not rest and r.method == "POST": evs[body["id"]] = body; return await route.fulfill(json=body)
                    if r.method == "PUT":
                        if rest not in evs: return await route.fulfill(status=404, json={"error": {"message": "Not Found"}})
                        evs[rest] = body; return await route.fulfill(json=body)
                    if r.method == "DELETE": evs.pop(rest, None); return await route.fulfill(status=204, body="")
                if path == "/calendars/cal1": return await route.fulfill(json={"id": "cal1"}) if "cal" in CAL else await route.fulfill(status=404, json={})
                return await route.fulfill(status=404, json={})
            if "/api/data" in u and DOWN["on"]: return await route.fulfill(status=503, json={"error": "down"})
            if "/api/data" in u:
                st, js = fc.handle(r.method, u, json.loads(r.post_data) if r.post_data else None, r.headers.get("authorization"))
                if st != 200: print("CLOUD", st, r.method, u, js)
                return await route.fulfill(status=st, json=js)
            assert r.headers.get("authorization") == "Bearer at"
            body = json.loads(r.post_data) if r.post_data else None
            st, js = fg.handle(r.method, u, body)
            if st != 200: print("FAKE", st, r.method, u, js)
            await route.fulfill(status=st, json=js)
        async def wire(pg):
            for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**", "https://sheets.googleapis.com/**"]: await pg.route(pat, gapi)
            FAKE_PH = "(()=>{const q=window.posthog||[];let log=[];try{log=JSON.parse(sessionStorage.getItem('phlog')||'[]')}catch(e){};window.__phlog=log;const sv=()=>{try{sessionStorage.setItem('phlog',JSON.stringify(log))}catch(e){}};const api={__loaded:true,capture:(e,p)=>{log.push([e,p||{}]);sv()},identify:(i)=>{log.push(['$identify',{id:i}]);sv()},register(){},setPersonProperties(){},init(){}};q.forEach(c=>{if(Array.isArray(c)&&api[c[0]])api[c[0]](...c.slice(1))});window.posthog=api;})();"
            async def fph(route): await route.fulfill(status=200, content_type="text/javascript", body=FAKE_PH)
            await pg.route("**/*posthog.com/**", fph)
        await wire(pg)
        async def shot(n, q=pg): await q.wait_for_timeout(400); await q.screenshot(path=str(OUT / f"f18_{n}.png"))
        ev = lambda q=pg: q.evaluate("window.__phlog.map(x=>[x[0],x[1]])")
        cur = lambda q=pg: q.evaluate("(document.querySelector('.tdh-tabbar button.on')||{dataset:{}}).dataset.t||''")


        async def login(q, first):
            await q.goto(U); await q.wait_for_timeout(800)
            await q.click("#tdhPickG"); await q.wait_for_timeout(3500)
            if first:
                await q.fill("#tdhTd", "李小華"); await q.click('[data-who="lead"]'); await q.click("#tdhSave")
                await q.wait_for_selector(".tdh-tour .tt-skip", timeout=10000); await q.click(".tdh-tour .tt-skip"); await q.wait_for_timeout(1500)
        async def clear(q):
            for s in [".tdh-tour .tt-next"]:
                while await q.locator(s).count(): await q.click(s); await q.wait_for_timeout(400)
        PUNCH = "window.__tdh.track('punch_recorded',{is_sample:false})"
        prefs = lambda: list(fc.prefs.values())[0]
        svy = lambda q: q.locator(".svy-ov").count()

        # ---------- A1：第一台回答 → 帳號裡有紀錄，其他設定還在 ----------
        await login(pg, True); await clear(pg); await pg.wait_for_timeout(1500)
        prefs()["theme"] = "dark"; await pg.evaluate("window.__tdh.gstore.load(true)")   # 別台改過的設定
        await pg.evaluate(PUNCH); await pg.wait_for_timeout(3000)
        assert await svy(pg) == 1, "沒問過的人要問"
        await pg.locator(".svy-ch .ak-c").first.click(); await pg.click(".svy-go"); await pg.wait_for_timeout(1200)
        print("PREFS:", prefs()); assert prefs()["svy"] == "done" and prefs()["tdName"] == "李小華" and prefs()["theme"] == "dark"
        assert await pg.evaluate("window.__tdh.cfg.svy") == "done"
        # ---------- A2：第二台登入同一個帳號 → 不再問 ----------
        ctx2 = await b.new_context(viewport={"width": 390, "height": 844}); await ctx2.add_init_script(CLOCK); p2 = await ctx2.new_page()
        p2.on("pageerror", lambda e: errs.append("p2:" + str(e))); await wire(p2)
        await login(p2, False); await p2.wait_for_timeout(2500)
        assert await p2.evaluate("window.__tdh.cfg.named") and await p2.evaluate("localStorage.getItem('tdh.svy.punch')") is None
        await p2.evaluate(PUNCH); await p2.wait_for_timeout(3000)
        assert await svy(p2) == 0, "換裝置不該再問"; assert await p2.evaluate("localStorage.getItem('tdh.svy.punch')") == "done"
        # ---------- A3：已經登入、但還不知道問過了的裝置：會去查帳號；存設定也不會洗掉紀錄 ----------
        await p2.evaluate("localStorage.removeItem('tdh.svy.punch'); window.__tdh.setCfg({svy:''})")
        await p2.evaluate("window.__tdh.gstore.prefsSet(window.__tdh.cfg)"); assert prefs()["svy"] == "done", "舊設定不能洗掉紀錄"
        await p2.evaluate(PUNCH); await p2.wait_for_timeout(3000); assert await svy(p2) == 0
        # ---------- A4：以前只記在裝置上的人 → 打開 App 後補進帳號 ----------
        prefs()["svy"] = ""; await p2.evaluate("localStorage.setItem('tdh.svy.punch','dismissed'); window.__tdh.setCfg({svy:''})")
        await p2.reload(); await p2.wait_for_timeout(6500); print("BACKFILL:", prefs()["svy"]); assert prefs()["svy"] == "dismissed" and prefs()["theme"] == "dark"
        # ---------- A5：讀不到雲端 → 先不問，也不記成問過 ----------
        prefs()["svy"] = ""; await p2.evaluate("localStorage.removeItem('tdh.svy.punch'); window.__tdh.setCfg({svy:''})")
        DOWN["on"] = True; await p2.reload(); await p2.wait_for_timeout(2500); await p2.evaluate(PUNCH); await p2.wait_for_timeout(3000)
        assert await svy(p2) == 0 and await p2.evaluate("localStorage.getItem('tdh.svy.punch')") is None
        DOWN["on"] = False; await ctx2.close()

        # ---------- B：結案分頁 ----------
        tabs = lambda: pg.evaluate("window.__phlog.filter(x=>x[0]==='close_tab_opened').map(x=>x[1])")
        await pg.wait_for_timeout(3500); await clear(pg)
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(3000); await clear(pg)
        t = await tabs(); print("ENTER:", t); assert len(t) == 1 and t[0]["how"] == "enter" and t[0]["tab"] == "crew"
        opts = await pg.locator("#caseSel option").all_inner_texts()
        await pg.select_option("#caseSel", label=[o for o in opts if "國姓藝術節" in o][0]); await pg.wait_for_timeout(1500)
        await pg.click('#punchView .ptabs button[data-t="sheet"]'); await pg.wait_for_timeout(1500); await clear(pg)
        t = await tabs(); print("TAP:", t[1:]); assert len(t) == 2 and t[1]["how"] == "tap" and t[1]["tab"] == "sheet"
        assert t[1]["case_stage"] == "ended" and t[1]["is_sample"] is True and isinstance(t[1]["has_rate"], bool)
        assert set(t[1]) == {"tab", "how", "case_stage", "has_rate", "is_sample"}, "不能帶案名、金額"
        await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(2500)
        assert len(await tabs()) == 2, "打卡頁不算"
        bad = [x for x in errs if "404" not in x and "TUNNEL" not in x and "ERR_FAILED" not in x and "503" not in x]; print("errors:", bad); assert not bad
        print("FIX1218 PASS")
        await b.close()

asyncio.run(main())
