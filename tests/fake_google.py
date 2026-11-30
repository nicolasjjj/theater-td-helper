"""假的 Google 雲端硬碟＋試算表 API（只做劇場幫幫會用到的部分）"""
import json, re, urllib.parse, itertools

def col_idx(s):
    n = 0
    for ch in s: n = n * 26 + ord(ch) - 64
    return n - 1

def parse_range(r):
    r = urllib.parse.unquote(r)
    m = re.match(r"^'?(.*?)'?!(.*)$", r)
    tab, ref = m.group(1), m.group(2)
    m2 = re.match(r"^([A-Z]*)(\d*)(?::([A-Z]*)(\d*))?$", ref)
    c0, r0, c1, r1 = m2.groups()
    return tab, (col_idx(c0) if c0 else 0), (int(r0) - 1 if r0 else 0), (col_idx(c1) if c1 else None), (int(r1) - 1 if r1 else None)

class FakeGoogle:
    def __init__(self):
        self.files = {}      # id -> {name, mimeType, parents, trashed}
        self.sheets = {}     # ssid -> {sheetId: {title, grid: [[...]]}}
        self.ids = itertools.count(1)
        self.calls = []

    def new_id(self, p="f"): return f"{p}{next(self.ids):06d}xyzABCDEFGHIJ"

    def handle(self, method, url, body):
        self.calls.append((method, url))
        u = urllib.parse.urlparse(url); q = urllib.parse.parse_qs(u.query); path = u.path
        if u.netloc == "www.googleapis.com":
            m = re.match(r"^/drive/v3/files(?:/([^/]+))?(/permissions)?$", path)
            fid, perm = m.group(1), m.group(2)
            if perm: return 200, {"id": "p1"}
            if fid and method == "GET":
                f = self.files.get(fid)
                return (200, {"id": fid, "trashed": f["trashed"]}) if f else (404, {"error": {"message": "not found"}})
            if method == "GET":
                qq = q.get("q", [""])[0]
                name = re.search(r"name = '(.*?)'", qq).group(1)
                mt = (re.search(r"mimeType = '(.*?)'", qq) or [None, None])[1]
                par = re.search(r"'([^']+)' in parents", qq)
                res = [{"id": k, "name": v["name"]} for k, v in self.files.items() if v["name"] == name and (mt is None or v["mimeType"] == mt) and not v["trashed"] and (not par or par.group(1) in v["parents"])]
                return 200, {"files": res}
            if method == "POST":
                fid = self.new_id()
                self.files[fid] = {"name": body["name"], "mimeType": body["mimeType"], "parents": body.get("parents", []), "trashed": False}
                if body["mimeType"].endswith("spreadsheet"): self.sheets[fid] = {0: {"title": "工作表1", "grid": []}}
                return 200, {"id": fid}
        if u.netloc == "sheets.googleapis.com":
            m = re.match(r"^/v4/spreadsheets/([^/:]+)(?::(batchUpdate))?(?:/values(?::(batchGet|batchUpdate|batchClear)|/([^:]+):append|/([^:/]+)))?$", path)
            ss, bu, vop, app, one = m.groups()
            book = self.sheets[ss]
            by_title = {v["title"]: v for v in book.values()}
            if bu:
                for rq in body["requests"]:
                    k = next(iter(rq)); v = rq[k]
                    if k == "updateSheetProperties":
                        p = v["properties"]
                        if "title" in p: book[p["sheetId"]]["title"] = p["title"]
                    elif k == "addSheet":
                        p = v["properties"]; book[p.get("sheetId", max(book) + 1)] = {"title": p["title"], "grid": []}
                    elif k == "insertDimension":
                        r = v["range"]; g = book[r["sheetId"]]["grid"]
                        for _ in range(r["endIndex"] - r["startIndex"]): g.insert(r["startIndex"], [])
                    elif k == "deleteDimension":
                        r = v["range"]; g = book[r["sheetId"]]["grid"]; del g[r["startIndex"]:r["endIndex"]]
                return 200, {}
            if vop == "batchGet":
                out = []
                for r in q.get("ranges", []):
                    tab, c0, r0, c1, r1 = parse_range(r)
                    g = by_title[tab]["grid"]
                    rows = g[r0:(r1 + 1 if r1 is not None else None)]
                    out.append({"range": r, "values": [row[:] for row in rows] if rows else []})
                    if r1 == 0: out[-1]["values"] = [g[0][:]] if g else []
                return 200, {"valueRanges": out}
            if vop == "batchClear":
                for r in body["ranges"]:
                    tab, *_ = parse_range(r); by_title[tab]["grid"] = []
                return 200, {}
            if vop == "batchUpdate":
                for d in body["data"]:
                    tab, c0, r0, _, _ = parse_range(d["range"])
                    g = by_title[tab]["grid"]
                    for i, row in enumerate(d["values"]):
                        while len(g) <= r0 + i: g.append([])
                        rr = g[r0 + i]
                        for j, val in enumerate(row):
                            while len(rr) <= c0 + j: rr.append("")
                            rr[c0 + j] = val
                return 200, {}
            if app:
                tab, *_ = parse_range(app)
                g = by_title[tab]["grid"]
                g.append(list(body["values"][0]))
                n = len(g)
                return 200, {"updates": {"updatedRange": f"'{tab}'!A{n}:Z{n}"}}
            if one:
                from urllib.parse import unquote
                tab, c0, r0, c1, r1 = parse_range(unquote(one))
                if tab not in by_title: return 400, {"error": {"message": "Unable to parse range: " + tab}}
                g = by_title[tab]["grid"]
                if method == "PUT":
                    for i, row in enumerate(body["values"]):
                        while len(g) <= r0 + i: g.append([])
                        if c0 == 0: g[r0 + i] = list(row); continue
                        rr = g[r0 + i]
                        for j, val in enumerate(row):
                            while len(rr) <= c0 + j: rr.append("")
                            rr[c0 + j] = val
                    return 200, {}
                rows = g[r0:(r1 + 1 if r1 is not None else r0 + 1)]
                return 200, {"values": [x[c0:(c1 + 1 if c1 is not None else None)] for x in rows]}
            if method == "GET":
                return 200, {"sheets": [{"properties": {"sheetId": sid, "title": v["title"]}} for sid, v in book.items()]}
        return 404, {"error": {"message": "unknown " + url}}

class FakeCloud:
    """假的劇場幫幫雲端資料庫（/api/data）"""
    def __init__(self):
        self.recs = {}   # uid -> {id: {kind, v}}
        self.prefs = {}
        self.calls = []
    def handle(self, method, url, body, auth):
        self.calls.append((method, url))
        if auth != "Bearer S1": return 401, {"error": "login"}
        uid = "u1"; path = urllib.parse.urlparse(url).path.rstrip("/")
        R = self.recs.setdefault(uid, {})
        if path == "/api/data" and method == "GET":
            return 200, {"records": [{"id": k, "kind": v["kind"], "v": v["v"]} for k, v in R.items()], "prefs": self.prefs.get(uid), "at": 0}
        if path == "/api/data/prefs": self.prefs[uid] = body["prefs"]; return 200, {"ok": True}
        if path == "/api/data/ops":
            for o in body["ops"]:
                assert re.match(r"^[0-9a-f]{32}$", o["id"]), o
                if o["op"] == "del": R.pop(o["id"], None)
                elif o["op"] == "set": R[o["id"]] = {"kind": o["kind"], "v": dict(o["v"])}
                elif o["op"] == "put":
                    if o["id"] in R: R[o["id"]]["v"].update(o["v"])
                    else: R[o["id"]] = {"kind": o["kind"], "v": dict(o["v"])}
            return 200, {"ok": True, "n": len(body["ops"])}
        return 404, {"error": "not_found"}
