import urllib.parse
"""Google 模式：登入 → 自動建立資料試算表 → 管理畫面新增場館、人員、案子 → 主畫面看得到"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie, new_case
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8813), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.tour','1');localStorage.setItem('tdh.ph.me','1');['find','live','close','cases','board','close_sheet','close_give','close_exp'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://127.0.0.1:8813/"

async def main():
    fg = FakeGoogle(); fc = FakeCloud()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True)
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
        QR = "AB12345678115112012340000008C0000009700000000123456781234567890ABCDEFGHIJKLMNOPQRSTUVWX:**********:2:2:1:電工膠帶:1:50:束帶:1:47"
        async def extra(route):
            u = route.request.url
            if "jsqr" in u: return await route.fulfill(content_type="application/javascript", body="window.jsQR=function(d,w,h){return window.__qrOff?null:{data:" + json.dumps(QR) + ",binaryData:null}};")
            if "/api/receipt/check" in u: return await route.fulfill(json={"ok": True, "ai": True})
            if "/api/receipt" in u:
                b = json.loads(route.request.post_data); AI.append(b.get("qr"))
                if b.get("qr"): return await route.fulfill(json={"ok": True, "r": {"type": "電子發票證明聯", "vendor": "特力屋", "content": "電工膠帶、束帶"}})
                return await route.fulfill(json={"ok": True, "r": {"type": "收銀機發票", "date": "2026-11-18", "vendor": "全聯福利中心", "content": "礦泉水", "number": "CD87654321", "amount": 238, "note": ""}})
            if "/upload/drive" in u: return await route.fulfill(json={"id": "photo" + str(len(AI))})
        AI = []
        FORMS = {}
        async def forms_route(route):
            u = route.request.url
            if route.request.method == "POST":
                b = json.loads(route.request.post_data); FORMS[b["t"]["i"]] = b["t"]; return await route.fulfill(json={"ok": True, "t": b["t"]})
            fid = u.split("/api/forms/")[-1]
            if fid in FORMS: return await route.fulfill(json={"ok": True, "t": FORMS[fid]})
            return await route.fulfill(status=404, json={"ok": False})
        UPL = []
        async def upl(route):
            UPL.append(route.request.url); return await route.fulfill(json={"id": "up" + str(len(UPL))})
        for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**", "https://sheets.googleapis.com/**"]: await pg.route(pat, gapi)
        for pat in ["https://cdn.jsdelivr.net/**", "**/api/receipt**"]: await pg.route(pat, extra)
        await pg.route("**/api/forms**", forms_route); await pg.route("https://www.googleapis.com/upload/**", upl)
        async def shot(n): await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / f"{n}.png"))
        TPL = {"i": "1FAIpQLSdeJnF2EgwaHDbON5ULwID-XKuhwaqzUccGF6kIkHRpmXMxVw", "t": "玖喜一生 劇組人員 基本資料調查", "q": [["職稱", "short", 133809221, [], 1], ["真實姓名", "short", 552560826, [], 1], ["身分證字號", "short", 1136867256, [], 1], ["生日", "date", 759309818, [], 1], ["戶籍地址（請填身分證背面完整資訊）", "short", 2048114025, [], 1], ["通訊地址（與戶籍地址相同者可免填）", "short", 305478, [], 0], ["手機號碼", "short", 2021310504, [], 1], ["請上傳身分證正反面影本", "file", 719329974, [], 1], ["匯款帳戶：戶名", "short", 571432929, [], 1], ["匯款帳戶：銀行與分行資訊", "short", 1165200458, [], 1], ["匯款帳號", "short", 1560762724, [], 1], ["請上傳存摺封面影本", "file", 209662252, [], 1], ["飲食習慣", "check", 2040199516, ["不挑食", "喜歡吃很多肉", "素食：方便素", "素食：海鮮素", "素食：蛋奶素", "素食：五辛素", "素食：全素", "喜歡喝手搖", "喜歡喝咖啡", "只喜歡喝水", "喜歡吃甜食", "不吃炸物", "不吃澱粉", "不吃牛", "不吃海鮮", "不能吃辣", "喜歡吃辣"], 1], ["交通習慣", "check", 1934152920, ["開車", "騎摩托車", "大眾運輸"], 1], ["節目單：近年經歷", "para", 679078715, [], 0], ["節目單：感謝名單", "para", 1991996430, [], 0], ["節目單：請上傳想露出的照片", "file", 1707331443, [], 1], ["其他任何備註", "para", 1962907304, [], 0]]}
        ME = {"agreed": 1, "name": "李小華", "enName": "LI, HSIAO HUA", "phone": "0912345678", "email": "hua@example.com", "birthday": "1995-03-08", "idNo": "A123456789", "regAddr": "100台北市中正區重慶南路一段122號", "mailAddr": "", "accName": "李小華", "bankCode": "822", "bankName": "中國信託", "branch": "南京東路分行", "accNo": "123456789012", "diet": "蛋奶素", "noEat": ["牛", "辣"], "allergy": "花生", "benName": "李大華", "benRel": "父女", "benPhone": "0922333444", "transport": ["騎摩托車", "大眾運輸"], "bio": "劇場舞台監督，近年作品《午後的信》。"}
        await pg.goto(U + "?ui=D1"); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]'); await pg.evaluate("document.querySelector('#tdhRole').value='SM'")
        await pg.click("#tdhSave"); await pg.wait_for_timeout(7000)
        while await pg.locator(".tt-next").count(): await pg.click(".tt-next"); await pg.wait_for_timeout(500)
        await pg.click(".tdh-menu >> nth=0"); await pg.wait_for_timeout(600); await shot("pf_drawer")
        print("upcoming gone:", await pg.locator(".tdh-drawer #rcTog").count() == 0, "| me item gone:", await pg.locator(".tdh-drawer [data-me]").count() == 0)
        await pg.click('.tdh-drawer [data-fill]'); await pg.wait_for_timeout(800); await shot("fm_hub_empty")
        print("hub status:", await pg.inner_text("#fmMeRow b"))
        await pg.click('#fmMeRow'); await pg.wait_for_timeout(800); await shot("pf_intro")
        await pg.click(".me-ov [data-go]"); await pg.wait_for_timeout(600)
        await pg.click('.me-ov .kv.ie[data-ie="phone"]'); await pg.wait_for_timeout(400); await pg.fill(".me-ov .ie-ed.open [data-v]", "0912345678"); await pg.click(".me-ov .ie-ed.open [data-ok]"); await pg.wait_for_timeout(400)
        await pg.click('.me-ov .kv.ie[data-ie="noEat"]'); await pg.wait_for_timeout(400); await pg.click('.me-ov .ie-ed.open [data-o="牛"]'); await pg.click(".me-ov .ie-ed.open [data-ok]"); await pg.wait_for_timeout(400)
        print("me after UI", await pg.evaluate("localStorage.getItem('tdh.me')"))
        await pg.evaluate("(m)=>localStorage.setItem('tdh.me', JSON.stringify(m))", ME)
        await pg.click(".me-ov [data-close]"); await pg.wait_for_timeout(300)
        await pg.evaluate("window.__tdh.profile.open()"); await pg.wait_for_timeout(900); await shot("pf_card")
        await pg.evaluate("document.querySelector('.me-ov').scrollTop=1400"); await pg.wait_for_timeout(300); await shot("pf_card2")
        await pg.click(".me-ov [data-close]"); await pg.wait_for_timeout(1500)
        print("hub status after:", await pg.inner_text("#fmMeRow b")); await pg.click("#fmHow summary"); await pg.evaluate("document.getElementById('fmHow').scrollIntoView()"); await shot("fm_hub")
        await pg.click(".fm-ov [data-close]"); await pg.wait_for_timeout(300)
        await pg.goto(U + "/#ftpl=" + urllib.parse.quote(json.dumps(TPL, ensure_ascii=False))); await pg.wait_for_timeout(9000)
        while await pg.locator(".tt-next").count(): await pg.click(".tt-next"); await pg.wait_for_timeout(500)
        await pg.wait_for_timeout(2000); await shot("fm_got")
        print("case picker gone:", await pg.locator("#fmCase").count() == 0)
        await pg.evaluate("window.__shared=[]; navigator.share = (o)=>{window.__shared.push(o.text); return Promise.resolve()}; window.open=(u)=>{window.__opened=u}")
        await pg.click("#fmSend"); await pg.wait_for_timeout(300); print("crew msg:", await pg.evaluate("window.__shared[0]"))
        await pg.click("#fmMine"); await pg.wait_for_timeout(1500); await shot("fm_fill")
        await pg.evaluate("document.querySelector('.fm-ov').scrollTop=900"); await pg.wait_for_timeout(300); await shot("fm_fill2")
        await pg.click("#fmOpen"); await pg.wait_for_timeout(300)
        op = await pg.evaluate("window.__opened"); print("prefill:", urllib.parse.unquote(op or ""))
        await pg.click(".fm-ov [data-close]"); await pg.wait_for_timeout(300)
        await pg.click('.tdh-tabbar [data-t="cases"]'); await pg.wait_for_timeout(2500)
        await pg.locator('#mgBody [data-id]:has-text("勸世好姐妹")').first.click(); await pg.wait_for_timeout(2000)
        print("case section gone:", await pg.locator("#fmCaseSec").count() == 0)
        await pg.evaluate("window.__tdh.forms.hub()"); await pg.wait_for_timeout(800)
        await pg.fill("#fmHubLink", "https://docs.google.com/forms/d/e/" + TPL["i"] + "/viewform?usp=sf_link"); await pg.click("#fmHubGo"); await pg.wait_for_timeout(2500)
        print("hub fill opened:", await pg.locator(".fm-ov #fmOpen").count())
        await pg.click(".fm-ov >> nth=-1 >> [data-close]"); await pg.wait_for_timeout(300)
        await pg.evaluate("window.__tdh.forms.guide()"); await pg.wait_for_timeout(500); await shot("fm_guide")
        print("guide link:", await pg.locator('.fm-ov a.fm-go[href*="icloud.com/shortcuts"]').count())
        await pg.goto(U + "/?f=" + TPL["i"]); await pg.wait_for_timeout(9000); await shot("fm_crewlink")
        print("crew link opened fill:", await pg.locator(".fm-ov").count())
        print("errors:", errs[:10])
        await b.close()
asyncio.run(main())
srv.shutdown()
