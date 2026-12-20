import os
"""Google 模式：登入 → 自動建立資料試算表 → 管理畫面新增場館、人員、案子 → 主畫面看得到"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from qn import quick, ie, new_case
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "out"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8832), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.tour','1');['find','live','close','cases','board','close_sheet','close_give','close_exp','qhint'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://127.0.0.1:8832/"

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
            if "/api/receipt/check" in u: return await route.fulfill(json={"ok": not os.environ.get("LOCK"), "ai": True})
            if "/api/receipt" in u:
                b = json.loads(route.request.post_data); AI.append(b.get("mime"))
                if b.get("qr"): return await route.fulfill(json={"ok": True, "r": {"type": "電子發票證明聯", "vendor": "特力屋", "content": "電工膠帶、束帶"}})
                return await route.fulfill(json={"ok": True, "r": {"type": "收銀機發票", "date": "2026-11-18", "vendor": "全聯福利中心", "content": "礦泉水", "number": "CD87654321", "amount": 238, "note": ""}})
            if "/upload/drive" in u: return await route.fulfill(json={"id": "photo" + str(len(AI))})
        AI = []
        for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**", "https://sheets.googleapis.com/**"]: await pg.route(pat, gapi)
        for pat in ["https://cdn.jsdelivr.net/**", "**/api/receipt**", "https://www.googleapis.com/upload/**"]: await pg.route(pat, extra)
        async def shot(n): await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / f"{n}.png"))
        await pg.goto(U + "?ui=D1"); await pg.wait_for_timeout(800)
        await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
        await pg.fill("#tdhTd", "李小華"); await pg.click('[data-who="lead"]'); await pg.evaluate("document.querySelector('#tdhRole').value='SM'")
        await pg.click("#tdhSave"); await pg.wait_for_timeout(7000)
        while await pg.locator(".tt-next").count(): await pg.click(".tt-next"); await pg.wait_for_timeout(500)
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(3500)
        sel = "[...document.getElementById('caseSel').options].forEach(o=>{ if(o.text.includes('這週')){ const s=document.getElementById('caseSel'); s.value=o.value; s.dispatchEvent(new Event('change',{bubbles:true})); } })"
        await pg.evaluate(sel); await pg.wait_for_timeout(2000)
        print("tabs", await pg.evaluate("[...document.querySelectorAll('#punchView .ptabs button')].map(b=>b.textContent)"))
        import base64
        PDF = base64.urlsafe_b64encode(b"%PDF-1.4 fake").decode().rstrip("=")
        GM = []
        def part(name, aid): return {"filename": name, "mimeType": "application/pdf", "body": {"attachmentId": aid}}
        MSGS = {
          "m1": {"id": "m1", "internalDate": "1796000000000", "payload": {"headers": [{"name": "Subject", "value": "電子發票開立通知"}, {"name": "From", "value": "某某運輸 <a@b.com>"}], "parts": [part("1.銷貨明細_X.pdf", "a0"), part("2.發票證明聯_HY65748097_20261208105341896.pdf", "a1")]}},
          "m2": {"id": "m2", "internalDate": "1795000000000", "payload": {"headers": [{"name": "Subject", "value": "收據"}, {"name": "From", "value": "特力屋 <c@d.com>"}], "parts": [part("receipt_AB12345678.pdf", "a2")]}},
        }
        async def gm(route):
            u = route.request.url; GM.append(u.split("gmail/v1/users/me/")[1][:60])
            assert route.request.headers.get("authorization") == "Bearer at"
            if "/attachments/" in u: return await route.fulfill(json={"data": PDF})
            if u.split("?")[0].endswith("/messages"): return await route.fulfill(json={"messages": [{"id": "m1"}, {"id": "m2"}]})
            return await route.fulfill(json=MSGS[u.split("/messages/")[1].split("?")[0]])
        await pg.route("https://gmail.googleapis.com/**", gm)
        await pg.click('#punchView .ptabs button[data-t="exp"]'); await pg.wait_for_timeout(1500)
        # 1) 還沒授權：按下去會導去 Google，回來後因為沒勾 Gmail 顯示紅色提示
        await pg.click("#exMail"); await pg.wait_for_timeout(5000); await shot("gm_denied")
        print("denied toast:", await pg.evaluate("[...document.querySelectorAll('body > div')].map(d=>d.textContent).filter(t=>/Gmail/.test(t)).join('|')"))
        # 2) 授權後：搜尋、列出、匯入
        await pg.evaluate("window.__tdh.setCfg({gScope:'openid https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/gmail.readonly'})")
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(2500)
        await pg.evaluate(sel); await pg.wait_for_timeout(1500)
        await pg.click('#punchView .ptabs button[data-t="exp"]'); await pg.wait_for_timeout(1500)
        await pg.click("#exMail"); await pg.wait_for_timeout(2500); await shot("gm_list")
        print("rows", await pg.evaluate("[...document.querySelectorAll('.ex-gm .r')].map(r=>(r.querySelector('input').checked?'[x] ':'[ ] ')+r.querySelector('b').textContent).join(' || ')"))
        await pg.click("#gmOk"); await pg.wait_for_timeout(4000); await shot("gm_card")
        print("AI payloads", [(a) for a in AI]); print("gmail calls", GM)
        print("card", await pg.evaluate("[...document.querySelectorAll('.ex-card .kv.ie')].map(i=>i.dataset.ie+'='+i.querySelector('b').textContent).join(' | ')"))
        print("errors:", errs[:10])
        await b.close()
asyncio.run(main())
srv.shutdown()
