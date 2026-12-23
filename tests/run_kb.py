"""Google 模式：登入 → 自動建立資料試算表 → 管理畫面新增場館、人員、案子 → 主畫面看得到"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie, new_case
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8803), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.tour','1');localStorage.setItem('tdh.seeded','1');['find','live','close','news','cases','board','close_sheet','close_give','close_exp'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://127.0.0.1:8803/"

async def main():
    fg = FakeGoogle(); fc = FakeCloud()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 375, "height": 667}, device_scale_factor=2)
        await ctx.add_init_script(CLOCK); await ctx.add_init_script('(()=>{const t=new EventTarget();t.scale=1;t.offsetTop=0;let h=null;Object.defineProperty(t,"height",{get:()=>h??window.innerHeight});t.kb=(v)=>{h=v;t.dispatchEvent(new Event("resize"))};Object.defineProperty(window,"visualViewport",{get:()=>t});})();'); pg = await ctx.new_page(); errs = []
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
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]'); await pg.click("#tdhSave"); await pg.wait_for_timeout(3500)
        while await pg.locator(".tdh-tour").count():
            await pg.evaluate("document.querySelectorAll('.tdh-tour').forEach(e=>e.remove())"); await pg.wait_for_timeout(300)
        await pg.add_style_tag(content=".tdh-tour{display:none!important}")
        cid = await pg.evaluate("""async()=>{const s=window.__tdh.store();for(const n of ['王小明','林大同','陳美麗','張三','李四','黃五','吳六','周七','鄭八','謝九','郭十','許一','蔡二','楊三'])await s.create('crew',{'姓名':n});
            return await s.create('cases',{'案名':'午後的信','職位':'負責人','Crew 狀態':['全程缺1'],'進場日期':{start:'2026-11-23',end:'2026-11-27'}},{notes:[],table:[['11/23 (一)',''],['11/24 (二)',''],['拆台','']]})}""")
        KB = 360
        async def check(label, field, result=None):
            await pg.focus(field); await pg.evaluate(f"visualViewport.kb({KB})"); await pg.wait_for_timeout(900)
            f = await pg.locator(field).first.bounding_box(); line = f"{label}: field {round(f['y'])}-{round(f['y']+f['height'])}"
            ok = f["y"] >= 0 and f["y"] + f["height"] <= KB
            if result:
                r = await pg.locator(result).first.bounding_box(); line += f" result {round(r['y'])}-{round(r['y']+r['height'])}"; ok = ok and r["y"] + r["height"] <= KB
            print(line, "OK" if ok else "BLOCKED"); await pg.screenshot(path=str(OUT / f"kb_{label}.png"))
            await pg.evaluate("document.activeElement.blur(); visualViewport.kb(null)"); await pg.wait_for_timeout(300)
            assert not await pg.evaluate("document.documentElement.classList.contains('tdh-kb')")
        await pg.evaluate(f"window.__tdh.asks.pick(['{cid}'])"); await pg.wait_for_timeout(1500)
        await pg.fill(".ak-ov .ak-q", "王"); await check("ask_pick", ".ak-ov .ak-q", ".ak-ov .ak-c")
        await pg.fill(".ak-ov .ak-q", ""); await pg.focus(".ak-ov .ak-q"); await pg.evaluate("visualViewport.kb(360)"); await pg.wait_for_timeout(500)
        await pg.locator(".ak-ov .ak-c").first.click(); await pg.wait_for_timeout(300)
        print("after chip tap focus:", await pg.evaluate("document.activeElement.className"))
        await pg.evaluate("document.activeElement.blur(); visualViewport.kb(null)"); await pg.click(".ak-ov .ak-done"); await pg.wait_for_timeout(800)
        await pg.evaluate("window.__tdh.feedback.open()"); await pg.wait_for_timeout(800); await check("feedback", ".fb-ov .fb-t")
        await pg.click(".fb-ov", position={"x": 5, "y": 5}); await pg.wait_for_timeout(600)
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(2500)
        await pg.locator("#mgBody [data-id]:has-text('午後的信')").first.click(); await pg.wait_for_timeout(1500)
        for key in ["name", "plan", "venue"]:
            await pg.click(f'[data-ie="{key}"]'); await pg.wait_for_timeout(600)
            sel = ".ie-ed.open .cb-q, .ie-ed.open input:not([type=hidden]), .ie-ed.open textarea, .ie-inl input:not([type=hidden]), .ie-inl textarea"; sel = sel if await pg.locator(sel).count() else "#mgBody input:visible"; print(key, await pg.locator(sel).count())
            await check("case_" + key, sel)
            await pg.reload(); await pg.wait_for_timeout(3000); await pg.add_style_tag(content=".tdh-tour{display:none!important}"); await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(2000)
            await pg.locator("#mgBody [data-id]:has-text('午後的信')").first.click(); await pg.wait_for_timeout(1500)
        if await pg.locator("#bdAddCrew").count():
            await pg.click("#bdAddCrew"); await pg.wait_for_timeout(600); await pg.fill("#pkQ", "王"); await check("add_crew", "#pkQ", "#pkL .pchip")
        await pg.reload(); await pg.wait_for_timeout(3000); await pg.add_style_tag(content=".tdh-tour{display:none!important}")
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(2000)
        await pg.locator("#list .card").first.click(); await pg.wait_for_timeout(500); await pg.click("#copy"); await pg.wait_for_timeout(900); await check("message_preview", ".mp-ta", "#mpCopy")
        await pg.click(".ak-ov", position={"x": 5, "y": 5}); await pg.wait_for_timeout(600)
        await pg.click("#findView .tdh-menu"); await pg.wait_for_timeout(600); await pg.click('.tdh-drawer [data-db="crew"]') if await pg.locator('.tdh-drawer [data-db="crew"]').count() else await pg.locator(".tdh-drawer button:has-text('Crew')").first.click()
        await pg.wait_for_timeout(1500); await pg.fill("#mgQ", "王"); await check("db_search", "#mgQ", "#mgList .mg-it")
        await pg.evaluate('window.__tdh.openSettings()'); await pg.wait_for_timeout(1200)
        n = pg.locator(".tdh-ov input[type=text]:visible, .tdh-ov input:not([type]):visible")
        if await n.count(): await n.last.evaluate("e=>e.id='kbLast'"); await check("settings", "#kbLast")
        print("ERRS", errs[:5]); await b.close()
    srv.shutdown()
asyncio.run(main())
