# 新增的共用步驟：先在小視窗填名字（案子再加日期），建好後在看板上點欄位補資料
TITLE = {"venue": "場館名稱", "crew": "姓名", "troupe": "劇團名稱", "cases": "案名"}

async def ie(pg, label, val):
    row = pg.locator(f'.kv.ie:has(span:has-text("{label}"))').first
    await row.click(); await pg.wait_for_timeout(450)
    box = pg.locator(".ie-ed.open").first
    el = box.locator("#ie_v")
    if await el.evaluate("e => e.tagName") == "SELECT": await el.select_option(val)
    else: await el.fill(val)
    await box.locator("[data-ok]").click(); await pg.wait_for_timeout(1200)

async def quick(pg, kind, vals):
    await pg.click(".mg-add"); await pg.wait_for_timeout(500)
    await pg.fill("#qn_name", vals.pop(TITLE[kind]))
    if kind == "cases":
        for k, sel in (("s", "#qn_s"), ("e", "#qn_e"), ("l", "#qn_l")):
            if k in vals and await pg.locator(sel).count(): await pg.fill(sel, vals.pop(k))
        for k, cid in (("troupe", "qn_troupe"), ("venue", "qn_venue")):
            if k in vals:
                q = pg.locator(f'[data-cb="{cid}"] .cb-q'); await q.click(); await q.fill(vals.pop(k)); await pg.wait_for_timeout(300)
                await pg.locator(f'[data-cb="{cid}"] .cb-it, [data-cb="{cid}"] .cb-new').first.dispatch_event("mousedown"); await pg.wait_for_timeout(200)
    await pg.click("#qnOk"); await pg.wait_for_timeout(1800)
    for k, v in vals.items():
        if k == "need":
            await pg.locator('.kv.ie:has(span:text-is("還缺"))').first.click(); await pg.wait_for_timeout(450)
            for t in v: await pg.click(f'.ie-ed.open [data-tag="{t}"]')
            await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1200)
        else: await ie(pg, k, v)
