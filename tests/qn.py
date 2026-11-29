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

async def ie_combo(pg, label, val):
    if not await pg.locator(f'.kv.ie:has(span:text-is("{label}")):visible').count() and await pg.locator(".mg-more summary").count(): await pg.click(".mg-more summary"); await pg.wait_for_timeout(300)
    await pg.locator(f'.kv.ie:has(span:text-is("{label}"))').first.click(); await pg.wait_for_timeout(450)
    q = pg.locator('.ie-ed.open [data-cb="ie_cb"] .cb-q'); await q.click(); await q.fill(val); await pg.wait_for_timeout(300)
    await pg.locator('.ie-ed.open [data-cb="ie_cb"] .cb-it, .ie-ed.open [data-cb="ie_cb"] .cb-new').first.dispatch_event("mousedown"); await pg.wait_for_timeout(200)
    await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)

async def new_case(pg, vals):
    """新增案子：直接進看板（案名欄位自動打開），再一格一格點"""
    await pg.click(".mg-add"); await pg.wait_for_selector(".ie-ed.open #ie_v", timeout=8000); await pg.wait_for_timeout(300)
    await pg.fill(".ie-ed.open #ie_v", vals.pop("案名")); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
    if "s" in vals:
        await pg.locator('.kv.ie[data-ie="date"]').click(); await pg.wait_for_timeout(450)
        await pg.fill(".ie-ed.open #ie_s", vals.pop("s"))
        if "e" in vals: await pg.fill(".ie-ed.open #ie_e", vals.pop("e"))
        await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
    if "l" in vals:
        if not await pg.locator('.kv.ie[data-ie="load"]:visible').count(): await pg.click(".mg-more summary"); await pg.wait_for_timeout(300)
        await pg.locator('.kv.ie[data-ie="load"]').click(); await pg.wait_for_timeout(450)
        await pg.fill(".ie-ed.open #ie_l", vals.pop("l")); await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1500)
    for k, lab in (("troupe", "劇團"), ("venue", "演出場館")):
        if k in vals: await ie_combo(pg, lab, vals.pop(k))
    return vals

async def quick(pg, kind, vals):
    if kind == "cases": vals = await new_case(pg, vals)
    else:
        await pg.click(".mg-add"); await pg.wait_for_timeout(500)
        await pg.fill("#qn_name", vals.pop(TITLE[kind]))
        await pg.click("#qnOk"); await pg.wait_for_timeout(1800)
    for k, v in vals.items():
        if k == "need":
            await pg.locator('.kv.ie:has(span:text-is("還缺"))').first.click(); await pg.wait_for_timeout(450)
            for t in v: await pg.click(f'.ie-ed.open [data-tag="{t}"]')
            await pg.click(".ie-ed.open [data-ok]"); await pg.wait_for_timeout(1200)
        else:
            if not await pg.locator(f'.kv.ie:has(span:has-text("{k}")):visible').count() and await pg.locator(".mg-more summary").count(): await pg.locator(".mg-more summary").first.click(); await pg.wait_for_timeout(300)
            await ie(pg, k, v)
