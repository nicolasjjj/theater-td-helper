"""我的案子：卡片左滑出現紅色垃圾桶，滑到底／按垃圾桶先確認再刪除。
原本：第一次上手：設定不問組別、預設看教學、「跳過全部教學」後各頁不再自動跳＋重看提醒、教學中切走送 tour_abandoned、設定裡的組別。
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
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8811), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.tour','1');['find','live','close','news','cases','board','close_sheet','close_give','close_exp'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,11,3,10,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8811/"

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
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500); await shot("start")
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]')
        await pg.click("#tdhSave"); await pg.wait_for_timeout(6000)
        for _ in range(20):
            n = await pg.evaluate("window.__tdh.store().list('cases').then(r=>r.length)")
            if n >= 3: break
            await pg.wait_for_timeout(1000)
        await pg.evaluate("window.__tdh.openManage({only:'cases'})"); await pg.wait_for_timeout(2500)
        await shot("list")
        cdp = await ctx.new_cdp_session(pg)
        async def swipe(sel, dist, steps=8, end=True, drift=0, nth=0):
            bb = await pg.locator(sel).nth(nth).bounding_box(); x = bb["x"] + bb["width"] - 40; y = bb["y"] + bb["height"] / 2
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
            for i in range(1, steps + 1): await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x - dist * i / steps, "y": y + drift * i / steps}]}); await pg.wait_for_timeout(16)
            if end: await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        n0 = await pg.locator(".mg-sw").count(); print("CARDS", n0)
        print("DOM", await pg.evaluate("[...document.querySelectorAll('#mgList .mg-it')].map(b=>(b.parentElement.className||'-')+':'+b.textContent.slice(0,20))"))
        await pg.wait_for_timeout(2500)
        print("DOM2", await pg.evaluate("[...document.querySelectorAll('#mgList .mg-it')].map(b=>(b.parentElement.className||'-')+':'+b.textContent.slice(0,20))"))
        await swipe(".mg-sw .mg-it", 60, end=False, nth=1, drift=35); await pg.wait_for_timeout(100); await shot("mid")
        print("PTR_DURING_SWIPE", await pg.evaluate("getComputedStyle(document.querySelector('.tdh-ptr')).opacity"), await pg.evaluate("document.querySelector('#mgBody').style.transform"))
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); await pg.wait_for_timeout(500); print("SECOND_OPEN", await pg.locator(".mg-sw.open").count())
        await swipe(".mg-sw .mg-it", 110); await pg.wait_for_timeout(400); await shot("open")
        print("OPEN", await pg.locator(".mg-sw.open").count(), "MGPAGE", await pg.evaluate("document.querySelector('#mgTitle').textContent"))
        bb = await pg.locator(".mg-sw.open").bounding_box(); await pg.mouse.click(bb["x"] + bb["width"] - 44, bb["y"] + bb["height"] / 2); await pg.wait_for_timeout(400); await shot("confirm")
        await pg.click('.ak-cf [data-k="no"]'); await pg.wait_for_timeout(500); print("AFTER_CANCEL_OPEN", await pg.locator(".mg-sw.open").count(), await pg.locator(".mg-sw").count())
        await swipe(".mg-sw .mg-it", 340, 4, end=False); await pg.wait_for_timeout(60)
        print("FAST_FAR_X", await pg.evaluate("new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.mg-sw .mg-it')).transform).m41"))
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        xs = []
        for _ in range(12): await pg.wait_for_timeout(30); xs.append(round(await pg.evaluate("new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.mg-sw .mg-it')).transform).m41")))
        print("RELEASE_X", xs, "CONFIRM_AUTO", await pg.locator(".ak-cf.show").count())
        bb = await pg.locator(".mg-sw.open").bounding_box(); await pg.mouse.click(bb["x"] + bb["width"] - 44, bb["y"] + bb["height"] / 2); await pg.wait_for_timeout(500); await shot("full")
        await pg.click('.ak-cf [data-k="yes"]'); await pg.wait_for_timeout(2500); await shot("after")
        print("AFTER_DEL", await pg.locator(".mg-sw").count(), "of", n0)
        await pg.locator(".mg-sw .mg-it").first.click(); await pg.wait_for_timeout(1200); print("TAP_OPENS", await pg.evaluate("document.querySelector('#mgTitle').textContent"))
        await pg.click("#mgHBack") if await pg.locator("#mgHBack:visible").count() else None; await pg.wait_for_timeout(1200)
        bb = await pg.locator(".mg-sw .mg-it").first.bounding_box(); x = bb["x"] + 100; y = bb["y"] + 20
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        for i in range(1, 11): await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + 3 * i / 10, "y": y + 60 * i / 10}]}); await pg.wait_for_timeout(16)
        print("PTR_VERTICAL", await pg.evaluate("getComputedStyle(document.querySelector('.tdh-ptr')).opacity"))
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        # 問人紀錄的列：同一套滑動（右滑出現綠色加入、左滑紅色刪除）
        await pg.evaluate("""(()=>{const T=window.__tdh;const d=document.createElement('div');d.className='ak-ov in';d.id='fakeAk';
          d.innerHTML='<div class="ak-sh" style="transform:none"><div class="ak-body">'+[1,2].map(i=>`<div class="ak-sw" data-id="p${i}"><button type="button" class="ak-add"><i class="sw-ic"><svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="3.6"/></svg></i></button><button type="button" class="ak-del"><i class="sw-ic"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5"/></svg></i></button><div class="ak-tr"><div class="nm"><b>王小明${i}</b><small>今天問</small></div></div></div>`).join('')+'</div></div>';
          document.body.appendChild(d);window.__akLog=[];d.querySelectorAll('.ak-sw').forEach(sw=>T.swipeRow({wrap:sw,row:sw.querySelector('.ak-tr'),left:{el:sw.querySelector('.ak-add'),onFull:()=>__akLog.push('add')},right:{el:sw.querySelector('.ak-del'),onFull:()=>__akLog.push('del')}}));})()""")
        await pg.wait_for_timeout(300)
        await swipe("#fakeAk .ak-tr", 70, end=False); await pg.wait_for_timeout(60); await shot("ak_mid")
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); await pg.wait_for_timeout(500); await shot("ak_open")
        print("AK_OPEN_R", await pg.evaluate("document.querySelector('#fakeAk .ak-sw').className"))
        await swipe("#fakeAk .ak-tr", -80, nth=1); await pg.wait_for_timeout(500); await shot("ak_openL")
        print("AK_OPEN_L", await pg.evaluate("[...document.querySelectorAll('#fakeAk .ak-sw')].map(x=>x.className)"))
        await swipe("#fakeAk .ak-tr", 330, 12); await pg.wait_for_timeout(500); print("AK_FULL_NOAUTO", await pg.evaluate("__akLog"), await pg.evaluate("document.querySelector('#fakeAk .ak-sw').className"))
        print("ERRS", [e for e in errs if "404" not in e][:5])
        await b.close()
asyncio.run(main())
