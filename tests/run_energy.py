"""2026-12-15：打開打卡頁滑到今天、打卡能量粒子"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8817), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8817/"

async def main():
    fg = FakeGoogle(); fc = FakeCloud(); CAL = {}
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
            if "/api/data" in u:
                st, js = fc.handle(r.method, u, json.loads(r.post_data) if r.post_data else None, r.headers.get("authorization"))
                if st != 200: print("CLOUD", st, r.method, u, js)
                return await route.fulfill(status=st, json=js)
            assert r.headers.get("authorization") == "Bearer at"
            body = json.loads(r.post_data) if r.post_data else None
            st, js = fg.handle(r.method, u, body)
            if st != 200: print("FAKE", st, r.method, u, js)
            await route.fulfill(status=st, json=js)
        for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**", "https://sheets.googleapis.com/**"]: await pg.route(pat, gapi)
        FAKE_PH = "(()=>{const q=window.posthog||[];let log=[];try{log=JSON.parse(sessionStorage.getItem('phlog')||'[]')}catch(e){};window.__phlog=log;const sv=()=>{try{sessionStorage.setItem('phlog',JSON.stringify(log))}catch(e){}};const api={__loaded:true,capture:(e,p)=>{log.push([e,p||{}]);sv()},identify:(i)=>{log.push(['$identify',{id:i}]);sv()},register(){},setPersonProperties(){},init(){}};q.forEach(c=>{if(Array.isArray(c)&&api[c[0]])api[c[0]](...c.slice(1))});window.posthog=api;})();"
        async def fph(route): await route.fulfill(status=200, content_type="text/javascript", body=FAKE_PH)
        await pg.route("**/*posthog.com/**", fph)
        async def shot(n, q=pg): await q.wait_for_timeout(400); await q.screenshot(path=str(OUT / f"pt_{n}.png"))
        ev = lambda q=pg: q.evaluate("window.__phlog.map(x=>[x[0],x[1]])")
        cur = lambda q=pg: q.evaluate("(document.querySelector('.tdh-tabbar button.on')||{dataset:{}}).dataset.t||''")

        # ---------- A：設定選「試試打卡功能」 ----------
        await pg.goto(U); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        await pg.fill("#tdhTd", "李小華")
        assert await pg.locator('[data-who="punch"]').count() == 1
        await pg.click('[data-who="punch"]'); await shot("1_who")
        await pg.click("#tdhSave"); await pg.wait_for_timeout(2500)
        await pg.wait_for_selector(".tdh-tour .tt-next", timeout=10000)
        total = [x[1] for x in await ev() if x[0] == "tour_started"][0]["total"]
        for k in range(total - 1): await pg.click(".tt-next"); await pg.wait_for_timeout(450)
        assert "接下來試試看" in await pg.inner_text(".tdh-tour h2")
        btns = await pg.locator(".tt-todo [data-go]").all_inner_texts(); print("TODO:", btns)
        assert "試試打卡功能" in btns[0] and await pg.locator('.tt-todo [data-go="live"].main').count() == 1
        await shot("2_todo")
        await pg.click(".tt-next"); await pg.wait_for_timeout(1500)   # 「晚點再建」→ who=punch 也會帶到打卡頁
        assert await cur() == "live", await cur()
        await pg.wait_for_selector(".tdh-tour .tt-next", timeout=12000); await shot("3_live_tour")
        assert [x[1] for x in await ev() if x[0] == "tour_started"][-1]["tour"] == "qhint"   # 2026-12-08：各頁教學不自動跳，只指一次「?」
        await pg.wait_for_timeout(900); await shot("3b_qhint")
        while await pg.locator(".tdh-tour .tt-next").count():
            await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(600)
        sc = [x[1] for x in await ev() if x[0] == "setup_completed"]; print("SETUP:", sc); assert sc and sc[0]["who"] == "punch"
        await pg.wait_for_timeout(800)
        if await pg.locator(".svy-ov .svy-x").count(): await pg.click(".svy-ov .svy-x")
        async def pos(): return await pg.evaluate("(()=>{const e=document.querySelector('#punchView .day.today');const r=e.getBoundingClientRect();return [Math.round(scrollY),Math.round(r.top),Math.round(r.bottom),innerHeight]})()")
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(2500)
        await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(2000); print("SCROLL tab switch", await pos()); await shot("s1_enter")
        await pg.reload(); await pg.wait_for_timeout(6000); print("SCROLL reload", await pos()); await shot("s2_reload")
        today = pg.locator("#punchView .day.today")
        cvs = "[...document.querySelectorAll('body>canvas')].filter(c=>c.style.zIndex=='9400').length"
        await today.locator(".qin").first.click(); await pg.wait_for_timeout(500)
        await today.locator(".qout").first.click(); await pg.wait_for_timeout(600); print("non-owner canvas", await pg.evaluate(cvs))
        await today.locator(".clearDay").click(); await pg.wait_for_timeout(300); await today.locator(".clearDay").click(); await pg.wait_for_timeout(800)
        if await pg.locator(".svy-ov .svy-x").count(): await pg.click(".svy-ov .svy-x")
        await pg.evaluate("localStorage.setItem('tdh.ph.me','1')")
        await today.locator(".qin").first.click(); await pg.wait_for_timeout(500)
        await today.locator(".qout").first.click()
        for n, ms in enumerate([350, 850, 150, 150]):
            await pg.wait_for_timeout(ms); await pg.screenshot(path=str(OUT / f"en_{n}.png"))
            print("owner canvas", await pg.evaluate(cvs), await pg.evaluate("[document.querySelector('#pSum .prog-b i').style.width, document.querySelector('#pSum .sum-n').textContent, document.querySelector('#pSum .sum').style.transform, document.querySelector('#pSum .sum-n').style.transform]"))
        await pg.wait_for_timeout(2500); print("after", await pg.evaluate(cvs), await pg.evaluate("[document.querySelector('#pSum .prog-b i').style.width, document.querySelector('#pSum .sum-n').textContent, document.querySelector('#pSum .sum').style.transform, document.querySelector('#pSum .sum-n').style.transform]"))
        print("errors:", [x for x in errs if "404" not in x and "TUNNEL" not in x])
        await b.close()

asyncio.run(main())
