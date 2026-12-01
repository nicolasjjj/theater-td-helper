"""使用分析：用 theater-helper.localhost 打開（才會啟動追蹤），PostHog 換成假的記錄器，跑完 Google 模式流程後列出送出的事件。
原本：Google 模式：登入 → 自動建立資料試算表 → 管理畫面新增場館、人員、案子 → 主畫面看得到"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8802), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.tour','1');localStorage.setItem('tdh.seeded','1');['find','live','close','news','cases','board','close_sheet','close_give','close_exp'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8802/"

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
        async def shot(n): await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / f"{n}.png"))
        await pg.goto(U + "?ui=C"); await pg.wait_for_timeout(800); await shot("g01_choose")
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500); await shot("g02_ready")
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]'); await pg.evaluate("document.querySelector('#tdhRole').value='SM'")
        await pg.click('.tdh-chips[data-for="tdhTeam"] button:has-text("舞台組")'); await pg.click("#tdhSave"); await pg.wait_for_timeout(3500); await shot("g03_app")
        # 管理：場館、人員、劇團、案子
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(1200); await shot("g04_manage")
        async def add(tab, vals):
            await pg.click('.tdh-tabbar [data-t="lists"]' if tab != 'cases' else '.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(700)
            if tab != 'cases': await pg.click(f'.mg-tabs button[data-k="{tab}"]'); await pg.wait_for_timeout(600)
            await quick(pg, tab, dict(vals))
            if await pg.locator('#mgHBack:visible').count(): await pg.click('#mgHBack'); await pg.wait_for_timeout(500)
        await add("venue", {"場館名稱": "水源劇場", "地區": "雙北地區"})
        await add("crew", {"姓名": "陳小米", "居住地區": "台北"})
        await add("crew", {"姓名": "林阿哲"})
        await add("troupe", {"劇團名稱": "光點劇場", "抬頭": "光點劇場有限公司", "統編": "12345678"}); await shot("g05_troupe")
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(600)
        await quick(pg, "cases", {"案名": "午後的信", "s": "2026-12-10", "e": "2026-12-12", "l": "2026-12-09", "troupe": "光點劇場", "venue": "水源劇場", "need": ["全程缺2", "裝拆缺1"], "巡演": "2026午後的信"})
        await shot("g07_cases")
        await pg.click("#mgHBack"); await pg.wait_for_timeout(700)
        await pg.click('.mg-it:has-text("午後的信")'); await pg.wait_for_timeout(1200); await pg.evaluate("document.querySelector('#ctSec').scrollIntoView()"); await shot("g08_table")
        await pg.click("#mgHBack"); await pg.wait_for_timeout(600)
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(4000); await shot("g09_app")
        # 看表格
        btns = pg.locator(".tblBtn")
        print("tblBtn", await btns.count())
        if await btns.count(): await btns.first.click(); await pg.wait_for_timeout(2500); await shot("g10_table"); await pg.click(".mg #mgHBack"); await pg.wait_for_timeout(2500)
        # 加入/編輯：陳小米 全程 → 寫進 Call Time 排班表
        card = pg.locator('.card:has-text("午後的信")').first
        await card.locator(".bookBar").click(); await pg.wait_for_selector('.pchip:has-text("陳小米")', timeout=15000); await pg.wait_for_timeout(500)
        await pg.click('.pchip:has-text("陳小米")'); await pg.wait_for_timeout(1200); await shot("g11_chip")
        await pg.fill("#cfMemo", "先留時間，扣打還沒確定"); await shot("g11_memo")
        await pg.evaluate("[...document.querySelectorAll('.psheet button.primary')].find(x=>x.offsetParent).click()"); await pg.wait_for_timeout(3000); await shot("g12_after")
        await pg.wait_for_timeout(500); await pg.fill("#askSearch", "爸爸"); await pg.wait_for_timeout(400); await shot("g12b_newcrew")
        await pg.click("#bkNewCrew"); await pg.wait_for_timeout(2500); await shot("g12c_confirm_new")
        await pg.evaluate("[...document.querySelectorAll('.psheet button.primary')].find(x=>x.offsetParent).click()"); await pg.wait_for_timeout(3000)
        print("NEWCREW", [v["v"]["姓名"] for v in fc.recs["u1"].values() if v["kind"] == "crew"])
        await pg.emulate_media(color_scheme="dark"); await pg.reload(); await pg.wait_for_timeout(3500)
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(1500)
        await pg.click('.tdh-tabbar [data-t="lists"]'); await pg.wait_for_timeout(700); await pg.click('.mg-tabs button[data-k="crew"]'); await pg.wait_for_timeout(900); await shot("g13_crew_dark")
        await pg.click('.tdh-tabbar [data-t="lists"]'); await pg.wait_for_timeout(700); await pg.click('.mg-tabs button[data-k="venue"]'); await pg.wait_for_timeout(900)
        await pg.click("#mgQ"); await pg.keyboard.type("水源"); await pg.wait_for_timeout(500)
        print("focus kept:", await pg.evaluate("document.activeElement && document.activeElement.id"))
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(900); await pg.click('.mg-it:has-text("午後的信")'); await pg.wait_for_timeout(900); await shot("g14_case_dark"); print("BOARDCT", (await pg.inner_text("table.mg-ct")).replace("\n"," | ")[:200])
        print("MEMO after find", [v["v"].get("Crew 備註") for v in fc.recs["u1"].values() if v["kind"] == "cases"])
        await pg.evaluate("document.querySelector('#ctSec').scrollIntoView()"); await shot("g14b_memo")
        await pg.click('.mg-ct [data-who="陳小米"]'); await pg.wait_for_timeout(600); await pg.fill("#pkMemo", "可能改裝拆"); await shot("g14c_pkmemo"); await pg.click("#pkGo"); await pg.wait_for_timeout(2500)
        print("MEMO after board", [v["v"].get("Crew 備註") for v in fc.recs["u1"].values() if v["kind"] == "cases"])
        await pg.click("#bdEdTbl"); await pg.wait_for_timeout(500); await shot("g14d_edtbl")
        await pg.locator(".et-row").last.locator(".et-rm").click(); await pg.locator(".et-row").last.locator(".et-rm").click(); await pg.wait_for_timeout(200)
        await pg.click("#etAdd"); await pg.locator(".et-row input").last.fill("拆台"); await pg.click("#etOk"); await pg.wait_for_timeout(2500)
        print("TABLE after edit", [json.loads(v["v"]["內容"])["table"] for v in fc.recs["u1"].values() if v["kind"] == "cases"])
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(3000)
        await pg.click('.tdh-tabbar [data-t="lists"]'); await pg.wait_for_timeout(1200); await pg.click("#mgGear"); await pg.wait_for_timeout(1500); await shot("g16_settings_top_dark"); await pg.evaluate("document.querySelector('.tdh-ov').scrollTop=9999"); await shot("g15_settings_dark")
        await pg.emulate_media(color_scheme="light"); await pg.evaluate("document.querySelector('.tdh-ov').scrollTop=0"); await shot("g17_settings_light")
        # Google 日曆：開啟同步 → 每個有日期的案子一個活動；在日曆上拖動 → 改回案子
        await pg.evaluate("window.__tdh.setCfg({gScope:'openid https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/calendar.app.created'})")
        await pg.evaluate("window.__tdh.openSettings()"); await pg.wait_for_timeout(800); await pg.click("#tdhCalOn"); await pg.wait_for_timeout(3000)
        await pg.evaluate("document.querySelector('#tdhCalMsg').scrollIntoView()"); await shot("g18_cal"); print("CALMSG", await pg.inner_text("#tdhCalMsg"))
        for e in CAL["cal"].values(): print("EVENT", e["id"][-2:], e["summary"], e["start"], e["end"], e["extendedProperties"]["private"].get("k"))
        ev = [e for e in CAL["cal"].values() if e["extendedProperties"]["private"]["k"] == "main"][0]
        ev["start"] = {"date": "2026-12-15"}; ev["end"] = {"date": "2026-12-19"}   # 進場拖到後面、多一天
        await pg.evaluate("localStorage.removeItem('tdh.calPull:u1')"); n = await pg.evaluate("window.__tdh.cal.pull()"); await pg.wait_for_timeout(1500)
        cs = [v["v"] for v in fc.recs["u1"].values() if v["kind"] == "cases" and v["v"].get("案名") == "午後的信"][0]
        print("PULLED", n, cs["進場日期"], cs["裝車時間"], json.loads(cs["內容"])["table"])
        # 我自己：拿掉一天、找代班 → 日曆分成兩段
        await pg.keyboard.press("Escape"); await pg.reload(); await pg.wait_for_timeout(3500)
        await pg.evaluate("window.__tdh.store().list('cases').then(r=>window.__tdh.showTab('cases',{caseId:r.find(x=>x['案名']==='午後的信').id}))"); await pg.wait_for_timeout(2500)
        await pg.locator(".mg-ct [data-me]").nth(2).click(); await pg.wait_for_timeout(600)
        await pg.click('.cf-opt [data-v="some"]'); await pg.locator(".cf-row").nth(2).click(); await pg.fill("#meSub", "王代班"); await shot("g19_me"); await pg.click("#meOk"); await pg.wait_for_timeout(4000)
        await pg.evaluate("document.querySelector('#ctSec').scrollIntoView()"); await shot("g20_me_table")
        await pg.click('[data-shot="crew"]'); await pg.wait_for_timeout(5000); await shot("g21_shot_sub"); print("SHOTSUB", (await pg.inner_text("#shotLayer"))[:400].replace("\n"," | ")); await pg.click("#shotLayer"); await pg.wait_for_timeout(400)
        await pg.click('[data-shot="tax"]'); await pg.wait_for_timeout(3000); print("TAX", (await pg.inner_text("#shotLayer")).replace("\n"," | ")); await pg.click("#shotLayer"); await pg.wait_for_timeout(400)
        cs = [v["v"] for v in fc.recs["u1"].values() if v["kind"] == "cases" and v["v"].get("案名") == "午後的信"][0]; print("ATT", cs["我的出席"], "SUB", cs["負責人姓名"]); await pg.wait_for_timeout(5000); cs = [v["v"] for v in fc.recs["u1"].values() if v["kind"] == "cases" and v["v"].get("案名") == "午後的信"][0]; print("PUNCH", repr(cs["打卡"])[:300])
        for e in sorted(CAL["cal"].values(), key=lambda e: e["start"]["date"]): print("EVENT2", e["id"][-2:], e["summary"], e["start"], e["end"], e["extendedProperties"]["private"].get("k"))
        print("errors:", errs[:10])
        log = await pg.evaluate("window.__phlog || null")
        print("PH_EVENTS", None if log is None else [(e, p) for e, p in log])
        R = fc.recs["u1"]; print("KINDS", {k: sum(1 for v in R.values() if v["kind"] == k) for k in ["cases","crew","venue","troupe"]})
        cs = [v["v"] for v in R.values() if v["kind"] == "cases" and v["v"].get("案名") == "午後的信"][0]
        print("內容:", cs["內容"][:400]); print("摳的人:", cs["摳的人"], "進場:", cs["進場日期"], "狀態:", cs["Crew 狀態"])
        await b.close()
try:
    asyncio.run(main())
except Exception as e:
    print("FAIL", str(e)[:200])
srv.shutdown()
