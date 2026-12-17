"""2026-12-10：三日報告建議 1、2、4
1. 主教學最後一步（待辦）：連按「下一步」不會一路按到「晚點再說」把教學關掉；「晚點再說」是次要樣式、1.5 秒後才能按
2. Google 試算表：/api/google/config 第一次沒拿到不會被記住（舊分頁一直顯示「還沒開通」）；兩次都沒拿到 → 出現「重新整理再試一次」按鈕＋提示＋timesheet_failed not_ready
4. 問卷：有 PostHog 舊問卷紀錄（seenSurvey_<問卷 ID>）的人不再被問；沒有紀錄的人照樣會跳"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8823), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8823/"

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


        # ---------- 1：選「試試打卡」的新使用者（主要按鈕和 Crew 一樣），主教學連按到最後一步 ----------
        await pg.goto(U); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="punch"]'); await pg.click("#tdhSave")
        await pg.wait_for_selector(".tdh-tour .tt-next", timeout=10000); await pg.wait_for_timeout(600)
        total = [x[1] for x in await ev() if x[0] == "tour_started"][0]["total"]
        for k in range(total - 1): await pg.click(".tt-next"); await pg.wait_for_timeout(250)
        assert "接下來試試看" in await pg.inner_text(".tdh-tour h2")
        # 到待辦這一步的瞬間，同一個位置再連按 4 下（像 rageclick）
        r = await pg.locator(".tt-next").bounding_box()
        for k in range(4): await pg.mouse.click(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2); await pg.wait_for_timeout(120)
        st = await pg.evaluate("(()=>{const n=document.querySelector('.tdh-tour .tt-next');return n?{dis:n.disabled,cls:n.className,txt:n.textContent,bg:getComputedStyle(n).backgroundColor}:null})()")
        print("LATER BTN:", st); await shot("f1_todo_guard")
        assert st and st["dis"] and "tt-later" in st["cls"] and st["txt"] == "晚點再說", "連按不該把教學關掉"
        assert not [x for x in await ev() if x[0] == "tour_finished" and x[1].get("tour") == "main"]
        await pg.wait_for_timeout(1600)
        assert not await pg.evaluate("document.querySelector('.tdh-tour .tt-next').disabled"), "1.5 秒後要能按"
        await pg.click(".tdh-tour .tt-prev"); await pg.wait_for_timeout(500)
        st2 = await pg.evaluate("(()=>{const n=document.querySelector('.tdh-tour .tt-next');return {dis:n.disabled,cls:n.className,txt:n.textContent}})()")
        assert not st2["dis"] and "tt-later" not in st2["cls"] and st2["txt"] == "下一步", st2
        await pg.click(".tt-next"); await pg.wait_for_timeout(300)
        await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(1500)   # Playwright 會等到能按
        fin = [x[1] for x in await ev() if x[0] == "tour_finished" and x[1].get("tour") == "main"]; print("FIN:", fin)
        assert fin and fin[0]["how"] == "done"
        while await pg.locator(".tdh-tour .tt-next").count(): await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(500)

        # ---------- 4：問卷 ----------
        SID = "01a22d96-e9cb-0000-53f2-6d7cf66222fa"
        await pg.evaluate(f"localStorage.removeItem('tdh.svy.punch'); localStorage.setItem('seenSurvey_{SID}','true'); window.__tdh.track('punch_recorded',{{is_sample:true}})")
        await pg.wait_for_timeout(2800)
        assert await pg.locator(".svy-ov").count() == 0, "答過舊問卷的人不該再被問"
        assert await pg.evaluate("localStorage.getItem('tdh.svy.punch')") == "old"
        await pg.evaluate(f"localStorage.removeItem('tdh.svy.punch'); localStorage.removeItem('seenSurvey_{SID}'); window.__tdh.track('punch_recorded',{{is_sample:true}})")
        await pg.wait_for_timeout(2800); await shot("f4_survey_new")
        assert await pg.locator(".svy-ov").count() == 1, "沒答過的人照樣要問"
        await pg.click(".svy-ov .svy-x"); await pg.wait_for_timeout(500)

        # ---------- 2：Google 設定 ----------
        n = {"c": 0, "mode": "fail1"}
        async def cfg(route):
            n["c"] += 1
            if n["mode"] == "fail1" and n["c"] == 1: return await route.abort()
            if n["mode"] == "down": return await route.fulfill(json={"clientId": "", "ready": False})
            await gapi(route)
        await pg.route("**/api/google/config", cfg)
        await pg.reload(); await pg.wait_for_timeout(3000); n["c"] = 0
        a = await pg.evaluate("window.__tdh.google.ready()"); b2 = await pg.evaluate("window.__tdh.google.ready()")
        print("READY 1st/2nd:", a, b2, "calls:", n["c"]); assert a is False and b2 is True, "第一次失敗不能被記住"
        c3 = n["c"]; await pg.evaluate("window.__tdh.google.ready()"); assert n["c"] == c3, "成功的要記住，不要每次重拿"
        # 兩次都沒拿到：時段表頁出現重新整理按鈕
        n["mode"] = "down"; await pg.reload(); await pg.wait_for_timeout(3000)
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(2500)
        while await pg.locator(".tdh-tour .tt-next").count(): await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(500)
        opts = await pg.locator("#caseSel option").all_inner_texts(); print("CASESEL:", opts)
        await pg.select_option("#caseSel", label=[o for o in opts if "國姓藝術節" in o][0]); await pg.wait_for_timeout(2000)
        await pg.click('#punchView .ptabs button[data-t="sheet"]'); await pg.wait_for_timeout(2000)
        while await pg.locator(".tdh-tour .tt-next").count(): await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(500)
        await pg.locator("#tsMake").scroll_into_view_if_needed(); before = n["c"]
        await pg.click("#tsMake"); await pg.wait_for_timeout(2500); await shot("f2_not_ready")
        tf = [x[1] for x in await ev() if x[0] == "timesheet_failed"]; msg = await pg.inner_text("#tsMsg")
        print("TF:", tf, "| calls:", n["c"] - before, "| MSG:", msg)
        assert tf and tf[-1]["reason"] == "not_ready" and n["c"] - before >= 2
        assert await pg.locator("#tsReload").count() == 1 and "重新整理" in msg
        assert await pg.inner_text("#tsMake") == "建立 Google 試算表" and not await pg.evaluate("document.getElementById('tsMake').disabled")
        n["mode"] = "ok"; await pg.click("#tsReload"); await pg.wait_for_timeout(3000)
        assert await pg.evaluate("window.__tdh.google.ready()") is True
        bad = [x for x in errs if "404" not in x and "TUNNEL" not in x and "ERR_FAILED" not in x]; print("errors:", bad); assert not bad
        print("FIX1210 PASS")
        await b.close()

asyncio.run(main())
