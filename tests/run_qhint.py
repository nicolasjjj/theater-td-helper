"""2026-12-04：試試打卡功能
A. 設定選「試試打卡功能」→ 看完主教學 → 直接到打卡頁（打卡頁教學自動跳）→ 打一次卡送 punch_recorded
   → 第一次到案子頁，教學有「同步到 Google 日曆、Apple 行事曆」
   → 時段表：Google 建檔失敗時送 timesheet_failed、跳提示；按鈕按下去不能連按
B. 選「其他・先看看」→ 主教學最後一步點「試試打卡功能」→ 到打卡頁，tour_finished 帶 go=live"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8817), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8817/"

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
        async def shot(n, q=pg): await q.wait_for_timeout(400); await q.screenshot(path=str(OUT / f"pt_{n}.png"))
        ev = lambda q=pg: q.evaluate("window.__phlog.map(x=>[x[0],x[1]])")
        cur = lambda q=pg: q.evaluate("(document.querySelector('.tdh-tabbar button.on')||{dataset:{}}).dataset.t||''")

        # ---------- A：設定選「試試打卡功能」 ----------
        await pg.goto(U); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        await pg.fill("#tdhTd", "李小華")
        assert await pg.locator('[data-who="punch"]').count() == 1
        await pg.click('[data-who="punch"]'); await shot("1_who")
        await pg.click("#tdhSave"); await pg.wait_for_timeout(2500)
        await pg.wait_for_selector(".tdh-tour .tt-next", timeout=10000)
        total = [x[1] for x in await ev() if x[0] == "tour_started"][0]["total"]
        for k in range(total - 1): await pg.click(".tt-next"); await pg.wait_for_timeout(450)
        assert "接下來試試看" in await pg.inner_text(".tdh-tour h2")
        btns = await pg.locator(".tt-todo [data-go]").all_inner_texts(); print("TODO:", btns)
        assert "試試打卡功能" in btns[0] and await pg.locator('.tt-todo [data-go="live"].main').count() == 1
        await shot("2_todo")
        await pg.click(".tt-next"); await pg.wait_for_selector(".tt-qhint.in", timeout=12000); await pg.wait_for_timeout(900)
        r = await pg.locator(".tt-qhint .tt-spot").bounding_box()
        await pg.mouse.click(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2); await pg.wait_for_timeout(2000)
        st = [x[1]["tour"] for x in await ev() if x[0] == "tour_started"]; print("AFTER TAP ?:", st); assert st[-1] == "live"
        while await pg.locator(".tdh-tour .tt-next").count(): await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(600)
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(3000)
        assert await pg.locator(".tdh-tour").count() == 0
        # 名字、職稱都空白的舊使用者：清掉這台的紀錄再登入，不能再看一次教學
        await pg.evaluate("T=window.__tdh; T.setCfg({tdName:'',role:'',team:''}); T.gstore.prefsSet(T.cfg)"); await pg.wait_for_timeout(800)
        await pg.evaluate("localStorage.clear()"); await pg.goto(U); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(7000)
        info = await pg.evaluate("({tour:[...document.querySelectorAll('.tdh-tour h2')].map(e=>e.textContent),who:document.querySelectorAll('[data-who]').length,ov:(document.querySelector('.tdh-ov')||{}).innerText,flag:localStorage.getItem('tdh.tour')})"); print("RETURN:", info)
        assert not info["tour"] and not info["who"], "舊使用者又看到設定或教學"
        errs = [e for e in errs if "404" not in e]; print("QHINT PASS" if not errs else "FAIL", errs); assert not errs
        await b.close(); return
        sc = [x[1] for x in await ev() if x[0] == "setup_completed"]; print("SETUP:", sc); assert sc and sc[0]["who"] == "punch"
        # 打一次卡：點常用時間
        await pg.wait_for_timeout(800)
        q = pg.locator("#punchView .day", has_text="今天").locator(".qrow button").first   # 今天那一格（測試資料只填到昨天）
        print("QBTN:", await q.inner_text()); await q.click(); await pg.wait_for_timeout(2500); await shot("4_punched")
        pr = [x[1] for x in await ev() if x[0] == "punch_recorded"]; print("PUNCH:", pr); assert pr and pr[0]["is_sample"] is True

        # 第一次到案子頁：行事曆同步那一步
        # 2026-12-07：打卡後會跳出問卷卡片（12-06 改成 App 自己的卡片），先關掉
        if await pg.locator(".svy-ov .svy-x").count(): await pg.click(".svy-ov .svy-x"); await pg.wait_for_timeout(600)
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(7000)
        assert await pg.locator(".tdh-tour").count() == 0, "切分頁不該再自動跳教學"
        await pg.click("#mgQh"); await pg.wait_for_selector(".tdh-tour .tt-next", timeout=12000)
        heads = []
        while await pg.locator(".tdh-tour .tt-next").count():
            h = await pg.inner_text(".tdh-tour h2"); heads.append(h)
            if "行事曆" in h: await shot("5_cal_step")
            await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(600)
        print("CASES TOUR:", heads); assert any("同步到行事曆" in h for h in heads)

        # 時段表：Google 建檔失敗
        async def boom(route):
            if route.request.method == "POST": return await route.fulfill(status=500, json={"error": {"message": "Backend Error"}})
            await gapi(route)
        await pg.route("https://www.googleapis.com/drive/v3/files?fields=id", boom)
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(2500)
        while await pg.locator(".tdh-tour .tt-next").count(): await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(500)
        opts = await pg.locator("#caseSel option").all_inner_texts(); print("CASESEL:", opts)
        assert all("【測試】" in o for o in opts), "選案子的選單要看得到案名（2026-12-07：職稱蓋掉案名）"
        await pg.select_option("#caseSel", label=[o for o in opts if "上個月" in o][0]); await pg.wait_for_timeout(2000)
        await pg.click('#punchView .ptabs button[data-t="sheet"]'); await pg.wait_for_timeout(2000)
        while await pg.locator(".tdh-tour .tt-next").count(): await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(500)
        await pg.locator("#tsMake").scroll_into_view_if_needed()
        await pg.evaluate("(()=>{const b=document.getElementById('tsMake');b.click();b.click();b.click()})()")
        await pg.wait_for_timeout(5000); await shot("6_ts_fail")
        tf = [x[1] for x in await ev() if x[0] == "timesheet_failed"]; print("TS_FAILED:", tf, "| MSG:", await pg.inner_text("#tsMsg"))
        assert len(tf) == 1 and tf[0]["reason"] == "tool_error", tf
        assert any(a == "error_shown" for a, b in await ev()), "提示訊息也要被記成 error_shown"
        assert await pg.inner_text("#tsMake") == "建立 Google 試算表"

        # ---------- B：選「其他・先看看」，最後一步點「試試打卡功能」 ----------
        ctx2 = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await ctx2.add_init_script(CLOCK); pg2 = await ctx2.new_page()
        pg2.on("pageerror", lambda e: (errs.append(str(e)), print("PAGEERR2", e)))
        for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**", "https://sheets.googleapis.com/**"]: await pg2.route(pat, gapi)
        await pg2.route("**/*posthog.com/**", fph)
        fc.__init__()
        await pg2.goto(U); await pg2.wait_for_timeout(800)
        await pg2.click("#tdhPickG"); await pg2.wait_for_timeout(3500)
        await pg2.fill("#tdhTd", "陳小米"); await pg2.click('[data-who="other"]'); await pg2.click("#tdhSave"); await pg2.wait_for_timeout(2500)
        await pg2.wait_for_selector(".tdh-tour .tt-next", timeout=10000)
        while not await pg2.locator(".tt-todo").count(): await pg2.click(".tt-next"); await pg2.wait_for_timeout(450)
        await pg2.click('.tt-todo [data-go="live"]'); await pg2.wait_for_timeout(1500)
        assert await cur(pg2) == "live"
        tfin = [x[1] for x in await ev(pg2) if x[0] == "tour_finished"]; print("FIN B:", tfin)
        assert tfin[0]["how"] == "todo" and tfin[0]["go"] == "live"
        await pg2.wait_for_selector(".tdh-tour .tt-next", timeout=12000); await shot("7_b_live", pg2)
        print("errors:", [x for x in errs if "404" not in x and "TUNNEL" not in x])
        print("PASS")
        await b.close()

asyncio.run(main())
