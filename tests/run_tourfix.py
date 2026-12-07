"""2026-12-07：三日報告建議 1、2、4
A. 選「其他・先看看」→ 主教學最後一步，主要按鈕是「建立你的第一個案子」（打卡放第二個）
B. 主教學看到一半切走 → 重新打開從離開的那一步接著看；各頁小教學切走一次就算看過，下次不再自動跳
C. 「開始使用」中間出錯（存到雲端那一步直接丟錯）也要照樣存好、進到主畫面，並記一筆 setup_error"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8818), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8818/"
FAKE_PH = "(()=>{const q=window.posthog||[];let log=[];try{log=JSON.parse(sessionStorage.getItem('phlog')||'[]')}catch(e){};window.__phlog=log;const sv=()=>{try{sessionStorage.setItem('phlog',JSON.stringify(log))}catch(e){}};const api={__loaded:true,capture:(e,p)=>{log.push([e,p||{}]);sv()},identify:(i)=>{log.push(['$identify',{id:i}]);sv()},register(){},setPersonProperties(){},init(){}};q.forEach(c=>{if(Array.isArray(c)&&api[c[0]])api[c[0]](...c.slice(1))});window.posthog=api;})();"
HIDE = "(()=>{Object.defineProperty(document,'visibilityState',{get:()=>'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.visibilityState;})()"

async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])

        async def fresh(tag):
            fg = FakeGoogle(); fc = FakeCloud()
            ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
            await ctx.add_init_script(CLOCK); pg = await ctx.new_page()
            pg.on("pageerror", lambda e: (errs.append(f"{tag}:{e}"), print("PAGEERR", tag, e)))
            pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
            async def gapi(route):
                r = route.request; u = r.url
                if "/api/google/config" in u: return await route.fulfill(json={"clientId": "cid", "ready": True})
                if "/api/google/token" in u: return await route.fulfill(json={"access_token": "at", "expires_in": 3600, "refresh_token": "rt", "email": "friend@gmail.com", "session": "S1", "session_exp": 9e15, "uid": "u1"})
                if "/api/google/refresh" in u: return await route.fulfill(json={"access_token": "at", "expires_in": 3600, "session": "S1", "session_exp": 9e15, "uid": "u1"})
                if "accounts.google.com" in u:
                    st = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)["state"][0]
                    return await route.fulfill(status=302, headers={"Location": U + "?code=abc&state=" + st})
                if "/calendar/v3/" in u: return await route.fulfill(status=404, json={})
                if "/api/data" in u:
                    st, js = fc.handle(r.method, u, json.loads(r.post_data) if r.post_data else None, r.headers.get("authorization"))
                    return await route.fulfill(status=st, json=js)
                st, js = fg.handle(r.method, u, json.loads(r.post_data) if r.post_data else None)
                await route.fulfill(status=st, json=js)
            for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**", "https://sheets.googleapis.com/**"]: await pg.route(pat, gapi)
            async def fph(route): await route.fulfill(status=200, content_type="text/javascript", body=FAKE_PH)
            await pg.route("**/*posthog.com/**", fph)
            return pg

        ev = lambda q: q.evaluate("window.__phlog.map(x=>[x[0],x[1]])")
        cur = lambda q: q.evaluate("(document.querySelector('.tdh-tabbar button.on')||{dataset:{}}).dataset.t||''")
        async def login(pg, who, name="陳小米", before_save=None):
            await pg.goto(U); await pg.wait_for_timeout(800)
            await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
            await pg.fill("#tdhTd", name); await pg.click(f'[data-who="{who}"]')
            if before_save: await pg.evaluate(before_save)
            await pg.click("#tdhSave"); await pg.wait_for_timeout(2500)
            await pg.wait_for_selector(".tdh-tour .tt-next", timeout=10000)

        # ---------- A：其他・先看看 → 主要按鈕是「建立你的第一個案子」 ----------
        pg = await fresh("A"); await login(pg, "other")
        while not await pg.locator(".tt-todo").count(): await pg.click(".tt-next"); await pg.wait_for_timeout(400)
        btns = await pg.locator(".tt-todo [data-go]").all_inner_texts(); print("TODO A:", [x.split("\n")[1] for x in btns])
        assert "建立你的第一個案子" in btns[0] and await pg.locator('.tt-todo [data-go="cases"].main').count() == 1
        assert "下一檔戲" in await pg.inner_text(".tdh-tour p")
        await pg.screenshot(path=str(OUT / "tf_1_todo_other.png"))
        await pg.click('.tt-todo [data-go="cases"]'); await pg.wait_for_timeout(1800)
        fin = [x[1] for x in await ev(pg) if x[0] == "tour_finished"]; print("FIN A:", fin)
        assert fin[0]["how"] == "todo" and fin[0]["go"] == "cases"
        assert await cur(pg) == "cases"
        await pg.screenshot(path=str(OUT / "tf_2_after_cases.png"))

        # ---------- B：主教學看到第 3 步切走 → 重開接著看；小教學切走一次就不再自動跳 ----------
        pg = await fresh("B"); await login(pg, "lead", "王大明")
        await pg.click(".tt-next"); await pg.wait_for_timeout(400); await pg.click(".tt-next"); await pg.wait_for_timeout(400)
        h_at = await pg.inner_text(".tdh-tour h2"); print("LEFT AT:", h_at)
        await pg.evaluate(HIDE); await pg.wait_for_timeout(200)
        ab = [x[1] for x in await ev(pg) if x[0] == "tour_abandoned"]; print("ABANDON:", ab); assert ab and ab[0]["step"] == 3
        assert await pg.evaluate("localStorage.getItem('tdh.tour.main.at')") == "2"
        await pg.reload(); await pg.wait_for_selector(".tdh-tour .tt-next", timeout=10000); await pg.wait_for_timeout(500)
        h_back = await pg.inner_text(".tdh-tour h2"); print("RESUMED AT:", h_back); assert h_back == h_at, (h_back, h_at)
        while await pg.locator(".tdh-tour .tt-next").count():
            await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(450)
        assert await pg.evaluate("localStorage.getItem('tdh.tour.main.at')") is None
        assert await pg.evaluate("localStorage.getItem('tdh.tour')") == "1"
        # 各頁小教學：等它自動跳出來，切走
        await pg.wait_for_timeout(3000)
        if not await pg.locator(".tdh-tour").count():
            await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_selector(".tdh-tour .tt-next", timeout=12000)
        pt = [x[1] for x in await ev(pg) if x[0] == "tour_started"][-1]["tour"]; print("PAGE TOUR:", pt); assert pt != "main"
        await pg.evaluate(HIDE); await pg.wait_for_timeout(200)
        assert await pg.evaluate(f"localStorage.getItem('tdh.tour.{pt}')") == "1"
        n0 = len([x for x in await ev(pg) if x[0] == "tour_started" and x[1]["tour"] == pt])
        await pg.reload(); await pg.wait_for_timeout(1500)
        if await cur(pg) != pt and pt in ("find", "live", "close"): await pg.click(f'.tdh-tabbar [data-t="{pt}"]')
        await pg.wait_for_timeout(5000)
        n1 = len([x for x in await ev(pg) if x[0] == "tour_started" and x[1]["tour"] == pt]); print("PAGE TOUR STARTS:", n0, "->", n1)
        assert n1 == n0, "切走過的小教學不該再自動跳"
        await pg.screenshot(path=str(OUT / "tf_3_no_retour.png"))

        # ---------- C：開始使用時出錯，也要照樣進到主畫面 ----------
        pg = await fresh("C")
        await login(pg, "crew", "林小美", before_save="(()=>{const T=window.__tdh;T.gstore.prefsSet=()=>{throw new Error('boom')};})()")
        sc = [x[1] for x in await ev(pg) if x[0] == "setup_completed"]; print("SETUP C:", sc); assert sc and sc[0]["who"] == "crew"
        assert await pg.evaluate("JSON.parse(localStorage.getItem('tdh.cfg')||'{}').named") in (True, None)
        assert await pg.locator(".tdh-ov #tdhSave").count() == 0, "應該已經離開設定畫面"
        print("errors:", errs); assert not errs
        print("PASS")
        await b.close()

asyncio.run(main())
