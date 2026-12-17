"""Google 模式：登入 → 自動建立資料試算表 → 管理畫面新增場館、人員、案子 → 主畫面看得到"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie, new_case
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8811), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.tour','1');localStorage.setItem('tdh.tour.off','1');['find'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://127.0.0.1:8811/"

async def main():
    fg = FakeGoogle(); fc = FakeCloud()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True)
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
            if "/api/data" in u:
                st, js = fc.handle(r.method, u, json.loads(r.post_data) if r.post_data else None, r.headers.get("authorization"))
                if st != 200: print("CLOUD", st, r.method, u, js)
                return await route.fulfill(status=st, json=js)
            assert r.headers.get("authorization") == "Bearer at"
            body = json.loads(r.post_data) if r.post_data else None
            st, js = fg.handle(r.method, u, body)
            if st != 200: print("FAKE", st, r.method, u, js)
            await route.fulfill(status=st, json=js)
        async def chk(route): await route.fulfill(json={"ok": True, "ai": True})
        await pg.route("**/api/receipt/check", chk)
        for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**", "https://sheets.googleapis.com/**"]: await pg.route(pat, gapi)
        async def shot(n): await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / f"{n}.png"))
        cdp = await ctx.new_cdp_session(pg)
        async def touch(t, x, y): await cdp.send("Input.dispatchTouchEvent", {"type": t, "touchPoints": [] if t == "touchEnd" else [{"x": x, "y": y}]})
        async def drag(x1, stop, y=420, release=True, steps=12):
            await touch("touchStart", 6, y)
            for k in range(1, steps + 1): await touch("touchMove", 6 + (x1 - 6) * k / steps, y); await pg.wait_for_timeout(25)
            await pg.wait_for_timeout(120)
            if stop: await shot(stop)
            if release: await touch("touchEnd", 0, 0)
        await pg.goto(U + "?ui=D1"); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]'); await pg.evaluate("document.querySelector('#tdhRole').value='SM'")
        await pg.click("#tdhSave"); await pg.wait_for_timeout(7000)
        for n in range(3):
            await shot(f"w_news{n}")
            if await pg.locator(".tt-next").count(): await pg.click(".tt-next"); await pg.wait_for_timeout(700)
        print("tour gone", await pg.locator(".tdh-tour").count())
        await pg.evaluate("window.__tdh.expenseAllowed = async () => ({ok:false}); window.__tdh.expOn = false")
        await pg.evaluate("window.__cp=[]; navigator.clipboard.writeText = async (t) => { window.__cp.push(t) }")
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(4000)
        print("row:", (await pg.locator("#list .ak-row").first.inner_text()).replace("\n"," "))
        print("expOn now:", await pg.evaluate("window.__tdh.expOn"), "ak rows:", await pg.locator("#list .ak-row").count())
        await pg.locator("#list .card").first.click(); await pg.click("#copy"); await pg.wait_for_timeout(700); await pg.click("#mpCopy"); await pg.click(".mp-ask"); await pg.wait_for_timeout(1500); await pg.locator(".ak-c").nth(1).click(); await shot("nt_skip"); await pg.click(".ak-skip"); await pg.wait_for_timeout(1500); print("after skip:", (await pg.locator("#list .ak-row").first.inner_text()).replace("\n"," "))
        await pg.click("#copy"); await pg.wait_for_timeout(700); await pg.click("#mpCopy"); await pg.click(".mp-ask"); await pg.wait_for_timeout(1500); await pg.locator(".ak-c").nth(0).click(); await pg.click(".ak-done"); await pg.wait_for_timeout(1500)
        await pg.locator("#list .ak-row").first.click(); await pg.wait_for_timeout(800); print("track sheet:", await pg.locator(".ak-ov").count()); await pg.locator("[data-note]").first.click(); await pg.wait_for_timeout(400); await shot("nt_ak"); print("chips:", await pg.locator(".ak-qk").count()); await pg.fill(".ak-ned input", "只有 3/5 可以"); await pg.click(".ak-ok"); await pg.wait_for_timeout(500); print("note:", await pg.locator(".ak-nt").first.inner_text()); await pg.click(".ak-done"); await pg.wait_for_timeout(800)
        print("btn:", await pg.locator("#list .bookBar").first.inner_text())
        await pg.locator("#list .bookBar").first.click(); await pg.wait_for_timeout(600); await shot("nt0")
        await pg.locator("#pSheet .tdh-q").click(); await pg.wait_for_timeout(500); await shot("nt_help")
        await pg.mouse.click(5, 5); await pg.wait_for_timeout(400)
        if not await pg.locator("#pSheet.show").count(): await pg.locator("#list .bookBar").first.click(); await pg.wait_for_timeout(500)
        await pg.fill("#ntIn", "這檔有提供便當，請自備工具"); await pg.click("#ntOk"); await pg.wait_for_timeout(600); await shot("nt1")
        print("pre:", repr((await pg.locator("#list .card pre").first.inner_text())[-60:]), "| btn:", await pg.locator("#list .bookBar").first.inner_text())
        if not await pg.locator("#list .card.sel").count(): await pg.locator("#list .card").first.click()
        await pg.wait_for_timeout(300); await pg.click("#copy"); await pg.wait_for_timeout(700); await pg.click("#mpCopy"); await pg.click(".mp-ask"); await pg.wait_for_timeout(1200)
        print("copied:", repr((await pg.evaluate("window.__cp.join('|')"))[-60:]))
        await pg.reload(); await pg.wait_for_timeout(6000); await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(4000)
        print("after reload:", repr((await pg.locator("#list .card pre").first.inner_text())[-30:]))
        print("errs", [e for e in errs if 'PAGEERR' in e][:3])
        await b.close()
asyncio.run(main())
