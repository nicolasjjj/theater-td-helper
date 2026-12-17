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
        await pg.evaluate("navigator.clipboard && (navigator.clipboard.writeText = async () => {})")
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(4000)
        print("expOn", await pg.evaluate("window.__tdh.expOn"), "rows", await pg.locator("#list .ak-row").count())
        await shot("ak_find0")
        await pg.locator("#list .card").first.click(); await pg.wait_for_timeout(400)
        await pg.click("#copy"); await pg.wait_for_timeout(700); await pg.click("#mpCopy"); await pg.click(".mp-ask"); await pg.wait_for_timeout(1500); await shot("ak_pick0")
        await pg.click(".ak-hd button"); await pg.wait_for_timeout(300)
        await pg.locator(".ak-c").nth(0).click(); await pg.wait_for_timeout(200)
        await pg.locator(".ak-c").nth(1).click(); await pg.locator(".ak-c").nth(1).click(); await pg.wait_for_timeout(300)
        await pg.click(".ak-hd button"); await pg.wait_for_timeout(300); await shot("ak_pick1")
        await pg.locator(".ak-c").nth(0).click(); await pg.locator(".ak-c").nth(2).click(); await pg.wait_for_timeout(300); await shot("ak_pick2")
        await pg.click(".ak-done"); await pg.wait_for_timeout(2500); await shot("ak_find1")
        print("row:", await pg.locator("#list .ak-row").first.inner_text())
        await pg.locator("#list .ak-row").first.click(); await pg.wait_for_timeout(800)
        print("rows before:", await pg.locator(".ak-sw").count(), "| body fixed:", await pg.evaluate("document.body.style.position"))
        bb = await pg.locator(".ak-tr").first.bounding_box(); y = bb["y"] + bb["height"]/2
        await touch("touchStart", 300, y)
        for k in range(1, 9): await touch("touchMove", 300 - 12*k, y); await pg.wait_for_timeout(20)
        await touch("touchEnd", 0, 0); await pg.wait_for_timeout(400); await shot("ak_swipe")
        await pg.locator(".ak-del").first.click(); await pg.wait_for_timeout(400); await shot("ak_cf")
        print("confirm shown:", await pg.locator(".ak-cf.show").count(), await pg.locator(".ak-cfc b").inner_text())
        await pg.click('.ak-cf [data-k="no"]'); await pg.wait_for_timeout(500)
        print("after cancel rows:", await pg.locator(".ak-sw").count(), "tr:", await pg.locator(".ak-tr").first.evaluate("e=>e.style.transform"))
        await pg.locator(".ak-tr").first.evaluate("e=>0"); bb = await pg.locator(".ak-tr").first.bounding_box(); y = bb["y"] + bb["height"]/2
        await touch("touchStart", 300, y)
        for k in range(1, 9): await touch("touchMove", 300 - 12*k, y); await pg.wait_for_timeout(20)
        await touch("touchEnd", 0, 0); await pg.wait_for_timeout(400)
        await pg.locator(".ak-del").first.click(); await pg.wait_for_timeout(400); await pg.click('.ak-cf [data-k="yes"]'); await pg.wait_for_timeout(700)
        print("rows after confirm delete:", await pg.locator(".ak-sw").count())
        await pg.click(".ak-done"); await pg.wait_for_timeout(800)
        await pg.click("#copy"); await pg.wait_for_timeout(700); await pg.click("#mpCopy"); await pg.click(".mp-ask"); await pg.wait_for_timeout(1500); await pg.locator(".ak-c").nth(1).click(); await pg.click(".ak-done"); await pg.wait_for_timeout(1500)
        await pg.locator("#list .ak-row").first.click(); await pg.wait_for_timeout(800)
        n1 = await pg.locator(".ak-sw").count()
        bb = await pg.locator(".ak-tr").first.bounding_box(); y = bb["y"] + bb["height"]/2
        await touch("touchStart", 360, y)
        for k in range(1, 16): await touch("touchMove", 360 - 22*k, y); await pg.wait_for_timeout(20)
        await shot("ak_swipe_full"); await touch("touchEnd", 0, 0); await pg.wait_for_timeout(700)
        print("full swipe confirm:", await pg.locator(".ak-cf.show").count()); await pg.click('.ak-cf [data-k="yes"]'); await pg.wait_for_timeout(700)
        print("full swipe:", n1, "->", await pg.locator(".ak-sw").count())
        await pg.click(".ak-done"); await pg.wait_for_timeout(800)
        if not await pg.locator("#list .card.sel").count(): await pg.locator("#list .card").first.click(); await pg.wait_for_timeout(300)
        print("sel:", await pg.locator("#list .card.sel").count())
        await pg.click("#copy"); await pg.wait_for_timeout(700); await pg.click("#mpCopy"); await pg.click(".mp-ask"); await pg.wait_for_timeout(1500); print("chips:", await pg.locator(".ak-c").count(), await pg.locator(".ak-c.on").count()); await pg.locator(".ak-c:not(.on)").first.click(); await pg.click(".ak-done"); await pg.wait_for_timeout(1500)
        await shot("dbg_before")
        print("rowtext:", await pg.locator("#list .ak-row").first.inner_text())
        await pg.locator("#list .ak-row").first.click(); await pg.wait_for_timeout(800)
        print("sw:", await pg.locator(".ak-sw").count())
        bb = await pg.locator(".ak-tr").first.bounding_box(); y = bb["y"] + bb["height"]/2
        await touch("touchStart", 30, y)
        for k in range(1, 6): await touch("touchMove", 30 + 14*k, y); await pg.wait_for_timeout(20)
        await touch("touchEnd", 0, 0); await pg.wait_for_timeout(400); await shot("ak_add_peek")
        await touch("touchStart", 180, y)
        for k in range(1, 12): await touch("touchMove", 180 + 18*k, y); await pg.wait_for_timeout(20)
        print("cls before end:", await pg.evaluate("document.querySelector('.ak-sw') && document.querySelector('.ak-sw').className + ' ' + document.querySelector('.ak-tr').style.transform"))
        await touch("touchEnd", 0, 0); await pg.wait_for_timeout(3500); await shot("ak_add_open")
        print("dbg find:", await pg.evaluate("(async()=>{try{const T=window.__tdh;const cs=await T.store().list('cases');const cr=await T.store().list('crew');const c=cs.find(x=>/下個月/.test(x['案名']));return [typeof window.__findCrew, c.id, cr[0].id, await window.__findCrew(c.id, cr[0].id)]}catch(e){return 'ERR '+e.message}})()"))
        await pg.wait_for_timeout(2500); print("confirm2:", await pg.locator("#pSheet.show").count())
        print("confirm open:", await pg.locator("#pSheet.show").count(), (await pg.locator("#pSheet.show").inner_text())[:120] if await pg.locator("#pSheet.show").count() else "")
        if await pg.locator(".ak-done").count(): await pg.click(".ak-done")
        else: await pg.keyboard.press("Escape"); await pg.evaluate("document.querySelectorAll('.psheet.show').forEach(x=>x.classList.remove('show'))")
        await pg.wait_for_timeout(1500)
        await pg.locator("#list .ak-row").first.click(); await pg.wait_for_timeout(800)
        n0 = await pg.locator(".ak-tr .nm b").first.inner_text()
        await pg.locator(".ak-st").first.locator('[data-s="no"]').click(); await pg.wait_for_timeout(300); await shot("ak_track")
        print("stays in place:", n0 == await pg.locator(".ak-tr .nm b").first.inner_text())
        await pg.click(".ak-done"); await pg.wait_for_timeout(2500)
        print("row2:", await pg.locator("#list .ak-row").first.inner_text())
        await pg.reload(); await pg.wait_for_timeout(6000)
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(4000)
        print("after reload:", await pg.locator("#list .ak-row").first.inner_text())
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
