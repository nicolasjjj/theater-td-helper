"""新使用者會看到的每一個畫面（TD 一位、Crew 一位），存成 review/ 底下的截圖＋說明"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from fake_google import FakeGoogle, FakeCloud
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "review"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8815), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://127.0.0.1:8815/"
MANI = []

async def persona(p, tag, role, team, uid):
    fg = FakeGoogle(); fc = FakeCloud()
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    await ctx.add_init_script(CLOCK); pg = await ctx.new_page()
    pg.on("pageerror", lambda e: print("PAGEERR", e))
    pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
    async def gapi(route):
        r = route.request; u = r.url
        if "/api/google/config" in u: return await route.fulfill(json={"clientId": "cid", "ready": True, "cloud": True})
        if "/api/google/token" in u: return await route.fulfill(json={"access_token": "at", "expires_in": 3600, "refresh_token": "rt", "email": "friend@gmail.com", "name": "王小明", "picture": "", "session": "S1", "session_exp": 9e15, "uid": "u1"})
        if "/api/google/refresh" in u: return await route.fulfill(json={"access_token": "at", "expires_in": 3600, "session": "S1", "session_exp": 9e15, "uid": "u1"})
        if "accounts.google.com" in u:
            st = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)["state"][0]
            return await route.fulfill(status=302, headers={"Location": U + "?code=abc&state=" + st})
        if "/api/data" in u:
            st, js = fc.handle(r.method, u, json.loads(r.post_data) if r.post_data else None, r.headers.get("authorization"))
            return await route.fulfill(status=st, json=js)
        st, js = fg.handle(r.method, u, json.loads(r.post_data) if r.post_data else None)
        await route.fulfill(status=st, json=js)
    for pat in ["**/api/data**", "**/api/google/**", "https://accounts.google.com/**", "https://www.googleapis.com/**"]: await pg.route(pat, gapi)
    n = [0]
    async def shot(section, cap=None, wait=500):
        await pg.wait_for_timeout(wait); n[0] += 1; f = f"{tag}_{n[0]:02d}.png"
        await pg.screenshot(path=str(OUT / f))
        if cap is None:
            cap = await pg.evaluate("(()=>{const c=document.querySelector('.tdh-tour .tt-card');return c?(c.querySelector('h2').textContent+'｜'+c.querySelector('p').textContent):''})()")
        MANI.append({"who": tag, "section": section, "file": f, "cap": cap})
    async def tour(section, maxn=12):
        for _ in range(maxn):
            if not await pg.locator(".tdh-tour .tt-next:visible").count(): break
            await shot(section, wait=700)
            await pg.click(".tdh-tour .tt-next"); await pg.wait_for_timeout(600)
    await pg.goto(U); await pg.wait_for_timeout(1200)
    await shot("1 第一次打開", "打開連結看到的第一個畫面。按「登入 Google 帳號」會跳到 Google 的登入頁（Google 自己的畫面，這裡拍不到）。")
    await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
    await shot("2 登入後：你是誰", "Google 登入回來後，先連上劇場幫幫雲端（第一次會自動放進 35 個常用場館），接著填名字、職稱、組別。")
    await pg.fill("#tdhTd", "王小明"); await pg.click('[data-who="crew"]' if role in ("Crew", "助理") else '[data-who="lead"]'); await pg.evaluate(f"document.querySelector('#tdhRole').value='{role}'")
    if team and await pg.query_selector('.tdh-chips[data-for="tdhTeam"]'): await pg.click(f'.tdh-chips[data-for="tdhTeam"] button:has-text("{team}")')
    await pg.wait_for_timeout(300); await shot("2 登入後：你是誰", f"選了職稱「{role}」" + (f"、組別「{team}」" if team else "") + "後的樣子，按「開始使用」。")
    await pg.click("#tdhSave"); await pg.wait_for_timeout(3500)
    await tour("3 主畫面教學")
    if await pg.locator(".tdh-tour").count() and await pg.locator(".tdh-tour .tt-next:visible").count(): await pg.click(".tdh-tour .tt-next")
    await pg.wait_for_timeout(3000)
    await shot("4 教學結束後", "主教學結束後的畫面。")
    await tour("4 教學結束後")
    for t, sec in (("find", "5 找人"), ("live", "6 打卡"), ("close", "7 結案")):
        if await pg.locator(f'.tdh-tabbar [data-t="{t}"]').count():
            await pg.click(f'.tdh-tabbar [data-t="{t}"]'); await pg.wait_for_timeout(3500)
            await tour(sec)
            await shot(sec, "教學結束後的樣子。")
    await pg.locator(".tdh-menu:visible").first.click(); await pg.wait_for_timeout(700)
    await shot("8 左邊選單", "點左上角 ☰ 打開的選單。")
    await pg.click('.tdh-drawer [data-v="cases"]'); await pg.wait_for_timeout(2000)
    await shot("9 我的案子", "我的案子（預設清單）。上面可以切換清單、月份、還缺人、已結束。")
    await pg.locator(".mg-it:visible").first.click(); await pg.wait_for_timeout(2000)
    await shot("10 案子看板", "點進一個案子：看板，點任何一列就能改。")
    for k in range(4):
        await pg.evaluate("document.getElementById('mgScroll').scrollBy(0, 640)"); await pg.wait_for_timeout(300)
        await shot("10 案子看板", "案子看板（往下捲）。")
    await pg.click("#mgHBack"); await pg.wait_for_timeout(800)
    for v, nm in ((("crew", "Crew 名單"), ("venue", "場館"), ("troupe", "劇團")) if tag == "TD" else ()):
        await pg.evaluate(f"window.__tdh.showTab && window.__tdh.showTab('{v}')"); await pg.wait_for_timeout(1500)
        await shot("11 資料庫", f"資料庫：{nm}。")
    await pg.evaluate("window.__tdh.openSettings()"); await pg.wait_for_timeout(1000)
    await shot("12 設定", "設定（從左邊選單最下面的 ⚙ 進來）。")
    for k in range(4):
        moved = await pg.evaluate("(()=>{const o=document.querySelector('.tdh-ov');if(!o)return false;const y=o.scrollTop;o.scrollBy(0,700);return o.scrollTop!==y})()")
        if not moved: break
        await shot("12 設定", "設定（往下捲）。")
    print(tag, "RECS", {k: sum(1 for v in fc.recs.get("u1", {}).values() if v["kind"] == k) for k in ["cases", "crew", "venue", "troupe"]})
    await b.close()

async def main():
    async with async_playwright() as p:
        import os
        if not os.environ.get("ONLY_CREW"): await persona(p, "TD", "TD", "舞台組", "u1")
        await persona(p, "Crew", "Crew", "舞台組", "u2")
    (OUT / "manifest.json").write_text(json.dumps(MANI, ensure_ascii=False, indent=1))
    print("SHOTS", len(MANI))
asyncio.run(main()); srv.shutdown()
