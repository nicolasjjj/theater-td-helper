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
CLOCK = "try{localStorage.setItem('tdh.tour','1');localStorage.setItem('tdh.seeded','1');['find','live','close','news'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://127.0.0.1:8803/"

async def main():
    fg = FakeGoogle(); fc = FakeCloud()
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
        await pg.click("#tdhSave"); await pg.wait_for_timeout(3500); await shot("d1_find")
        await pg.click("#findView .tdh-menu"); await pg.wait_for_timeout(600); await shot("d1_drawer")
        await pg.click('.tdh-drawer [data-new]'); await pg.wait_for_timeout(1500)
        await pg.wait_for_selector(".ie-ed.open #ie_v", timeout=8000); await shot("d1_quick")
        await pg.fill(".ie-ed.open #ie_v", "午後的信"); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await pg.locator('.kv.ie[data-ie="date"]').click(); await pg.wait_for_timeout(450); await pg.fill(".ie-ed.open #ie_s", "2026-11-23"); await pg.fill(".ie-ed.open #ie_e", "2026-11-27"); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await pg.locator('.kv.ie[data-ie="venue"]').click(); await pg.wait_for_timeout(450)
        q = pg.locator('.ie-ed.open [data-cb="ie_cb"] .cb-q'); await q.click(); await q.fill("新的劇場"); await pg.wait_for_timeout(300); await shot("d1_combo")
        await pg.locator('.ie-ed.open [data-cb="ie_cb"] .cb-new').dispatch_event("mousedown"); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(2000)
        await pg.locator('.kv.ie:has(span:text-is("還缺"))').first.click(); await pg.wait_for_timeout(450); await pg.click('.ie-ed.open [data-tag="全程缺1"]'); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1200)
        await shot("d1_board"); print("VN0", await pg.evaluate("document.querySelector('[data-ie=venue]').textContent"))
        await pg.click('[data-ie="date"]'); await pg.wait_for_timeout(500); await shot("d1_iedate"); await pg.click('[data-ied="date"] [data-x]'); await pg.wait_for_timeout(400)
        await pg.click('[data-ie="venue"]'); await pg.wait_for_timeout(500); q = pg.locator('[data-ied="venue"] .cb-q'); await q.click(); await q.fill("新舞台"); await pg.wait_for_timeout(300); await shot("d1_ienew"); await pg.locator('[data-ied="venue"] .cb-new').dispatch_event("mousedown"); await pg.click('[data-ied="venue"] [data-ok]'); await pg.wait_for_timeout(1800)
        print("VENUE", await pg.evaluate("document.querySelector('[data-ie=venue]').textContent"))
        await pg.click('[data-ie="plan"]'); await pg.wait_for_timeout(500); await pg.fill('[data-ied="plan"] #ie_v', "全程 3 人"); await shot("d1_ie"); await pg.click('[data-ied="plan"] [data-ok]'); await pg.wait_for_timeout(1500)
        print("PLAN", await pg.inner_text('[data-ie="plan"]'))
        await pg.click('[data-ie="need"]'); await pg.wait_for_timeout(500); await pg.click('[data-ied="need"] [data-tag="裝拆缺2"]'); await pg.click('[data-ied="need"] [data-ok]'); await pg.wait_for_timeout(1500)
        print("NEED", await pg.inner_text('[data-ie="need"]'))
        if await pg.locator("#bdAddCrew").count():
            await pg.click("#bdAddCrew"); await pg.wait_for_timeout(500); await shot("d1_pick1"); await pg.fill("#pkQ", "外援阿強"); await pg.wait_for_timeout(300); await shot("d1_pick_search"); await pg.click('.mg-pk #pkNew'); await pg.wait_for_timeout(300); await shot("d1_pick2")
            await pg.click('.mg-pk .cf-opt [data-v="noLoad"]'); await pg.click("#pkGo"); await pg.wait_for_timeout(1800); await shot("d1_board_ct")
            print("CT", await pg.inner_text("table.mg-ct"))
            print("CREWDB", await pg.evaluate("window.__tdh.store().list('crew',true).then(r=>r.map(x=>x['姓名']))"), await pg.evaluate("window.__tdh.store().list('cases',true).then(r=>r.map(x=>[x['案名'],(x['摳的人']||[]).length]))"))
        await pg.click("#mgHBack"); await pg.wait_for_timeout(800)
        await pg.click(".mg .tdh-menu"); await pg.wait_for_timeout(500); await pg.click("#dbTog"); await pg.wait_for_timeout(300); await shot("d1_drawer2")
        await pg.click(".tdh-drawer [data-set]"); await pg.wait_for_timeout(1200); await pg.click("#tdhDone"); await pg.wait_for_timeout(800); await shot("d1_after_settings")
        await pg.click("#rcTog"); await pg.wait_for_timeout(300); await shot("d1_recent")
        await pg.click('.tdh-drawer [data-v="crew"]'); await pg.wait_for_timeout(1200); await shot("d1_crew")
        await quick(pg, "crew", {"姓名": "陳小米"}); await shot("d1_crewboard"); await pg.click("#mgHBack"); await pg.wait_for_timeout(600)
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(3000); await shot("d1_find2")
        await pg.click('.card:has-text("午後的信") .tblBtn'); await pg.wait_for_timeout(3000); await shot("d1_detail")
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(4000); await shot("d1_close")
        print("CLOSE TABS", await pg.inner_text("#punchView .ptabs"))
        await pg.click('.pe [data-pe="tdRate"]'); await pg.wait_for_timeout(450); await pg.fill(".pe .ie-ed.open input", "1400"); await shot("d1_close_edit"); await pg.click(".pe .ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await pg.click('.pe [data-pe="rateAll"]'); await pg.wait_for_timeout(450); await pg.fill(".pe .ie-ed.open input", "900"); await pg.click(".pe .ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await shot("d1_close_after"); print("CLOSE PE", (await pg.inner_text(".card.prep.pe")).replace("\n"," | "), "||", (await pg.inner_text(".card.rates.pe")).replace("\n"," | "))
        await pg.evaluate("window.__tdh.store().list('cases').then(r=>window.__tdh.showTab('cases',{caseId:r.find(x=>x['案名']==='午後的信').id}))"); await pg.wait_for_timeout(2500)
        await pg.click('[data-shot="crew"]'); await pg.wait_for_timeout(4000); await shot("d1_shot_crew"); print("SHOT", (await pg.inner_text("#shotLayer"))[:150].replace("\n"," | ")); await pg.click("#shotLayer"); await pg.wait_for_timeout(500)
        # 我當 Crew 的案子
        await pg.evaluate("window.__tdh.showTab('cases')"); await pg.wait_for_timeout(1500)
        await new_case(pg, {"案名": "幫忙的戲", "s": "2026-11-24", "e": "2026-11-26"})
        await pg.locator('.kv.ie[data-ie="role"]').click(); await pg.wait_for_timeout(450); await pg.select_option(".ie-ed.open #ie_v", "Crew"); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(2500)
        await shot("d1_crewcase"); body = await pg.inner_text("#mgBody"); print("CREWCASE", "人力分配" in body, "截圖" in body, "我的出席" in body, await pg.locator("#bdAddCrew").count())
        await pg.click("#mgHBack"); await pg.wait_for_timeout(800); await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(3500)
        await pg.evaluate("document.getElementById('caseSel') && [...document.getElementById('caseSel').options].forEach(o=>{ if(o.text.includes('幫忙的戲')){ document.getElementById('caseSel').value=o.value; document.getElementById('caseSel').dispatchEvent(new Event('change',{bubbles:true})); } })"); await pg.wait_for_timeout(1500)
        print("CREW LIVE TABS", await pg.evaluate("[...document.querySelectorAll('#punchView .ptabs button')].map(b=>b.textContent)"), await pg.evaluate("[...document.getElementById('caseSel').options].map(o=>o.text)")); await shot("d1_crew_live")
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(2500)
        await pg.evaluate("[...document.getElementById('caseSel').options].forEach(o=>{ if(o.text.includes('幫忙的戲')){ document.getElementById('caseSel').value=o.value; document.getElementById('caseSel').dispatchEvent(new Event('change',{bubbles:true})); } })"); await pg.wait_for_timeout(1500)
        print("CREW CLOSE TABS", await pg.evaluate("[...document.querySelectorAll('#punchView .ptabs button')].map(b=>b.textContent)"), await pg.evaluate("!!document.querySelector('.mine-rate')")); await shot("d1_crew_close")
        # D2
        await pg.goto(U + "?ui=D2"); await pg.wait_for_timeout(4500); await shot("d2_home")
        await pg.click('.cd:has-text("午後的信") [data-go="live"]'); await pg.wait_for_timeout(4000); await shot("d2_live")
        await pg.click("#punchView .tdh-menu"); await pg.wait_for_timeout(600); await shot("d2_drawer")
        await pg.click('.tdh-drawer [data-v="home"]'); await pg.wait_for_timeout(2500)
        await (pg.locator('.cd [data-go="find"]').first.click() if await pg.locator('.cd [data-go="find"]').count() else pg.wait_for_timeout(1)); await pg.wait_for_timeout(3500); await shot("d2_find")
        # 個人打卡模式
        await pg.evaluate("window.__tdh.setCfg({role:'Crew'})"); await pg.goto(U + "?ui=D1"); await pg.wait_for_timeout(4500)
        assert await pg.locator('.tdh-tabbar [data-t="find"]').count() == 0
        await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(3000); await shot("s1_live")
        await pg.click(".sum.tap"); await pg.wait_for_timeout(900); await shot("s2_mine_pop"); await pg.click("#shotLayer"); await pg.wait_for_timeout(400)
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(3000); await shot("s3_close")
        if await pg.locator("#mineCopy").count(): await pg.click("#mineCopy"); await pg.wait_for_timeout(500)
        await pg.locator(".tdh-menu:visible").first.click(); await pg.wait_for_timeout(700); await shot("s4_drawer"); await pg.click(".tdh-drawer .sh", position={"x":380,"y":400})
        await pg.evaluate("window.__tdh.openSettings()"); await pg.wait_for_timeout(800); await pg.click(".tdh-q >> nth=0"); await pg.wait_for_timeout(500); await shot("s5_help")
        print("errors:", errs[:10])
        await b.close()
try:
    asyncio.run(main())
except Exception as e:
    print("FAIL", str(e)[:200])
srv.shutdown()
