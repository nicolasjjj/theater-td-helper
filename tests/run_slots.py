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
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(3000)
        await pg.locator("#mgList .mg-it:has-text('這週')").first.click(); await pg.wait_for_timeout(3000)
        await pg.locator(".mg-ct.ro [data-who*='王小明']").nth(1).click(); await pg.wait_for_timeout(800)
        await shot("sl_pick0")
        print("slots shown before tap:", await pg.locator(".cf-slot").count())
        for k, vs in [(0, ["晚"]), (1, ["午", "晚"]), (2, ["早", "早", "早"])]:
            await pg.locator(".cf-tg").nth(k).click(); await pg.wait_for_timeout(200)
            for v in vs: await pg.locator(".cf-slot").first.locator(f'[data-s="{v}"]').click(); await pg.wait_for_timeout(200)
            if k == 1: await shot("sl_multi")
            await pg.locator(".cf-tg").nth(k).click(); await pg.wait_for_timeout(200)
        await pg.locator(".cf-tg").nth(3).click(); await pg.wait_for_timeout(200)
        await shot("sl_pick1")
        await pg.click("#pkGo"); await pg.wait_for_timeout(3500)
        await pg.evaluate("document.getElementById('ctSec').scrollIntoView()"); await shot("sl_grid")
        print("badges:", await pg.locator(".mg-sl").all_inner_texts())
        await pg.click("#bdEdTbl"); await pg.wait_for_timeout(700)
        print("rows before:", [await x.input_value() for x in await pg.locator(".et-row input").all()])
        bb = await pg.locator(".et-row").nth(2).locator(".et-h").bounding_box(); x, y = bb["x"] + bb["width"]/2, bb["y"] + bb["height"]/2
        await touch("touchStart", x, y)
        for k in range(1, 11): await touch("touchMove", x, y - 55 * k / 10); await pg.wait_for_timeout(30)
        await shot("et_drag"); await touch("touchEnd", 0, 0); await pg.wait_for_timeout(400)
        if await pg.locator("#etStrike").count(): await pg.click("#etStrike"); await pg.wait_for_timeout(200)
        await shot("et_edit")
        print("rows after:", [await x.input_value() for x in await pg.locator(".et-row input").all()])
        await pg.click("#etC"); await pg.wait_for_timeout(500)
        await pg.click('[data-shot="crew"]'); await pg.wait_for_timeout(3000); await pg.screenshot(path=str(OUT / "sl_shot.png"), full_page=False); print("dbg:", await pg.evaluate("(()=>{const c=window.__punch._test.getCase(); return JSON.stringify(c&&c.slots)})()")); print("shot text:", (await pg.locator(".shot-card").first.inner_text())[:400])
        await pg.mouse.click(200, 300); await pg.wait_for_timeout(600)
        await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(3500)
        print("chips:", (await pg.locator("#punchView .day .crew").first.inner_text())[:200])
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(3000)
        await pg.click('#punchView .ptabs button[data-t="give"]'); await pg.wait_for_timeout(2000); await shot("sl_give"); print("dbg2:", await pg.evaluate("(()=>{const c=window.__punch._test.getCase(); return c.title+' '+JSON.stringify(c.slots)})()"))
        print("errs", [e for e in errs if 'PAGEERR' in e][:3])
        await b.close(); return
        async def tour(prefix):
            for k in range(10):
                if not await pg.locator(".tdh-tour").count(): break
                await pg.wait_for_timeout(700); await shot(f"{prefix}{k}")
                await pg.click(".tt-next"); await pg.wait_for_timeout(400)
            return k
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(3500)
        print("cases tour steps:", await tour("tc_"))
        print("qh:", await pg.locator("#mgQh:visible").count())
        for v in ["need", "month", "crew", "done", "list"]:
            await pg.click(f'#mgSubTabs [data-v="{v}"]'); await pg.wait_for_timeout(500)
            print(v, await pg.locator("#mgList .mg-it, #mgList .mg-mc").count(), "past-section:", await pg.locator("#mgList .mg-yr").count())
        await pg.locator("#mgList .mg-it").first.click(); await pg.wait_for_timeout(3000)
        print("board tour steps:", await tour("tb_"))
        await pg.click("#mgHBack"); await pg.wait_for_timeout(800)
        await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(4000)
        print("live tour steps:", await tour("tl_"))
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(4000)
        print("close tour steps:", await tour("tx_"))
        for t in ["sheet", "give", "exp"]:
            await pg.click(f'#punchView .ptabs button[data-t="{t}"]'); await pg.wait_for_timeout(3000)
            print(t, "tour steps:", await tour(f"t{t}_"))
            await shot(f"tab_{t}")
            if t == "sheet": await pg.click("#punchView .tsx"); await pg.wait_for_timeout(1200); await shot("sheet_wide"); await pg.mouse.click(200, 400); await pg.wait_for_timeout(600)
        await pg.click('#punchView .ptabs button[data-t="sheet"]'); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.getElementById('pBackCase').scrollIntoView()"); await shot("back_btn")
        await pg.click("#pBackCase"); await pg.wait_for_timeout(2500); print("back to board:", await pg.locator(".mg.embed #ctSec").count())
        print("errs", [e for e in errs if 'PAGEERR' in e][:3])
        await b.close(); return
asyncio.run(main())
