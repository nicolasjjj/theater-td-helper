"""Google 模式：登入 → 自動建立資料試算表 → 管理畫面新增場館、人員、案子 → 主畫面看得到"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8813), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://127.0.0.1:8813/"

async def main():
    fg = FakeGoogle(); fc = FakeCloud()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await ctx.add_init_script(CLOCK); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: (errs.append(str(e)), print("PAGEERR", e)))
        pg.on("console", lambda m: errs.append("console:" + m.text) if m.type in ("error","warning") else None)
        pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        async def gapi(route):
            r = route.request; u = r.url
            if "/api/google/config" in u: return await route.fulfill(json={"clientId": "cid", "ready": True})
            if "/api/google/token" in u: return await route.fulfill(json={"access_token": "at", "expires_in": 3600, "refresh_token": "rt", "email": "friend@gmail.com", "name": "李小華", "picture": ""})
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
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]'); await pg.evaluate("document.querySelector('#tdhRole').value='SM'")
        await pg.click("#tdhSave"); await pg.wait_for_timeout(2500); await shot("f1_tour1"); print("DBG", await pg.evaluate("(()=>{const t=document.querySelector('.tdh-tour'),c=document.querySelector('.tt-card');if(!t)return 'none';const a=getComputedStyle(t),b=getComputedStyle(c);return [t.className,a.display,a.zIndex,a.opacity,b.opacity,b.transform,JSON.stringify(c.getBoundingClientRect()),document.querySelectorAll('.tdh-tour').length].join('|')})()"))
        await pg.click(".tt-next"); await pg.wait_for_timeout(700); await shot("f1b_menu")
        for k in range(2): await pg.click(".tt-next"); await pg.wait_for_timeout(700)
        await shot("f2_tour4"); await pg.click(".tt-next"); await pg.wait_for_timeout(700); await shot("f2b_todo"); await pg.click(".tt-next"); await pg.wait_for_timeout(5000); await shot("f3_after")
        if await pg.locator(".tt-next").count():
            await pg.click(".tt-next"); await pg.wait_for_timeout(800); await shot("f3b_find2")
            if await pg.locator(".tt-skip").count(): await pg.click(".tt-skip"); await pg.wait_for_timeout(500)
        for _ in range(8):
            if await pg.locator(".tdh-tour .tt-skip:visible").count(): await pg.click(".tdh-tour .tt-skip"); await pg.wait_for_timeout(500)
            else: break
        await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(4000); await shot("t_live1")
        for k in range(3):
            if await pg.locator(".tt-next").count(): await pg.click(".tt-next"); await pg.wait_for_timeout(800); await shot(f"t_live{k+2}")
        if await pg.locator(".tt-skip").count(): await pg.click(".tt-skip"); await pg.wait_for_timeout(500)
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(4000); await shot("t_close1")
        for k in range(2):
            if await pg.locator(".tt-next").count(): await pg.click(".tt-next"); await pg.wait_for_timeout(800); await shot(f"t_close{k+2}")
        if await pg.locator(".tt-skip").count(): await pg.click(".tt-skip"); await pg.wait_for_timeout(500)
        if await pg.locator(".tdh-tour .tt-skip:visible").count(): await pg.click(".tdh-tour .tt-skip"); await pg.wait_for_timeout(500)
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(1500)
        print("VENUES", await pg.evaluate("window.__tdh.store().list('venue',true).then(r=>r.length)"))
        print("LISTS", await pg.evaluate("Promise.all(['cases','crew','venue','troupe'].map(k=>window.__tdh.store().list(k,true).then(r=>k+':'+r.length+':'+r.map(x=>x['案名']||x['姓名']||'').join(','))))"), await pg.evaluate("localStorage.getItem('tdh.seeded')"))
        print("FIND", (await pg.inner_text("#findView"))[:300].replace("\n"," / "))
        await pg.wait_for_timeout(1500)
        if await pg.locator(".tdh-tour .tt-skip:visible").count(): await pg.click(".tdh-tour .tt-skip"); await pg.wait_for_timeout(500)
        await pg.locator(".tdh-menu:visible").first.click(); await pg.wait_for_timeout(500); await pg.click('.tdh-drawer [data-v="cases"]'); await pg.wait_for_timeout(2500); await shot("f4_cases")
        for v in ["month","need","done","list"]: await pg.click(f'.mg-views [data-v="{v}"]'); await pg.wait_for_timeout(500); await shot("f4_"+v)
        n0 = await pg.evaluate("window.__tdh.store().list('cases',true).then(r=>r.length)")
        await pg.click('.mg-add'); await pg.wait_for_selector(".ie-ed.open #ie_v", timeout=8000); await shot("f5_newcase")
        await pg.click("#mgHBack"); await pg.wait_for_timeout(1500)
        print("BLANK REMOVED", n0, await pg.evaluate("window.__tdh.store().list('cases',true).then(r=>r.length)"))
        await pg.evaluate("window.__tdh.openSettings()"); await pg.wait_for_timeout(800)
        await pg.click("#tdhDelSample"); await pg.click("#tdhDelSample"); await pg.wait_for_timeout(9000); print("DEL", await pg.inner_text("#tdhDelSample"))
        await pg.evaluate("window.__tdh.snap.clear()"); await pg.reload(); await pg.wait_for_timeout(4000)
        await shot("pre_acct"); await pg.locator(".mg .tdh-menu").first.click(timeout=5000); await pg.wait_for_timeout(600); await pg.click("#drAcct"); await pg.wait_for_timeout(400); await shot("acct")
        await pg.click(".tdh-drawer .sh", position={"x": 380, "y": 300}); await pg.wait_for_timeout(300)
        print("PREFS", fc.prefs, await pg.evaluate("localStorage.getItem('tdh.prefsSynced')"), "sheetsCalls", len([c for c in fg.calls if "sheets" in c[1]]))
        # 換手機：清掉這台的設定，重新登入同一個帳號
        await pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('tdh')).forEach(k=>localStorage.removeItem(k))"); await pg.goto(U + "?ui=D1"); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(4500)
        print("RESTORED", await pg.evaluate("JSON.parse(localStorage.getItem('tdh.settings.v1')||'{}').tdName"), await pg.locator(".tdh-ov").count())
        print("errors:", errs[:10])
        await b.close()
try:
    asyncio.run(main())
except Exception as e:
    print("FAIL", str(e)[:300])
srv.shutdown()
