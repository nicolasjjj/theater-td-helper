"""第一次上手：設定不問組別、預設看教學、「跳過全部教學」後各頁不再自動跳＋重看提醒、教學中切走送 tour_abandoned、設定裡的組別。
原本：使用分析：用 theater-helper.localhost 打開（才會啟動追蹤），PostHog 換成假的記錄器，跑完 Google 模式流程後列出送出的事件。
原本：Google 模式：登入 → 自動建立資料試算表 → 管理畫面新增場館、人員、案子 → 主畫面看得到"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8803), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.tour','1');['find','live','close','news','cases','board','close_sheet','close_give','close_exp'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,11,3,10,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8803/"

async def main():
    fg = FakeGoogle(); fc = FakeCloud(); CAL = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await ctx.add_init_script(CLOCK); pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: (errs.append(str(e)), print("PAGEERR", e)))
        pg.on("console", lambda m: (errs.append("console:" + m.text) if m.type == "error" else None))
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
            if "/api/data" in u and r.method != "GET" and r.post_data and "巡演" in r.post_data: print("POST", r.post_data[:300])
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
        async def shot(n): await pg.wait_for_timeout(400); await pg.screenshot(path=str(OUT / f"seed_{n}.png"))
        ev = lambda: pg.evaluate("window.__phlog.map(x=>[x[0],x[1]])")
        await pg.goto(U + "?ui=C"); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]')
        await pg.click("#tdhSave"); await pg.wait_for_timeout(6000)
        for _ in range(20):
            n = await pg.evaluate("window.__tdh.store().list('cases').then(r=>r.length)")
            if n >= 3: break
            await pg.wait_for_timeout(1000)
        data = await pg.evaluate("""async () => { const st = window.__tdh.store(); const cs = await st.list('cases', true);
          return cs.map(r => ({ 案名: r['案名'], 進場: r['進場日期'], 裝車: r['裝車時間'], 裝車地點: r['裝車地點'], 需要人數: r['需要人數'], 人力分配: r['人力分配'], 狀態: r['Crew 狀態'], 職位: r['職位'] })); }""")
        print(json.dumps(data, ensure_ascii=False, indent=1))
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(2500); await shot("0_list")
        ids = await pg.evaluate("window.__tdh.store().list('cases').then(r=>r.map(x=>[x.id,x['案名']]))")
        for i, (cid, nm) in enumerate(ids):
            await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid); await pg.wait_for_timeout(3000)
            await shot(f"{i+1}a_top")
            info = await pg.evaluate("""() => ({ tags: [...document.querySelectorAll('.kv.ie[data-ie=\"need\"] .tg')].map(t=>t.textContent), ct: [...document.querySelectorAll('.mg-ct tr')].map(tr=>[...tr.children].map(td=>td.textContent.trim()).join(' | ')) })""")
            print(nm, json.dumps(info, ensure_ascii=False))
            await pg.evaluate("document.querySelector('#ctSec') && document.querySelector('#ctSec').scrollIntoView()"); await shot(f"{i+1}b_ct")
            if "Crew" in nm:   # Crew 的案子沒有「還缺」：確認第二週週一到週三不 Call
                assert not any(x.startswith(("1/18", "1/19", "1/20")) for x in info["ct"]), info["ct"]
                assert info["ct"][0].startswith("1/11 (一)") and info["ct"][-1].startswith("1/24 (日) 拆台"), info["ct"]
                continue
            await pg.locator('.kv.ie[data-ie="need"]').click(); await pg.wait_for_timeout(1200)
            await pg.evaluate("document.querySelector('.nd-auto') && document.querySelector('.nd-auto').scrollIntoView()"); await shot(f"{i+1}c_need")
            rows = await pg.evaluate("[...document.querySelectorAll('.nd-day')].map(r=>r.textContent.replace(/\\s+/g,' ').trim())"); print(" NEED", json.dumps(rows, ensure_ascii=False))
            await pg.locator('.kv.ie[data-ie="need"]').click(); await pg.wait_for_timeout(1500)
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(3000); await shot("9_find")
        await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(3000); await shot("9_live")
        # 結案 → 時段表：勾合併 → 選案子 → 合併
        ids = await pg.evaluate("window.__tdh.store().list('cases').then(r=>r.map(x=>[x.id,x['案名']]))")
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(3000)
        sel = await pg.evaluate("[...document.querySelectorAll('select')].map(s=>s.id)"); print("SELECTS", sel)
        await pg.evaluate("(()=>{const s=[...document.querySelectorAll('#punchView select, select')].find(s=>[...s.options].some(o=>/這週/.test(o.textContent)));if(s){s.value=[...s.options].find(o=>/這週/.test(o.textContent)).value;s.dispatchEvent(new Event('change',{bubbles:true}))}})()"); await pg.wait_for_timeout(2500)
        if await pg.locator('.ptabs button[data-t="sheet"]').count(): await pg.click('.ptabs button[data-t="sheet"]'); await pg.wait_for_timeout(2500)
        await shot("10_sheet_before")
        await pg.click("#tourMerge"); await pg.wait_for_timeout(800); await shot("11_merge_pick")
        await pg.locator(".tm-card").first.click(); await pg.wait_for_timeout(300); await pg.click(".tm-go"); await pg.wait_for_timeout(3000)
        print("MERGED", await pg.evaluate("[...document.querySelectorAll('.tm-it')].map(x=>x.textContent)")); await shot("12_merged")
        await pg.wait_for_timeout(3000)
        print("TOURS", await pg.evaluate("window.__tdh.store().list('cases').then(r=>r.map(x=>[x['案名'],x['巡演']]))"))
        print("SERVER", [(v["v"].get("案名"), v["v"].get("巡演")) for v in fc.recs.get("u1", {}).values() if v["kind"] == "cases"])
        print("ERRS", errs[:5])
        await b.close()
asyncio.run(main())
