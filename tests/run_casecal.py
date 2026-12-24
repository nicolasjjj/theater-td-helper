"""我的案子・行事曆（只有冠佑看得到）"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8833), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.tour','1');['find','live','close','news','cases','board','close_sheet','close_give','close_exp'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,11,24,9,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8833/"

async def main():
    fg = FakeGoogle(); fc = FakeCloud(); CAL = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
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
        FB = {"items": [], "parts": {}}
        async def fbr(route):
            r = route.request; u = urllib.parse.urlparse(r.url); p = u.path.rstrip("/")
            b = json.loads(r.post_data) if r.post_data else None
            if p == "/api/feedback/check": return await route.fulfill(json={"admin": True, "unread": len([x for x in FB["items"] if not x["seen"]])})
            if p == "/api/feedback/list": return await route.fulfill(json={"items": list(reversed(FB["items"]))})
            if p == "/api/feedback" and r.method == "POST": it = {"id": len(FB["items"]) + 1, "email": "a@b.c", "name": b.get("name"), "created": 1, "text": b["text"], "meta": b["meta"], "files": b["files"], "done": 0, "seen": 0}; FB["items"].append(it); return await route.fulfill(json={"ok": True, "id": it["id"]})
            if p == "/api/feedback/part": FB["parts"].setdefault((b["id"], b["idx"]), []).append(b["part"]); FB.setdefault("data", {})[(b["id"], b["idx"], b["part"])] = b["data"]; return await route.fulfill(json={"ok": True})
            if p == "/api/feedback/mark": return await route.fulfill(json={"ok": True})
            if p == "/api/feedback/file":
                q = urllib.parse.parse_qs(u.query); fid, idx = int(q["id"][0]), int(q["idx"][0]); import base64 as B
                data = b"".join(B.b64decode(FB["data"][(fid, idx, k)]) for k in sorted(FB["parts"][(fid, idx)]))
                return await route.fulfill(status=200, body=data, headers={"content-type": FB["items"][fid - 1]["files"][idx]["mime"]})
            return await route.fulfill(status=404, json={})
        await pg.route("**/api/feedback**", fbr)
        for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**", "https://sheets.googleapis.com/**"]: await pg.route(pat, gapi)

        FAKE_PH = "(()=>{const q=window.posthog||[];let log=[];try{log=JSON.parse(sessionStorage.getItem('phlog')||'[]')}catch(e){};window.__phlog=log;const sv=()=>{try{sessionStorage.setItem('phlog',JSON.stringify(log))}catch(e){}};const api={__loaded:true,capture:(e,p)=>{log.push([e,p||{}]);sv()},identify:(i)=>{log.push(['$identify',{id:i}]);sv()},register(){},setPersonProperties(){},init(){}};q.forEach(c=>{if(Array.isArray(c)&&api[c[0]])api[c[0]](...c.slice(1))});window.posthog=api;})();"
        async def fph(route): await route.fulfill(status=200, content_type="text/javascript", body=FAKE_PH)
        await pg.route("**/*posthog.com/**", fph)
        async def shot(n): await pg.wait_for_timeout(400); await pg.screenshot(path=str(OUT / f"sw_{n}.png"))
        ev = lambda: pg.evaluate("window.__phlog.map(x=>[x[0],x[1]])")
        await pg.goto(U + "?ui=D1"); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]')
        await pg.click("#tdhSave"); await pg.wait_for_timeout(6000)
        await pg.evaluate("""async()=>{const S=window.__tdh.store();for(const c of await S.list('cases'))await S.update('cases',c.id,{'封存':false,'進場日期':null});
          for(const [n,s,e,p] of [['亡者方舟','2026-12-02',null,'負責人'],['少少影展','2026-12-07','2026-12-13','Crew'],['洋基之子','2026-12-14','2026-12-20','負責人'],['會演是英雄','2026-12-21','2026-12-27','負責人']])
            await S.create('cases',{'案名':n,'進場日期':{start:s,end:e},'職位':p},{notes:[],table:[]});}""")
        async def open_cases():
            await pg.evaluate("window.__tdh.openManage({only:'cases'})"); await pg.wait_for_timeout(3000)
        await open_cases()
        print("NOT_OWNER_CHIP", await pg.locator('[data-v="cal"]').count())
        await pg.evaluate("localStorage.setItem('tdh.ph.me','1')"); await open_cases()
        print("CHIPS", await pg.locator(".mg-views button").all_inner_texts())
        await pg.click('[data-v="cal"]'); await pg.wait_for_timeout(800)
        print("TILES", await pg.locator(".cc-two").inner_text()); print("MSG", await pg.locator(".cc-msg").all_inner_texts())
        await pg.screenshot(path=str(OUT / "cal_top.png"))
        await pg.evaluate("document.querySelector('.cc-chk').scrollIntoView()"); await pg.wait_for_timeout(300); await pg.screenshot(path=str(OUT / "cal_bottom.png"))
        await pg.fill("#ccDate", "2027-02-07"); await pg.wait_for_timeout(400); print("CHECK_FEB", await pg.locator(".cc-chk .cc-msg").inner_text())
        await pg.click('[data-m="1"]'); await pg.wait_for_timeout(400); print("NEXT", await pg.locator(".cc-nav b").inner_text(), await pg.locator(".cc-two").inner_text())
        await pg.click('[data-m="-1"]'); await pg.wait_for_timeout(400); await pg.locator(".cc-bar").first.click(); await pg.wait_for_timeout(1500); print("OPENED", await pg.locator("#mgTitle").inner_text())
        await pg.click("#mgHBack"); await pg.wait_for_timeout(2000); print("BACK_GRID", await pg.locator(".cc-grid").count())
        await pg.click('[data-v="month"]'); await pg.wait_for_timeout(600); print("MONTH", await pg.locator(".mg-board").count(), await pg.locator(".mg-sbox:visible").count())
        print("ERRS", errs); await b.close()
    srv.shutdown()
asyncio.run(main())
