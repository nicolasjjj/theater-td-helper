"""第一次上手：設定不問組別、預設看教學、「跳過全部教學」後各頁不再自動跳＋重看提醒、教學中切走送 tour_abandoned、設定裡的組別。
原本：使用分析：用 theater-helper.localhost 打開（才會啟動追蹤），PostHog 換成假的記錄器，跑完 Google 模式流程後列出送出的事件。
原本：Google 模式：登入 → 自動建立資料試算表 → 管理畫面新增場館、人員、案子 → 主畫面看得到"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8803), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.seeded','1')}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8803/"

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
        async def shot(n): await pg.wait_for_timeout(400); await pg.screenshot(path=str(OUT / f"ob_{n}.png"))
        ev = lambda: pg.evaluate("window.__phlog.map(x=>[x[0],x[1]])")
        await pg.goto(U + "?ui=C"); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        assert await pg.locator("#tdhTeam").count() == 0, "第一次設定不該問組別"
        await shot("1_setup")
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]')
        await pg.click("#tdhSave"); await pg.wait_for_timeout(2500)
        # 預設直接看教學
        await pg.wait_for_selector(".tdh-tour .tt-next", timeout=8000); await shot("2_tour")
        total = [x[1] for x in await ev() if x[0] == "tour_started"][0]["total"]; heads = []
        for k in range(total):
            heads.append(await pg.inner_text(".tdh-tour h2"))
            if k < total - 1: await pg.click(".tt-next"); await pg.wait_for_timeout(450)
        print("STEPS:", heads); assert not any("滑" in h for h in heads), "不該再教往右滑"
        await pg.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'))")
        await pg.evaluate("delete document.visibilityState")
        e = await ev(); print([x for x in e if x[0].startswith("tour")])
        assert len([b for a, b in e if a == "tour_abandoned"]) == 1
        await pg.click(".tt-skip"); await pg.wait_for_timeout(500)
        # 標題：沒有組別 → 「人員 Call Time」，不是「舞台組」
        assert await pg.evaluate("window.TEAM()") == "", "預設應該沒有組別"
        # 設定：組別在這裡、選填、有說明
        await pg.evaluate("window.__tdh.openSettings()"); await pg.wait_for_timeout(600)
        assert await pg.locator("#tdhTeam").count() == 1
        await pg.click('.st-row:has(#tdhTeam) > summary'); await pg.wait_for_timeout(300)   # 個人資料收在裡面
        await pg.locator("#tdhTeam").scroll_into_view_if_needed(); await shot("4_settings")
        lab = await pg.inner_text("label:has(+ .tdh-chips[data-for=tdhTeam])"); print("LABEL:", lab); assert "選填" in lab
        await pg.click('.tdh-chips[data-for="tdhTeam"] button:has-text("燈光組")'); await pg.click("#tdhSave"); await pg.wait_for_timeout(300)
        assert await pg.evaluate("window.TEAM()") == "燈光組"
        await pg.click("#tdhDone"); await pg.wait_for_timeout(1500)

        # 第二個人：選「先自己逛逛」→ 不跳教學、各頁也不自動跳
        ctx2 = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await ctx2.add_init_script(CLOCK); pg2 = await ctx2.new_page()
        pg2.on("pageerror", lambda e: (errs.append(str(e)), print("PAGEERR2", e)))
        pg2.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**", "https://sheets.googleapis.com/**"]: await pg2.route(pat, gapi)
        await pg2.route("**/*posthog.com/**", fph)
        fc.__init__() if hasattr(fc, "__init__") else None
        await pg2.goto(U + "?ui=C"); await pg2.wait_for_timeout(800)
        await pg2.click("#tdhPickG"); await pg2.wait_for_timeout(3500)
        if await pg2.locator("#tdhTd").count():
            await pg2.fill("#tdhTd", "陳小米"); await pg2.click('[data-who="crew"]'); await pg2.click("#tdhSave"); await pg2.wait_for_timeout(2500)
        # 第二個人：第一步就按「跳過全部教學」→ 出現重看提醒 → 各頁不再自動跳
        await pg2.wait_for_selector(".tdh-tour .tt-skip", timeout=8000)
        assert "跳過全部教學" in await pg2.inner_text(".tt-skip")
        await pg2.click(".tt-skip"); await pg2.wait_for_timeout(900)
        await pg2.wait_for_selector(".tdh-rewatch", timeout=3000); await pg2.screenshot(path=str(OUT / "ob_5_rewatch.png"))
        print("TIP:", (await pg2.inner_text(".tdh-rewatch")).replace("\n", " / "))
        await pg2.click(".tdh-rewatch .tt-next"); await pg2.wait_for_timeout(500)
        for v in ["live", "find", "close", "cases"]:
            if await pg2.locator(f'.tdh-tabbar [data-t="{v}"]').count():
                await pg2.click(f'.tdh-tabbar [data-t="{v}"]'); await pg2.wait_for_timeout(3500)
                assert await pg2.locator(".tdh-tour").count() == 0, f"跳過全部後，{v} 不該自動跳教學"
        e2 = await pg2.evaluate("window.__phlog.map(x=>[x[0],x[1]])")
        assert any(a == "tour_finished" and b.get("how") == "skip" for a, b in e2) and any(a == "tour_rewatch_tip_shown" for a, b in e2), e2
        print("errors:", [x for x in errs if "404" not in x])
        print("PASS")
        await b.close()

asyncio.run(main())
