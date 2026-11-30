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
CLOCK = "try{localStorage.setItem('tdh.tour','1');['find','live','close'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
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
        await pg.goto(U + "?ui=D1"); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        await pg.fill("#tdhTd", "李小華"); await pg.click('.tdh-chips[data-for="tdhRole"] button:has-text("SM")')
        await pg.click("#tdhSave"); await pg.wait_for_timeout(7000)
        while await pg.locator(".tt-next").count(): await pg.click(".tt-next"); await pg.wait_for_timeout(500)
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(2500)
        await pg.locator('#mgBody [data-id]:has-text("這週的戲")').first.click(); await pg.wait_for_timeout(2000)
        await pg.evaluate("document.getElementById('ctSec').scrollIntoView()"); await pg.wait_for_timeout(300); await shot("ct1")
        print("overflow", await pg.evaluate("(()=>{const w=document.querySelector('.mg-ctw');return [w.scrollWidth,w.clientWidth]})()"))
        await pg.evaluate("document.querySelector('.mg-ctw').scrollLeft=400"); await pg.wait_for_timeout(300); await shot("ct2")
        print("rows", await pg.evaluate("[...document.querySelectorAll('.mg-ct.wide tr')].map(r=>[...r.cells].map(c=>c.textContent).join('|'))"))
        await pg.click('[data-shot="crew"]'); await pg.wait_for_timeout(3500); await shot("ct_shot")
        await pg.click("#shotLayer"); await pg.wait_for_timeout(500)
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(3500)
        await pg.evaluate("[...document.getElementById('caseSel').options].forEach(o=>{ if(o.text.includes('這週')){ const s=document.getElementById('caseSel'); s.value=o.value; s.dispatchEvent(new Event('change',{bubbles:true})); } })"); await pg.wait_for_timeout(2000)
        await pg.click('#punchView .ptabs button[data-t="sheet"]'); await pg.wait_for_timeout(2000); await shot("ts_tab")
        await pg.click("#punchView .tsx"); await pg.wait_for_timeout(1500); await shot("ts_wide_portrait")
        await pg.set_viewport_size({"width": 844, "height": 390}); await pg.wait_for_timeout(1200); await shot("ts_wide_land")
        await pg.set_viewport_size({"width": 390, "height": 844}); await pg.wait_for_timeout(600)
        print("errors:", errs[:10])
        await b.close()
asyncio.run(main())
srv.shutdown()
