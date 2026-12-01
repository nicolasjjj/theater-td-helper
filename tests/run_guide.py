"""圖文教學用的截圖：照工作流程拍（TD 一份、Crew 一份、日曆）"""
import asyncio, json, threading, http.server, functools, sys, pathlib, urllib.parse, os
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from fake_google import FakeGoogle, FakeCloud
from qn import new_case, ie, ie_combo
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT / "tests" / "guide"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8817), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{['tdh.tour','tdh.tour.find','tdh.tour.live','tdh.tour.close'].forEach(k=>localStorage.setItem(k,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://127.0.0.1:8817/"

async def persona(p, tag, role):
    fg = FakeGoogle(); fc = FakeCloud()
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3)
    await ctx.add_init_script(CLOCK); pg = await ctx.new_page()
    pg.on("pageerror", lambda e: print("PAGEERR", e))
    pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
    async def gapi(route):
        r = route.request; u = r.url
        if "/api/google/config" in u: return await route.fulfill(json={"clientId": "cid", "ready": True, "cloud": True})
        if "/api/google/token" in u: return await route.fulfill(json={"access_token": "at", "expires_in": 3600, "refresh_token": "rt", "email": "friend@gmail.com", "name": "劉冠佑", "picture": "", "session": "S1", "session_exp": 9e15, "uid": "u1", "scope": "openid https://www.googleapis.com/auth/drive.file"})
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
    async def shot(n, wait=600): await pg.wait_for_timeout(wait); await pg.screenshot(path=str(OUT / f"{n}.png")); print("shot", n)
    async def skip():
        for _ in range(5):
            if await pg.locator(".tdh-tour .tt-skip:visible").count(): await pg.click(".tdh-tour .tt-skip"); await pg.wait_for_timeout(400)
    await pg.goto(U); await pg.wait_for_timeout(1000); await pg.click("#tdhPickG"); await pg.wait_for_timeout(3500)
    await pg.fill("#tdhTd", "劉冠佑"); await pg.click('[data-who="crew"]' if role in ("Crew", "助理") else '[data-who="lead"]'); await pg.evaluate(f"document.querySelector('#tdhRole').value='{role}'"); await pg.click('.tdh-chips[data-for="tdhTeam"] button:has-text("舞台組")')
    if role == "Crew": await pg.fill("#tdhLead", "")
    await pg.click("#tdhSave"); await pg.wait_for_timeout(6000)
    # 教學圖用：把【測試】字樣拿掉、案名換成像樣的戲名、上個月和這週的戲先填好打卡
    await pg.evaluate("""(async()=>{const T=window.__tdh,st=T.store(),TAG='【測試】',f={cases:'案名',crew:'姓名',troupe:'劇團名稱'};
      const nm={'上個月的戲（已結束）':'海風','這週的戲（進場中）':'夜車','下個月的戲（還在找人）':'小島日記'};
      for(const k of Object.keys(f)){for(const r of await st.list(k,true)){const v=String(r[f[k]]||'');if(!v.startsWith(TAG))continue;let n=v.slice(TAG.length);if(k==='cases')n=nm[n]||n;const o={};o[f[k]]=n;if(k==='troupe'&&r['抬頭'])o['抬頭']=String(r['抬頭']).replace('（測試）','');if(k==='crew')o['備註']='';if(k==='cases'&&r['找我的人'])o['找我的人']='劉冠佑';await st.update(k,r.id,o);}}
      for(const r of await st.list('cases',true)){const ct=await st.getContent(r.id);if(!(ct.table||[]).some(q=>String(q[1]).includes(TAG)))continue;await st.update('cases',r.id,{'內容':{notes:ct.notes,table:ct.table.map(q=>[q[0],String(q[1]).split(TAG).join('')])}});}
      const md=(s)=>{const d=new Date(s+'T00:00:00');return (d.getMonth()+1)+'/'+d.getDate();};
      for(const r of await st.list('cases',true)){const d=r['進場日期'];if(!d||!['海風','夜車'].includes(r['案名']))continue;const L=[];
        if(r['裝車時間'])L.push(md(r['裝車時間'].start)+' 裝車 晚');
        for(let x=new Date(d.start+'T00:00:00'),i=0;x<=new Date((d.end||d.start)+'T00:00:00');x.setDate(x.getDate()+1),i++){const s=T.isoDay(x);if(r['案名']==='夜車'&&s>'2026-11-23')break;L.push(md(s)+' 進場 '+(i%3===2?'1000-2200':'0900-2200')+(i===1?' 晚1':''));}
        await st.update('cases',r.id,{'打卡':L.join(String.fromCharCode(10))});}
    })()""")
    await pg.evaluate("window.__tdh.refreshNow()"); await pg.wait_for_timeout(2500); await skip()
    menu = pg.locator(".tdh-menu:visible").first
    if tag == "td":
        await menu.click(); await pg.wait_for_timeout(700); await shot("td1_drawer")
        await pg.click('.tdh-drawer [data-new]'); await pg.wait_for_selector(".ie-ed.open #ie_v", timeout=8000)
        await pg.fill(".ie-ed.open #ie_v", "午後的信"); await shot("td1_new")
        await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await pg.locator('.kv.ie[data-ie="date"]').click(); await pg.wait_for_timeout(450); await pg.fill(".ie-ed.open #ie_s", "2026-12-10"); await pg.fill(".ie-ed.open #ie_e", "2026-12-13"); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await ie_combo(pg, "演出場館", "水源劇場")
        await ie_combo(pg, "劇團", "光點劇團")
        if not await pg.locator('.kv.ie[data-ie="load"]:visible').count(): await pg.locator(".mg-more summary").first.click(); await pg.wait_for_timeout(300)
        await pg.locator('.kv.ie[data-ie="load"]').click(); await pg.wait_for_timeout(450); await pg.fill(".ie-ed.open #ie_l", "2026-12-09"); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.getElementById('mgScroll').scrollTo(0,0)"); await shot("td1_board")
        await pg.locator('.kv.ie[data-ie="plan"]').click(); await pg.wait_for_timeout(450); await pg.fill(".ie-ed.open textarea, .ie-ed.open #ie_v", "全程1帶2，裝台+拆台1帶5"); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await pg.locator('.kv.ie:has(span:text-is("還缺"))').first.click(); await pg.wait_for_timeout(500)
        for t in ["全程缺2", "裝拆缺5"]:
            if await pg.locator(f'.ie-ed.open [data-tag="{t}"]').count(): await pg.click(f'.ie-ed.open [data-tag="{t}"]')
        await pg.evaluate("document.querySelector('.ie-ed.open').scrollIntoView({block:'center'})"); await shot("td1_need")
        await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await pg.click("#mgHBack"); await pg.wait_for_timeout(800)
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(3000); await skip(); await shot("td2_find")
        card = pg.locator('.card:has-text("午後的信")').first
        await card.click(position={"x": 200, "y": 30}); await pg.wait_for_timeout(600); await shot("td2_copy")
        await card.click(position={"x": 200, "y": 30}); await pg.wait_for_timeout(300)
        await card.locator(".bookBar").click(); await pg.wait_for_timeout(1500); await shot("td2_add")
        await pg.locator('.psheet .ask:has-text("王小明")').first.click(); await pg.wait_for_timeout(1200); await shot("td2_confirm")
        await pg.evaluate("[...document.querySelectorAll('.psheet button.primary')].find(x=>x.offsetParent).click()"); await pg.wait_for_timeout(2500)
        await pg.locator('.psheet .ask:has-text("陳阿美")').first.click(); await pg.wait_for_timeout(1000)
        await pg.evaluate("[...document.querySelectorAll('.psheet button.primary')].find(x=>x.offsetParent).click()"); await pg.wait_for_timeout(2500)
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelectorAll('.psheet,.sheet').forEach(()=>0)"); 
        await pg.goto(U); await pg.wait_for_timeout(3500); await skip()
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(2500)
        await pg.locator('.card:has-text("午後的信") .tblBtn').first.click(); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('#ctSec').scrollIntoView()"); await shot("td2_table")
        await pg.evaluate("document.querySelector('.mg-shots').scrollIntoView({block:'center'})"); await shot("td3_shots")
        await pg.click('[data-shot="crew"]'); await pg.wait_for_timeout(4500); await shot("td3_crewshot"); await pg.click("#shotLayer"); await pg.wait_for_timeout(500)
        await pg.click('[data-shot="tax"]'); await pg.wait_for_timeout(3000); await shot("td3_tax"); await pg.click("#shotLayer"); await pg.wait_for_timeout(500)
        await pg.click("#mgHBack"); await pg.wait_for_timeout(800)
        await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(3500); await skip()
        await pg.evaluate("(()=>{const d=document.querySelector('.day.today')||document.querySelector('.day');d&&d.scrollIntoView({block:'center'})})()"); await shot("td4_punch")
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(3500); await skip()
        await pg.evaluate("[...document.getElementById('caseSel').options].forEach(o=>{ if(o.text.includes('海風')){ const s=document.getElementById('caseSel'); s.value=o.value; s.dispatchEvent(new Event('change',{bubbles:true})); } })"); await pg.wait_for_timeout(2000)
        await pg.click('.pe [data-pe="tdRate"]'); await pg.wait_for_timeout(450); await pg.fill(".pe .ie-ed.open input", "1400"); await pg.click(".pe .ie-ed.open [data-ok]"); await pg.wait_for_timeout(1200)
        await pg.click('.pe [data-pe="rateAll"]'); await pg.wait_for_timeout(450); await pg.fill(".pe .ie-ed.open input", "900"); await pg.click(".pe .ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await shot("td5_rates")
        await pg.click('#punchView .ptabs [data-t="sheet"]'); await pg.wait_for_timeout(2500); await shot("td5_sheet")
        await pg.click('#punchView .ptabs [data-t="give"]'); await pg.wait_for_timeout(2500); await shot("td5_give")
        await pg.evaluate("window.__tdh.openSettings()"); await pg.wait_for_timeout(900); await pg.evaluate("document.getElementById('tdhCalOn').scrollIntoView({block:'center'})"); await shot("cal_settings")
    else:
        await menu.click(); await pg.wait_for_timeout(700)
        await pg.click('.tdh-drawer [data-new]'); await pg.wait_for_selector(".ie-ed.open #ie_v", timeout=8000)
        await pg.fill(".ie-ed.open #ie_v", "夏日音樂劇"); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await pg.locator('.kv.ie[data-ie="date"]').click(); await pg.wait_for_timeout(450); await pg.fill(".ie-ed.open #ie_s", "2026-12-05"); await pg.fill(".ie-ed.open #ie_e", "2026-12-07"); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await ie_combo(pg, "演出場館", "水源劇場")
        if not await pg.locator('.kv.ie[data-ie="lead"]:visible').count(): await pg.locator(".mg-more summary").first.click(); await pg.wait_for_timeout(300)
        await pg.locator('.kv.ie[data-ie="lead"]').click(); await pg.wait_for_timeout(450); await pg.fill(".ie-ed.open #ie_v", "劉冠佑"); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.getElementById('mgScroll').scrollTo(0,0)"); await shot("cr1_board")
        await pg.click("#mgHBack"); await pg.wait_for_timeout(800)
        await pg.click('.tdh-tabbar [data-t="live"]'); await pg.wait_for_timeout(3500); await skip()
        await pg.evaluate("(()=>{const d=document.querySelector('.day.today')||document.querySelector('.day');d&&d.scrollIntoView({block:'center'})})()"); await shot("cr2_punch")
        await pg.click('.tdh-tabbar [data-t="close"]'); await pg.wait_for_timeout(3500); await skip()
        await pg.evaluate("[...document.getElementById('caseSel').options].forEach(o=>{ if(o.text.includes('海風')){ const s=document.getElementById('caseSel'); s.value=o.value; s.dispatchEvent(new Event('change',{bubbles:true})); } })"); await pg.wait_for_timeout(2000)
        if await pg.locator("#tdRate").count(): await pg.fill("#tdRate", "900"); await pg.locator("#tdRate").dispatch_event("change"); await pg.wait_for_timeout(1500)
        await shot("cr3_mine")
        await pg.click(".sum.tap"); await pg.wait_for_timeout(1200); await shot("cr3_shot")
    await b.close()

async def main():
    async with async_playwright() as p:
        if os.environ.get("ONLY") != "crew": await persona(p, "td", "TD")
        if os.environ.get("ONLY") != "td": await persona(p, "crew", "Crew")
asyncio.run(main()); srv.shutdown()
