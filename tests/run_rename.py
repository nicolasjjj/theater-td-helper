"""Crew 改名：Call Time 表格、備註、打卡一起換"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8871), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "localStorage.setItem('tdh.svy.punch','1');" + "try{localStorage.setItem('tdh.tour','1');localStorage.setItem('tdh.seeded','1');['find','live','close','news','cases','board','close_sheet','close_give','close_exp'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8871/"

async def main():
    fg = FakeGoogle(); fc = FakeCloud(); CAL = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 375, "height": 667}, device_scale_factor=2)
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
        async def shot(n): await pg.wait_for_timeout(400); await pg.screenshot(path=str(OUT / f"sub_{n}.png"))
        await pg.goto(U + "?ui=C"); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]'); await pg.click("#tdhSave"); await pg.wait_for_timeout(4000)
        w = await pg.evaluate("""async () => { const S = window.__tdh.store();
          const p = await S.create('crew', { '姓名': '林達古' }); await S.create('crew', { '姓名': '孟中飛' });
          const c = await S.create('cases', { '案名': '改名測試', '職位': '負責人', '進場日期': { start: '2027-03-04', end: '2027-03-07' }, '摳的人': [p],
            'Crew 備註': JSON.stringify({ '林達古': '早' }), '打卡': '3/4 進場 0900-2200\\n$林達古 900' }, { notes: [], table: [['3/4 (四)', '孟中飛、林達古']] });
          return { p, c }; }""")
        await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", w["c"]); await pg.wait_for_timeout(3000)
        await pg.evaluate("(p) => window.__tdh.store().update('crew', p, { '姓名': '林渝涵' })", w["p"]); await pg.wait_for_timeout(3000)
        r = await pg.evaluate("async (c) => { const S = window.__tdh.store(); const r = (await S.list('cases', true)).find(x => x.id === c); return [r['Crew 備註'], r['打卡'], JSON.stringify(await window.__tdh.gstore.getContent(c))]; }", w["c"]); print(r)
        assert all("林渝涵" in x and "林達古" not in x for x in r), r
        await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", w["c"]); await pg.wait_for_timeout(3000)
        t = await pg.evaluate("[...document.querySelectorAll('.mg-ct [data-who]')].map(x => x.textContent + '|' + x.className)"); print(t)
        assert any("林渝涵" in x and "unk" not in x for x in t) and not any("林達古" in x for x in t), t
        e = await pg.evaluate("(p) => window.__tdh.store().update('crew', p, { '姓名': '孟中飛' }).then(() => '', x => x.message)", w["p"]); print("DUP", e); assert "已經有" in e
        print("PAGE ERRORS", [x for x in errs if not x.startswith("console:")]); print("OK")
        await b.close()

asyncio.run(main())
srv.shutdown()
