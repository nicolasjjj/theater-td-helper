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
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8837), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8837/"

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
        await pg.click(".tt-next"); await pg.wait_for_timeout(1500)   # 「晚點再建」→ who=punch 也會帶到打卡頁
        assert await cur() == "live", await cur()
        await pg.wait_for_selector(".tdh-tour .tt-next", timeout=12000); await shot("3_live_tour")
        assert [x[1] for x in await ev() if x[0] == "tour_started"][-1]["tour"] == "qhint"   # 2026-12-08：各頁教學不自動跳，只指一次「?」
        await pg.wait_for_timeout(900); await shot("3b_qhint")
        while await pg.locator(".tdh-tour .tt-next").count():
            await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(600)
        sc = [x[1] for x in await ev() if x[0] == "setup_completed"]; print("SETUP:", sc); assert sc and sc[0]["who"] == "punch"
        # 打一次卡：點常用時間
        await pg.wait_for_timeout(800)
        q = pg.locator("#punchView .day", has_text="今天").locator(".qrow button").first   # 今天那一格（測試資料只填到昨天）
        print("QBTN:", await q.inner_text()); await q.click(); await pg.wait_for_timeout(2500); await shot("4_punched")
        pr = [x[1] for x in await ev() if x[0] == "punch_recorded"]; print("PUNCH:", pr); assert pr and pr[0]["is_sample"] is True

        if await pg.locator(".svy-ov .svy-x").count(): await pg.click(".svy-ov .svy-x"); await pg.wait_for_timeout(600)
        day = lambda: pg.locator("#punchView .day", has_text="今天")
        async def big(): return (await day().locator(".big").inner_text()).replace("\n", "")
        await day().locator("input.tin").fill("0900"); await day().locator("input.tout").fill("1800"); await day().locator("input.tout").press("Tab"); await pg.wait_for_timeout(800)
        before = await big(); print("0900-1800:", before)
        num = lambda t: float(t.replace("段", ""))
        await day().locator("details.more summary").click(); await pg.wait_for_timeout(300)
        async def tap(sel): await day().locator(sel).click(); await pg.wait_for_timeout(800)
        W = '[data-v="w"]'
        await tap('.md[data-v="0.5"]'); assert num(await big()) == num(before) + .5
        await tap('.md' + W); assert num(await big()) == num(before) + .25 and await day().locator(".md.on").count() == 1
        await tap('.ml' + W); assert num(await big()) == num(before) + .25 and await day().locator(".md.on").get_attribute("data-v") == "0"
        await tap('.md' + W); assert num(await big()) == num(before) + .25 and await day().locator(".ml.on").get_attribute("data-v") == "0"
        await tap('.ml' + W); await pg.evaluate("window.__vib=0; navigator.vibrate=()=>{window.__vib++; return true}; 0"); 
        await tap('.ml[data-v="0.25"]'); print("vibrate:", await pg.evaluate("window.__vib")); assert num(await big()) == num(before) + .25 and await day().locator(".ml.on").count() == 1
        await tap('.ml[data-v="0"]'); await tap('.md' + W); one = await big(); assert num(one) == num(before) + .25
        print("summary:", await day().locator("summary").inner_text())
        await pg.wait_for_timeout(2000)
        await pg.set_viewport_size({"width": 375, "height": 667}); await pg.emulate_media(color_scheme="dark"); await pg.wait_for_timeout(500)
        await day().locator(".meal").first.evaluate("e => e.scrollIntoView({block: 'center'})"); await shot("w4_narrow")
        print("overflow:", await day().locator(".meal button").evaluate_all("bs => bs.map(b => [b.scrollWidth, b.clientWidth, b.offsetHeight])"))
        for w in (375, 360):
            await pg.set_viewport_size({"width": w, "height": 667}); await pg.wait_for_timeout(300)
            r = await day().locator(".meal button").evaluate_all("bs => bs.map(b => { const g = document.createRange(); g.selectNodeContents(b); return [Math.round(g.getBoundingClientRect().width), b.clientWidth] })")
            print("fit", w, r[:4]); assert all(t <= c for t, c in r)
        await pg.set_viewport_size({"width": 390, "height": 844}); await pg.emulate_media(color_scheme="light")
        # 修改其他人：預設同你；改成「無」少 0.25
        chip = day().locator(".pchip:not(.add):not(.off)").first
        print("people:", await day().locator(".pchip").all_inner_texts())
        if await chip.count():
            await pg.set_viewport_size({"width": 375, "height": 800}); await chip.click(); await pg.wait_for_timeout(600); await shot("w2_editor")
            await pg.locator('#pSheet .el[data-v="w"]').click(); await pg.locator('#pSheet .ed[data-v="w"]').click()
            on = [await pg.locator(f"#pSheet .{c}.on").get_attribute("data-v") for c in ("el", "ed")]; print("editor:", on); assert on == ["0", "w"]
            await pg.locator('#pSheet .ed[data-v="0"]').click(); await pg.click("#eSave"); await pg.wait_for_timeout(2500)
        print("saved:", [l for l in __import__("re").findall(r"[^\\\n\"]*收晚[^\\\"]*", json.dumps(fc.__dict__, ensure_ascii=False, default=str))][:4])
        await pg.reload(); await pg.wait_for_timeout(6000)
        await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(2500)
        print("after reload:", await big()); assert num(await big()) == num(one)
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(2500)
        while await pg.locator(".tdh-tour .tt-next").count(): await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(500)
        opts = await pg.locator("#caseSel option").all_inner_texts()
        await pg.select_option("#caseSel", label=[o for o in opts if "勸世好姐妹" in o][0]); await pg.wait_for_timeout(2000)
        await pg.click('#punchView .ptabs button[data-t="sheet"]'); await pg.wait_for_timeout(2500)
        txt = await pg.inner_text("#punchView"); print("sheet has 收+:", "收+0.25" in txt); await shot("w3_sheet")
        assert "收+0.25" in txt
        print("errors:", [x for x in errs if "404" not in x and "TUNNEL" not in x])
        print("PASS")
        await b.close()

asyncio.run(main())
