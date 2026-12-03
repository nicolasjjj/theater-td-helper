"""代班：每一天另外指定、某天代班還沒找到；還缺標籤照新規則重算；便當不算裝車卸車。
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
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8804), functools.partial(Q, directory=str(ROOT / "dist")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "try{localStorage.setItem('tdh.tour','1');localStorage.setItem('tdh.seeded','1');['find','live','close','news','cases','board','close_sheet','close_give','close_exp'].forEach(v=>localStorage.setItem('tdh.tour.'+v,'1'))}catch(e){};(()=>{const R=Date,T=new R(2026,10,24,15,0).getTime();window.Date=class extends R{constructor(...a){a.length?super(...a):super(T)} static now(){return T}};})();"
U = "http://theater-helper.localhost:8804/"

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
        cid = await pg.evaluate("""() => window.__tdh.store().create('cases', {
            '案名': '我的當兵生活怎麼男上加男', '職位': '負責人', '進場日期': { start: '2027-03-01', end: '2027-03-02' }, '裝車時間': { start: '2027-02-28' },
            '人力分配': '全程1帶2 / 裝1天早午段+拆台1帶8', '需要人數': JSON.stringify({ '全程': 2, '裝台': 6, '拆台': 6, '裝車': 3, '卸車': 8 }),
            'Crew 狀態': ['裝台缺4', '拆台缺2', '卸車缺3'], 'Crew 時段': JSON.stringify({ '小丙': { '3/1': '早午' } }),
            '我的出席': JSON.stringify({ off: ['裝車', '3/1', '3/2', '拆台', '卸車'], sub: '陳賢達' }) },
          { notes: [], table: [['裝車 2/28 (日)', '阿明、阿華、阿強'], ['3/1 (一)', '全一、全二、小甲、小乙、小丙、小丁'], ['3/2 (二)', '全一、全二'], ['3/2 (二) 拆台', '全一、全二、拆一、拆二、拆三、拆四'], ['卸車', '']] })""")
        await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid); await pg.wait_for_timeout(3000)
        await pg.evaluate("document.querySelector('#ctSec') && document.querySelector('#ctSec').scrollIntoView()"); await shot("1_before")
        # 還缺標籤：存著的是舊的「裝台缺4」→ 打開看板時照現在規則重算
        tags = await pg.evaluate("[...document.querySelectorAll('.mg-tag.on')].map(x=>x.textContent)"); print("TAGS", tags)
        await pg.wait_for_timeout(1500)
        st = await pg.evaluate("(id) => window.__tdh.store().list('cases').then(rs => rs.find(r => r.id === id)['Crew 狀態'])", cid); print("SAVED", st)
        assert "裝台缺4" not in st and "裝拆缺2" in st, st
        # 我自己（2026-12-03 新版）：每一列選「我／排好的人當代班／代班還沒找到／不在」
        await pg.locator(".mg-ct [data-me]").nth(0).click(); await pg.wait_for_timeout(600)
        days_ = await pg.evaluate("[...document.querySelectorAll('.pk-day')].map(d=>d.querySelector('b').textContent+'='+[...d.querySelectorAll('.pk-c')].map(c=>(c.classList.contains('on')?'*':'')+c.textContent).join('/'))"); print("PKDAYS", days_)
        await pg.locator(".pk-day").nth(0).locator('.pk-c[data-v="@tbd"]').click(); await pg.wait_for_timeout(200)
        await pg.locator(".pk-day").nth(1).locator('.pk-c[data-v="全一"]').click(); await pg.wait_for_timeout(200)
        await shot("2_picker"); await pg.click("#meOk"); await pg.wait_for_timeout(3000)
        att = await pg.evaluate("(id) => window.__tdh.store().list('cases').then(rs => JSON.parse(rs.find(r => r.id === id)['我的出席']))", cid); print("ATT", att)
        assert att["subs"].get("裝車") == "" and att["subs"].get("3/1") == "全一"
        chips = await pg.evaluate("[...document.querySelectorAll('.mg-ct [data-me]')].map(x=>x.textContent)"); print("CHIPS", chips)
        assert "還沒找到" in chips[0] and "全一" in chips[1]
        await pg.evaluate("document.querySelector('#ctSec').scrollIntoView()"); await shot("3_table")
        await pg.click('[data-shot="crew"]'); await pg.wait_for_timeout(4000); await shot("4_shot")
        rows = await pg.evaluate("[...document.querySelectorAll('#shotLayer .shot-tb tr')].map(r=>[...r.cells].map(c=>c.textContent.trim()).join('|'))"); print("SHOT", rows)
        sh = await pg.inner_text("#shotLayer"); assert "O＝還沒找到" in sh
        load = [r for r in rows if "裝車" in r][0]; assert load.split("|")[1].startswith("O"), load
        await pg.click("#shotLayer"); await pg.wait_for_timeout(400)
        await pg.evaluate("window.__tdh.showTab('cases')"); await pg.wait_for_timeout(2500); await shot("5_list")
        tg = await pg.evaluate("[...document.querySelectorAll('.tg.nd')].map(x=>x.className+'|'+getComputedStyle(x).backgroundColor+'|'+getComputedStyle(x).color)"); print("LISTTAGS", tg); assert len(tg) > 0
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(3500); await shot("7_find")
        ac = await pg.evaluate("(()=>{const c=document.querySelector('#list .card'),a=c.querySelector('.tblBtn').getBoundingClientRect(),m=c.querySelector('.meta').getBoundingClientRect(),k=c.querySelector('.cact').getBoundingClientRect();return [Math.round(a.top+a.height/2),Math.round((m.top+k.bottom)/2)]})()"); print("ARROWC", ac); assert abs(ac[0]-ac[1]) <= 4
        cb = await pg.inner_text("#copy"); print("COPYBTN0", cb); assert cb == "先勾選案子"
        await pg.locator("#list .card").first.click(); await pg.wait_for_timeout(400); await shot("7b_find_sel")
        cb = await pg.inner_text("#copy"); print("COPYBTN1", cb); assert cb == "複製 1 則訊息"
        cl = await pg.evaluate("[getComputedStyle(document.getElementById('clear')).display, getComputedStyle(document.getElementById('all')).display, document.getElementById('clear').textContent]"); print("CLEARBTN", cl); assert cl[0] != "none" and cl[1] == "none"
        await pg.locator("#list .card").first.click(); await pg.wait_for_timeout(300)
        await pg.evaluate("window.__tdh.runTour('find', null, true)"); await pg.wait_for_timeout(800)
        for _ in range(6):
            if await pg.locator(".tt-chat").count(): break
            await pg.click(".tt-next"); await pg.wait_for_timeout(600)
        await pg.wait_for_timeout(900); await shot("7c_find_tour_chat"); print("CHAT", (await pg.inner_text(".tt-chat")).replace("\n"," / ")[:120]); assert await pg.locator(".tt-chat").count() == 1
        await pg.click(".tt-next"); await pg.wait_for_timeout(700); await shot("7d_tour_akrow"); print("AKROW", await pg.inner_text(".tdh-tour h2"))
        await pg.click(".tt-next"); await pg.wait_for_timeout(900); await shot("7e_tour_akpick"); print("AKPICK", await pg.locator(".tt-ak-cs").count())
        await pg.click(".tt-next"); await pg.wait_for_timeout(1800); await shot("7f_tour_aktrack"); print("AKTRACK", await pg.locator(".tt-ak-r").count())
        await pg.click(".tt-next"); await pg.wait_for_timeout(900); await shot("7g_tour_dot"); print("DOTSTEP", await pg.inner_text(".tdh-tour h2"))
        await pg.click(".tt-next"); await pg.wait_for_timeout(500)
        hid = await pg.evaluate("[getComputedStyle(document.getElementById('fresh')).display, document.querySelector('.fsort') ? getComputedStyle(document.querySelector('.fsort')).display : 'none']"); print("FINDHIDE", hid); assert hid == ["none", "none"]
        ft = await pg.evaluate("[...document.querySelectorAll('#list .tag')].map(x=>x.textContent+'|'+getComputedStyle(x).backgroundColor)"); print("FINDTAGS", ft); assert len(ft) > 0, ft
        # 問人視窗：上面有一條槓槓，拉住往下滑就收起
        await pg.evaluate("(id) => window.__tdh.asks.pick([id])", cid); await pg.wait_for_timeout(900)
        assert await pg.locator(".ak-ov .ak-grab").count() == 1; await shot("7g_sheet_grab")
        r = await pg.evaluate("""async () => { const sh = document.querySelector('.ak-sh'), g = sh.querySelector('.ak-grab'), b = g.getBoundingClientRect();
          const tc = (y) => new Touch({ identifier: 1, target: g, clientX: b.left + 10, clientY: y });
          const fire = (type, y) => g.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [tc(y)], changedTouches: [tc(y)] }));
          fire('touchstart', b.top); for (let i = 1; i <= 8; i++) { fire('touchmove', b.top + i * 25); await new Promise(r => setTimeout(r, 30)); } fire('touchend', b.top + 200);
          await new Promise(r => setTimeout(r, 600)); return !!document.querySelector('.ak-ov'); }""")
        print("SHEET_AFTER_DRAG", r); assert r is False
        # 有人超過 2 天沒回 → 找人 icon 紅點
        d0 = await pg.evaluate("!!document.querySelector('.tdh-tabbar [data-t=\"find\"] .ak-dot:not([hidden])')"); print("DOT_BEFORE", d0)
        await pg.evaluate("(id) => window.__tdh.store().create('crew', { '姓名': '慢回小王' }).then(p => { return window.__tdh.store().update('cases', id, { '問人紀錄': JSON.stringify({ [p.id || p]: { st: 'ask', at: '2026-11-20' } }) }); })", cid)
        await pg.evaluate("window.__tdh.asks.decorate()"); await pg.wait_for_timeout(2500)
        d1 = await pg.evaluate("!!document.querySelector('.tdh-tabbar [data-t=\"find\"] .ak-dot:not([hidden])')"); print("DOT_AFTER", d1); assert d1
        await shot("7h_dot")
        await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid); await pg.wait_for_timeout(2500)
        await pg.evaluate("[...document.querySelectorAll('.mg-h')].find(h=>h.textContent.includes('人力需求')).scrollIntoView()"); await shot("8_board_need")
        bt = await pg.evaluate("[...document.querySelectorAll('#mgBody .tg.nd')].map(x=>x.textContent+'|'+getComputedStyle(x).backgroundColor)"); print("BOARDTAGS", bt)
        nb = await pg.inner_text('.kv.ie[data-ie="need"] > b'); print("NEEDROW", nb.replace("\n"," / ")); assert "3/1 這天有部分時段" in nb
        # 2026-12-03：沒有按類型設定了，舊的案子打開就換成按天
        await pg.locator('.kv.ie[data-ie="need"]').click(); await pg.wait_for_timeout(600)
        assert await pg.locator(".nd-mode").count() == 0 and await pg.locator(".nd-day").count() > 0
        await shot("9_need_live"); await pg.wait_for_timeout(1500)
        await pg.locator('.nd-box[data-sk="裝車"]').click(); await pg.wait_for_timeout(2500); await shot("10_skip_load")
        assert await pg.locator('.nd-row.off .nd-box[data-sk="裝車"]').count() == 1
        await pg.locator('.nd-box[data-sk="裝車"]').click(); await pg.wait_for_timeout(600)   # 勾回來人數還在
        kept = await pg.evaluate("[...document.querySelectorAll('.nd-day')].find(r=>r.querySelector('.nd-box[data-sk=\"裝車\"]')).querySelector('.nd-st b').textContent"); print("KEPT", kept); assert not kept.startswith("0"), kept
        await pg.locator('.nd-box[data-sk="裝車"]').click(); await pg.wait_for_timeout(2500)
        await pg.locator('.kv.ie[data-ie="need"]').click(); await pg.wait_for_timeout(3500)
        rows1 = await pg.evaluate("[...document.querySelectorAll('.mg-ct td.d')].map(x=>x.textContent)"); print("ROWS_SKIP", rows1); assert not any("裝車" in x for x in rows1)
        cs = await pg.evaluate("(id) => window.__tdh.store().list('cases').then(rs => { const r = rs.find(r => r.id === id); return [r['需要人數'], r['我的出席']]; })", cid); print("SKIPSAVED", cs); assert '"skip":["裝車"]' in cs[0] and '"mode":"day"' in cs[0]
        await pg.locator('.kv.ie[data-ie="need"]').click(); await pg.wait_for_timeout(600)
        await pg.locator('.nd-box[data-sk="裝車"]').click(); await pg.wait_for_timeout(400)
        await pg.locator('.kv.ie[data-ie="need"]').click(); await pg.wait_for_timeout(3500)
        rows2 = await pg.evaluate("[...document.querySelectorAll('.mg-ct td.d')].map(x=>x.textContent)"); print("ROWS_BACK", rows2); assert "裝車" in rows2[0]
        await pg.evaluate("window.__tdh.showTab('cases')"); await pg.wait_for_timeout(2000)
        await pg.emulate_media(color_scheme="dark"); await pg.wait_for_timeout(500); await shot("6_list_dark")
        # 不缺人 → 自動「全部找齊」
        await pg.evaluate("(id) => window.__tdh.store().update('cases', id, { '需要人數': JSON.stringify({ '全程': 1, '裝台': 0, '拆台': 0, '裝車': 0, '卸車': 0 }), 'Crew 狀態': [] })", cid)
        await pg.reload(); await pg.wait_for_timeout(3500)
        await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid); await pg.wait_for_timeout(3000)
        st = await pg.evaluate("(id) => window.__tdh.store().list('cases').then(rs => rs.find(r => r.id === id)['Crew 狀態'])", cid); print("DONE_ST", st); assert "全部完成" in st
        nb = await pg.inner_text('.kv.ie[data-ie="need"] > b'); print("DONE_ROW", nb); assert "全部找齊" in nb
        await pg.evaluate("window.__tdh.showTab('cases')"); await pg.wait_for_timeout(2500); await shot("11_list_done")
        lt = await pg.evaluate("[...document.querySelectorAll('.tg.nd')].map(x=>x.className+'|'+x.textContent)"); print("LIST_DONE", lt); assert any("c-done" in x for x in lt)
        r2 = await pg.evaluate("""() => { const T = window.__tdh; const rows=[{a:'裝車 2/28 (日)',b:'陳賢達'},{a:'3/1 (一)',b:'陳賢達'}]; const att={off:['3/1'],sub:'陳賢達',subs:{}}; const byKey={}; att.off.forEach(k=>{const s=T.subAt(att,k); if(s&&s.name) byKey[k]=[s.name];}); return T.needCalc({'全程':0,'裝車':1}, rows, {}, '', {all:['李小華'], byKey}).short; }""")
        print("SUBEXCL", r2); assert r2["裝車"] == 0
        # 2026-12-02：按天設定（正式演出的例子）
        cid2 = await pg.evaluate("""() => window.__tdh.store().create('cases', {
            '案名': '太陽依舊升起_正式演出', '職位': '負責人', '進場日期': { start: '2027-03-05', end: '2027-03-08' }, '裝車時間': { start: '2027-03-04' },
            'Crew 時段': JSON.stringify({ '戊': { '3/5': '早午' }, '己': { '3/5': '早午' }, '庚': { '3/5': '早午' } }) },
          { notes: [], table: [['裝車 3/4 (四)', '甲'], ['3/5 (五)', 'A、B、C、D、戊、己、庚'], ['3/6 (六)', 'A、B'], ['3/7 (日)', 'A、B'], ['3/8 (一)', 'A、B'], ['3/8 (一) 拆台', 'A、B、C'], ['卸車', '']] })""")
        await pg.reload(); await pg.wait_for_timeout(3500)
        await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid2); await pg.wait_for_timeout(3000)
        await pg.locator('.kv.ie[data-ie="need"]').click(); await pg.wait_for_timeout(700)
        assert await pg.locator(".nd-mode").count() == 0
        labs = await pg.evaluate("[...document.querySelectorAll('.nd-day .nd-dk')].map(x=>x.textContent)"); print("DAYROWS", labs)
        async def plus(i, n, sel=".nd-day"):
            for _ in range(n): await pg.locator(f"{sel} .nd-st").nth(i).locator('[data-d="1"]').click(); await pg.wait_for_timeout(60)
        # 裝車 1；3/5 分三段 早8 午8 晚4；中間 2；拆台 8
        await plus(0, 1)
        await plus(1, 8)   # 3/5 第一天 8 人
        await pg.locator('.nd-segt[data-to="seg"]').nth(0).click(); await pg.wait_for_timeout(300)
        # 早午晚各自調：晚段減到 4；上面的人數三段一起加減
        for _ in range(4): await pg.locator('.nd-sgn[data-s="晚"] [data-d="-1"]').click(); await pg.wait_for_timeout(80)
        assert await pg.locator(".nd-segd .nd-st").count() == 0   # 分段時沒有大按鈕
        ev = await pg.evaluate("[...document.querySelectorAll('.nd-sgn b')].map(b=>b.textContent).join(',')"); print("SEGS", ev); assert ev == "8,8,4", ev
        await pg.wait_for_timeout(300); await shot("12a_evening")
        await pg.wait_for_timeout(300); labs = await pg.evaluate("[...document.querySelectorAll('.nd-day .nd-dk')].map(x=>x.textContent)"); print("DAYROWS2", labs)
        await plus(1, 2); await plus(2, 2)   # 3/6、3/7 每天分開列
        await plus(3, 2)   # 3/8 最後一天演出
        await plus(4, 8)   # 拆台
        # 「1帶N」點一下 → 「留N人」（那天你不在），Call Time 你那格標不在
        y = pg.locator('.nd-day:not(.nd-segd) button.nd-y[data-td]').nth(0); t0 = await y.inner_text(); await y.click(); await pg.wait_for_timeout(1500); t1 = await pg.locator('.nd-day:not(.nd-segd) button.nd-y[data-td]').nth(0).inner_text(); print("TDTOGGLE", t0, "->", t1); assert t0.startswith("1帶") and t1.startswith("留")
        att = await pg.evaluate("(id) => window.__tdh.store().list('cases').then(rs => rs.find(r => r.id === id)['我的出席'])", cid2); print("ATT", att); assert '"off"' in att
        await pg.locator('.nd-day:not(.nd-segd) button.nd-y[data-td]').nth(0).click(); await pg.wait_for_timeout(1500)
        await pg.wait_for_timeout(400); await shot("12_daymode")
        nb = await pg.inner_text('.kv.ie[data-ie="need"] > b'); print("DAYTAGS", nb.replace("\n"," / "))
        assert "裝台缺1" in nb and "拆台缺5" in nb and "演出" not in nb, nb
        # 每天都缺 2、裝台兩天和拆台多缺 2 → 全程缺2、裝拆缺2（卸車算全程那批人）
        tg = await pg.evaluate("""() => { const T = window.__tdh, rows = [['裝車 11/29 (日)','甲'],['11/30 (一)','甲'],['12/1 (二)','甲'],['12/2 (三)','甲'],['12/3 (四)','甲'],['12/6 (日)','甲'],['12/6 (日) 拆台','甲'],['卸車','甲']].map(([a,b])=>({a,b}));
          const need = { mode: 'day', days: { '裝車': 5, '11/30': 5, '12/1': 5, '12/2': 3, '12/3': 3, '12/6': 3, '拆台': 5, '卸車': 3 } };
          const c = T.needCalc(need, rows, {}, '', null); return T.needTags([], c.short, need).join(' '); }""")
        print("FULLGAP", tg); assert tg == "全程缺2 裝拆缺2 裝車缺4", tg
        tg2 = await pg.evaluate("""() => { const T = window.__tdh, rows = [['11/30 (一)','甲'],['12/1 (二)','甲'],['12/2 (三)','甲'],['12/3 (四)','甲'],['12/3 (四) 拆台','甲']].map(([a,b])=>({a,b}));
          const need = { mode: 'day', days: { '11/30': 2, '12/1': 2, '12/2': 3, '12/3': 2, '拆台': 2 } };
          const c = T.needCalc(need, rows, {}, '', null); return T.needTags([], c.short, need).join(' '); }""")
        print("SHOWGAP", tg2); assert tg2 == "全程缺2", tg2   # 2,2,3,2：最少是 2，第一天就是最少 → 都算演出（全程）
        tg3 = await pg.evaluate("""() => { const T = window.__tdh, rows = ['3/1 (一)','3/2 (二)','3/3 (三)','3/4 (四)','3/5 (五)'].map(a=>({a,b:'甲'}));
          const need = { mode: 'day', days: { '3/1': 7, '3/2': 5, '3/3': 3, '3/4': 4, '3/5': 3 } };
          const c = T.needCalc(need, rows, {}, '', null); return c.dayRows.map(x => x && x.kind).join(','); }""")
        print("KINDS", tg3); assert tg3 == "裝台,裝台,演出,演出,演出", tg3   # 裝台一天比一天少；演出最少，中間多一個也還是演出
        tg4 = await pg.evaluate("""() => { const T = window.__tdh, rows = ['3/1 (一)','3/2 (二)','3/3 (三)','3/4 (四)'].map(a=>({a,b:'甲'}));
          const c = T.needCalc({ mode: 'day', days: { '3/1': 3, '3/2': 3, '3/3': 3, '3/4': 3 } }, rows, {}, '', null); return c.dayRows.map(x => x && x.kind).join(','); }""")
        print("KINDS_EQ", tg4); assert tg4 == "裝台,裝台,演出,演出", tg4
        tg5 = await pg.evaluate("""() => { const T = window.__tdh, K = (labs, days) => { const rows = labs.map(a => ({ a, b: '甲' })); const c = T.needCalc({ mode: 'day', days }, rows, {}, '', null); return c.dayRows.map(x => x && x.kind).join(','); };
          const r1 = T.callRows('2027-03-01', '2027-03-08', null, [], ['2027-03-04','2027-03-05','2027-03-06','2027-03-07']).map(x => x[0]);
          return [r1.join('|'), K(r1, { '3/1': 4, '3/2': 4, '3/3': 2, '拆台': 4 }),
            K(['3/1 (一)','3/2 (二)','3/3 (三)','3/4 (四)','3/11 (四)','3/12 (五)','3/12 (五) 拆台'], { '3/1': 4, '3/2': 2, '3/3': 2, '3/4': 2, '3/11': 3, '3/12': 2, '拆台': 4 })]; }""")
        print("KINDS_GAP", tg5); assert tg5[0] == "3/1 (一)|3/2 (二)|3/3 (三)|3/8 (一) 拆台" and tg5[1] == "裝台,裝台,裝台,拆台" and tg5[2] == "裝台,演出,演出,演出,演出,演出,拆台", tg5
        tg5 = await pg.evaluate("""() => { const T = window.__tdh, mk = (ls, days) => T.needCalc({ mode: 'day', days }, ls.map(a=>({a,b:'甲'})), {}, '', null).dayRows.map(x => x && x.kind).join(',');
          const rs1 = T.callRows('2027-03-01', '2027-03-08', null, [], ['2027-03-04','2027-03-05','2027-03-06','2027-03-07']).map(r => r[0]);
          return [rs1.join('|'), mk(rs1, { '3/1': 4, '3/2': 4, '3/3': 2, '拆台': 4 }),
            mk(['3/1 (一)','3/2 (二)','3/3 (三)','3/7 (日)','3/8 (一)','3/8 (一) 拆台'], { '3/1': 4, '3/2': 4, '3/3': 3, '3/7': 2, '3/8': 2, '拆台': 4 })]; }""")
        print("GAPKINDS", tg5); assert tg5[0] == "3/1 (一)|3/2 (二)|3/3 (三)|3/8 (一) 拆台" and tg5[1] == "裝台,裝台,裝台,拆台" and tg5[2] == "裝台,裝台,演出,演出,演出,拆台", tg5
        await pg.locator('.kv.ie[data-ie="need"]').click(); await pg.wait_for_timeout(3000)
        sv = await pg.evaluate("(id) => window.__tdh.store().list('cases').then(rs => { const r = rs.find(r => r.id === id); return [r['需要人數'], r['Crew 狀態']]; })", cid2); print("DAYSAVED", sv)
        assert '"mode":"day"' in sv[0] and '"3/5":{"早":8,"午":8,"晚":4}' in sv[0]
        await pg.evaluate("document.querySelector('#ctSec').scrollIntoView()"); await shot("13_day_table")
        # 找人訊息：照還缺哪幾天、哪幾段寫
        await pg.click('.tdh-tabbar [data-t="find"]'); await pg.wait_for_timeout(3500)
        msgs = await pg.evaluate("[...document.querySelectorAll('#list .card pre')].map(p=>p.textContent).filter(t=>/太陽/.test(t))"); print("FINDMSG", msgs)
        assert msgs and "3/5(五)早午兩段" in msgs[0] and "3/8(一)拆台" in msgs[0], msgs
        await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid2); await pg.wait_for_timeout(3000)
        # 裝車按「不用」再按回「要」：那一列要回來
        await pg.locator('.kv.ie[data-ie="need"]').click(); await pg.wait_for_timeout(700)
        await pg.locator('.nd-tg[data-sk="裝車"]').first.click(); await pg.wait_for_timeout(2500)
        await pg.locator('.nd-tg[data-sk="裝車"]').first.click(); await pg.wait_for_timeout(1500)
        l0 = await pg.evaluate("[...document.querySelectorAll('.nd-day .nd-dk')].map(x=>x.textContent)"); print("LOADBACK", l0); assert l0 and l0[0].startswith("裝車"), l0
        await pg.locator('.kv.ie[data-ie="need"]').click(); await pg.wait_for_timeout(2500)
        t0 = await pg.evaluate("[...document.querySelectorAll('.mg-ct tr td.d')].map(t=>t.textContent)"); print("LOADBACK_CT", t0); assert "3/4 (四) 裝車" in t0, t0
        # 人力需求裡「不用裝車」→ 再勾提早裝車，表格要出現裝車
        await pg.evaluate("(id) => window.__tdh.store().list('cases').then(rs => { const r = rs.find(x => x.id === id); const n = JSON.parse(r['需要人數']); n.skip = ['裝車']; return window.__tdh.store().update('cases', id, { '需要人數': JSON.stringify(n), '裝車時間': null }); })", cid2)
        await pg.reload(); await pg.wait_for_timeout(3500); await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid2); await pg.wait_for_timeout(3000)
        await pg.locator('.kv.ie[data-ie="load"]').click(); await pg.wait_for_timeout(3500)
        tl = await pg.evaluate("[...document.querySelectorAll('.mg-ct td.d')].map(t=>t.textContent)"); print("LOAD_UNSKIP", tl); assert tl[0].endswith("裝車"), tl
        # 前一天裝車：勾選，日期自己算
        ck = lambda: pg.evaluate("document.querySelector('.kv.ie[data-ie=\"load\"] .nd-chk').classList.contains('on')")
        assert await ck()
        await pg.locator('.kv.ie[data-ie="load"]').click(); await pg.wait_for_timeout(3000)
        t1 = await pg.evaluate("[...document.querySelectorAll('.mg-ct tr td.d')].map(t=>t.textContent)"); print("UNLOAD", await ck(), t1); assert not await ck() and not any(("裝車" in x) for x in t1)
        await pg.locator('.kv.ie[data-ie="load"]').click(); await pg.wait_for_timeout(3000)
        t1 = await pg.evaluate("[...document.querySelectorAll('.mg-ct tr td.d')].map(t=>t.textContent)"); print("RELOAD", await ck(), t1); assert await ck() and t1[0] == "3/4 (四) 裝車"
        await pg.evaluate("document.querySelector('.kv.ie[data-ie=\"load\"]').scrollIntoView({block:'center'})"); await shot("14_loadchk")
        print("FONTS", await pg.evaluate("['load','date'].map(k => getComputedStyle(document.querySelector('.kv.ie[data-ie=' + k + '] > b .nd-chk') || document.querySelector('.kv.ie[data-ie=' + k + '] > b')).fontSize)"))
        await pg.locator('.kv.ie[data-ie="loadp"]').click(); await pg.wait_for_timeout(500); await pg.fill("#ie_lp", "大稻埕倉庫"); await shot("14b_loadp")
        await pg.click('[data-ied="loadp"] [data-x]'); await pg.wait_for_timeout(2500)
        lx = await pg.inner_text('.kv.ie[data-ie="loadp"] > b'); print("LOADX", lx); assert "大稻埕倉庫" in lx
        # 進場地點：打一個新的場館名字按「新增」，要存得起來（2026-12-03 朋友回報新增不了）
        q = pg.locator('.kv.ie[data-ie="venue"]'); await q.click(); await pg.wait_for_timeout(500)
        await pg.locator('.ie-ed.open .cb-q').fill("臺中國家歌劇院"); await pg.wait_for_timeout(300)
        await pg.locator('.ie-ed.open .cb-new').click(); await pg.wait_for_timeout(2500)
        await pg.locator('.ie-ed.open [data-x]').click(); await pg.wait_for_timeout(2500)
        vn = await pg.inner_text('.kv.ie[data-ie="venue"] > b'); print("VENUE", vn); assert "臺中國家歌劇院" in vn
        nv = await pg.evaluate("window.__tdh.store().list('venue').then(rs => rs.filter(r => r['場館名稱'] === '臺中國家歌劇院').length)"); print("VENUE_N", nv); assert nv == 1
        # 選既有場館：鍵盤收起來（游標離開）清單還在，點一下才選
        await pg.evaluate("window.__tdh.store().create('venue', { '場館名稱': '水源劇場' })"); await pg.reload(); await pg.wait_for_timeout(3500)
        await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid2); await pg.wait_for_timeout(3000)
        await pg.locator('.kv.ie[data-ie="venue"]').click(); await pg.wait_for_timeout(600)
        await pg.locator('.ie-ed.open .cb-q').click(); await pg.locator('.ie-ed.open .cb-q').fill("水源"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('.ie-ed.open .cb-q').blur()"); await pg.wait_for_timeout(400)
        assert await pg.locator('.ie-ed.open .cb-list:not([hidden]) .cb-it').count() > 0
        await pg.locator('.ie-ed.open .cb-it', has_text="水源劇場").first.click(); await pg.wait_for_timeout(2500)
        await pg.locator('.ie-ed.open [data-x]').click(); await pg.wait_for_timeout(2500)
        vn2 = await pg.inner_text('.kv.ie[data-ie="venue"] > b'); print("VENUE2", vn2); assert "水源劇場" in vn2
        # 重複的場館：同名的合成一筆，案子改指到留下的那筆
        await pg.evaluate("""async (id) => { const st = window.__tdh.store(); const a = await st.create('venue', { '場館名稱': '重複劇場' }); await st.create('venue', { '場館名稱': '重複劇場' }); const b = await st.create('venue', { '場館名稱': '重複劇場' });
          await st.update('cases', id, { '進場地點': [b.id || b] }); Object.keys(localStorage).filter(k => k.startsWith('tdh.vdedup')).forEach(k => localStorage.removeItem(k)); }""", cid2)
        await pg.reload(); await pg.wait_for_timeout(10000)
        dd = await pg.evaluate("(id) => Promise.all([window.__tdh.store().list('venue', true), window.__tdh.store().list('cases', true)]).then(([vs, cs]) => { const d = vs.filter(v => v['場館名稱'] === '重複劇場'); const c = cs.find(x => x.id === id); return [d.length, d.map(v => v.id).includes((c['進場地點'] || [])[0])]; })", cid2)
        print("DEDUP", dd); assert dd == [1, True], dd
        # Crew 的案子：更多資料不出現劇團；我的出席可以選部分時段
        cid3 = await pg.evaluate("""() => window.__tdh.store().create('cases', { '案名': 'Crew案', '職位': 'Crew', '進場日期': { start: '2027-04-05', end: '2027-04-07' } }, { notes: [], table: [['4/5 (一)', ''], ['4/6 (二)', ''], ['4/7 (三)', ''], ['4/7 (三) 拆台', '']] })""")
        await pg.reload(); await pg.wait_for_timeout(3500); await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid3); await pg.wait_for_timeout(3000)
        ml = await pg.inner_text(".mg-more summary"); print("CREWMORE", ml); assert "劇團" not in ml
        await pg.locator(".mg-ct .mg-nm.me").nth(1).click(); await pg.wait_for_timeout(700)
        await pg.locator('.cf-sg button[data-t="午"]').nth(1).click(); await pg.wait_for_timeout(200); await shot("17_crew_segs")
        await pg.click("#meOk"); await pg.wait_for_timeout(2500)
        ch = await pg.evaluate("[...document.querySelectorAll('.mg-ct .mg-nm.me')].map(x=>x.textContent)"); print("MYSEG", ch); assert any("早晚" in x for x in ch), ch
        await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid2); await pg.wait_for_timeout(3000)
        await pg.evaluate("(id) => window.__tdh.showTab('cases', { caseId: id })", cid2); await pg.wait_for_timeout(3000)
        # 進場日期：日曆點頭尾，自訂中間不去的日子 → Call Time 跟人力需求不列
        await pg.locator('.kv.ie[data-ie="date"]').click(); await pg.wait_for_timeout(600)
        await pg.click('.cal-d[data-d="2027-03-05"]'); await pg.wait_for_timeout(150); await pg.click('.cal-d[data-d="2027-03-12"]'); await pg.wait_for_timeout(150)
        await pg.click('.cal-cus'); await pg.wait_for_timeout(150)
        for dd in ["2027-03-07", "2027-03-08", "2027-03-09", "2027-03-10"]: await pg.click(f'.cal-d[data-d="{dd}"]'); await pg.wait_for_timeout(100)
        print("CALSUM", await pg.inner_text(".cal-sum")); await shot("16_calendar")
        await pg.click('[data-ied="date"] [data-x]'); await pg.wait_for_timeout(4000)
        ctl = await pg.evaluate("[...document.querySelectorAll('.mg-ct td.d')].map(x=>x.textContent)"); print("CAL_CT", ctl)
        assert any(x.startswith("3/6") for x in ctl) and not any(x.startswith("3/8 ") or x.startswith("3/9") for x in ctl) and any(x.startswith("3/11") for x in ctl) and any("3/12" in x and "拆台" in x for x in ctl), ctl
        wk = await pg.evaluate("[...document.querySelectorAll('.mg-ct tr.ct-wk td.d')].map(x=>x.textContent)"); print("CT_WEEK", wk); assert wk == ["3/11 (四)"], wk
        dv = await pg.inner_text('.kv.ie[data-ie="date"] > b'); print("CAL_ROW", dv.replace("\n"," ")); assert "4 天不用去" in dv
        # ＋ Crew 視窗：跟問人紀錄一樣從下面滑上來、上面有槓槓
        await pg.evaluate("document.querySelector('#ctSec').scrollIntoView()"); await pg.locator('#ctSec .mg-addcrew, #ctSec [id*=ddCrew]').first.click(); await pg.wait_for_timeout(700)
        bx = await pg.evaluate("(()=>{const d=document.querySelector('.mg-pk .mg-dlg').getBoundingClientRect();return [Math.round(d.bottom), innerHeight, !!document.querySelector('.mg-pk .ak-grab')]})()"); print("PKSHEET", bx); assert bx[2] and abs(bx[0]-bx[1]) < 2
        await shot("15_addcrew_sheet"); await pg.click("#pkX"); await pg.wait_for_timeout(400)
        if await pg.locator(".mg-ct .mg-nm.gap").count():
            await pg.locator(".mg-ct .mg-nm.gap").first.click(); await pg.wait_for_timeout(700); assert await pg.locator(".mg-pk.in").count() == 1; await pg.click("#pkX"); await pg.wait_for_timeout(400); print("GAP_OPENS_PICK ok")
        os_ = await pg.evaluate("[...document.querySelectorAll('.mg-ct tr')].map(t=>t.querySelector('td.d').textContent+':'+t.querySelectorAll('.mg-nm.gap').length)"); print("DAYO", os_)
        print("WK", await pg.evaluate("[...document.querySelectorAll('.mg-ct tr')].map(t=>t.className+'|'+getComputedStyle(t.querySelector('td')).borderTopWidth+'|'+getComputedStyle(t.querySelector('td')).borderTopColor+'|'+getComputedStyle(t.closest('table')).borderCollapse)"))
        await pg.locator(".mg-ct").first.screenshot(path=str(OUT/"wk.png"))
        print("errors:", [x for x in errs if "404" not in x])
        print("PASS")
        await b.close()

asyncio.run(main())
