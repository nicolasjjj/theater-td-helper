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
CLOCK = "try{localStorage.setItem('tdh.tour','1');['find','live','close','cases','board','close_sheet','close_give','close_exp'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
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
        async def pull(dy, name, steps=14):
            await touch("touchStart", 195, 200)
            for k in range(1, steps + 1): await touch("touchMove", 195, 200 + dy * k / steps); await pg.wait_for_timeout(25)
            await pg.wait_for_timeout(80); await pg.screenshot(path=str(OUT / f"{name}.png"), clip={"x":0,"y":0,"width":390,"height":200})
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(2500)
        await pull(40, "ptr1"); await touch("touchEnd", 0, 0); await pg.wait_for_timeout(600)
        await pull(140, "ptr2"); await touch("touchEnd", 0, 0); await pg.wait_for_timeout(500)
        await pg.screenshot(path=str(OUT / "ptr3.png"), clip={"x":0,"y":0,"width":390,"height":200})
        for k in range(20):
            await pg.wait_for_timeout(100)
            if await pg.locator(".tdh-ptr.done").count(): break
        await pg.wait_for_timeout(450); await pg.screenshot(path=str(OUT / "ptr4.png"), clip={"x":0,"y":0,"width":390,"height":200})
        await pg.wait_for_timeout(1500); print("ptr end state:", await pg.evaluate("document.querySelector('.tdh-ptr').className"), "errs", [e for e in errs if 'PAGEERR' in e or 'Error' in e][:3])
        await b.close(); return
asyncio.run(main())
