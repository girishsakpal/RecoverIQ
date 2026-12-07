import asyncio, base64, csv, hashlib, hmac, io, json, os, secrets, time
from contextlib import asynccontextmanager
from datetime import date
from typing import Optional
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File, HTTPException, Header, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
import db, agents, runner, scoring

DEMO_MODE = os.environ.get("DEMO_MODE", "false").lower() in ("1", "true", "yes")
SECRET = os.environ.get("SECRET_KEY", "dev-change-me")
STATIC_DIR = os.environ.get("STATIC_DIR", os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))
clients, loop = set(), None


def validate_security_config():
    if not DEMO_MODE and (not SECRET or SECRET == "dev-change-me"):
        raise RuntimeError("SECRET_KEY must be set to a non-default value when DEMO_MODE is false")


# ---------- auth (HMAC-signed token, roles, least privilege) ----------
def hash_pw(pw: str, salt: Optional[str] = None) -> str:
    s = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", pw.encode(), s.encode(), 100_000).hex()
    return f"{s}${dk}"


def verify_pw(pw: str, stored: str) -> bool:
    if "$" in stored:
        salt, expected = stored.split("$", 1)
        cand = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt.encode(), 100_000).hex()
        return hmac.compare_digest(cand, expected)
    legacy = hashlib.pbkdf2_hmac("sha256", pw.encode(), b"recoveriq", 100_000).hex()
    return hmac.compare_digest(legacy, stored)


def _sign(b): return hmac.new(SECRET.encode(), b.encode(), hashlib.sha256).hexdigest()

def make_token(u):
    body = base64.urlsafe_b64encode(json.dumps({"id": u["id"], "u": u["username"], "r": u["role"], "exp": time.time() + 12 * 3600}).encode()).decode()
    return body + "." + _sign(body)

def verify_token(raw: Optional[str]):
    body, sig = (raw or "").replace("Bearer ", "").split(".")
    if not hmac.compare_digest(sig, _sign(body)): raise ValueError
    d = json.loads(base64.urlsafe_b64decode(body))
    if d["exp"] < time.time(): raise ValueError
    return {"id": d["id"], "username": d["u"], "role": d["r"]}

def current_user(authorization: Optional[str] = Header(None)):
    try:
        return verify_token(authorization)
    except Exception:
        raise HTTPException(401, "Not authenticated")

def need(*roles):
    def dep(u=Depends(current_user)):
        if roles and u["role"] not in roles: raise HTTPException(403, "Forbidden for your role")
        return u
    return dep

def pay_token(cid): return _sign(f"pay:{cid}")[:16]

def stamp(ts):  # honour a device timestamp from offline sync only if recent and not in the future
    t = time.time()
    return ts if ts and t - 7 * 86400 < ts <= t + 60 else t

def mask(c):
    c = dict(c); c["phone"] = "XXXXXX" + (c.get("phone") or "")[-4:]; return c

def get_case(cid, u):
    c = db.one("SELECT * FROM recovery_cases WHERE id=?", (cid,))
    if not c: raise HTTPException(404, "Case not found")
    if u["role"] == "agent" and c["agent_id"] != u["id"]: raise HTTPException(403, "Not your case")
    return c


# ---------- live events ----------
async def _send(ev):
    for ws in list(clients):
        try: await ws.send_text(json.dumps(ev))
        except Exception: clients.discard(ws)

def broadcast(type_, case_id=None, detail=""):  # no PII in events
    if loop: asyncio.run_coroutine_threadsafe(_send({"type": type_, "case_id": case_id, "detail": detail, "ts": time.time()}), loop)


# ---------- import / seed ----------
def import_rows(reader, user, role=""):
    new = upd = 0; errors = []
    for r in reader:
        try:
            acc = r["account_id"].strip()
            vals = (r["borrower_name"], r["phone"], r["pin_code"], r["loan_type"], float(r["overdue_amount"]), int(r["missed_emis"]),
                    int(r["dpd"]), float(r.get("lat") or 0), float(r.get("lng") or 0))
            if db.one("SELECT 1 FROM recovery_cases WHERE account_id=?", (acc,)):
                db.run("UPDATE recovery_cases SET borrower_name=?,phone=?,pin_code=?,loan_type=?,overdue_amount=?,missed_emis=?,dpd=?,lat=?,lng=? WHERE account_id=?", vals + (acc,)); upd += 1
            else:
                db.run("INSERT INTO recovery_cases(account_id,borrower_name,phone,pin_code,loan_type,overdue_amount,missed_emis,dpd,lat,lng,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)", (acc,) + vals + (time.time(),)); new += 1
        except (KeyError, ValueError, AttributeError) as e:
            errors.append(f"{r.get('account_id')}: {e}")
    db.audit(user, "import", None, f"{new} new, {upd} updated", role=role)
    return {"new": new, "updated": upd, "errors": errors}

def seed():
    if not db.one("SELECT 1 FROM users LIMIT 1"):
        pw = os.environ.get("SEED_PASSWORD", "demo123")
        for n, r, p in [("manager", "manager", None), ("exec", "executive", None), ("agent1", "agent", "400001"), ("agent2", "agent", "411001")]:
            db.run("INSERT INTO users(username,pw,role,pin_code) VALUES(?,?,?,?)", (n, hash_pw(pw), r, p))
    if DEMO_MODE and not db.one("SELECT 1 FROM recovery_cases LIMIT 1"):
        with open(os.path.join(os.path.dirname(__file__), "sample_accounts.csv"), encoding="utf-8") as f:
            import_rows(csv.DictReader(f), "system", role="system")
        for c in db.rows("SELECT id FROM recovery_cases"): scoring.apply(c["id"])


async def _promise_loop():
    while True:
        await asyncio.sleep(300)
        await asyncio.to_thread(runner.check_promises)

@asynccontextmanager
async def lifespan(app):
    global loop
    validate_security_config()
    loop = asyncio.get_running_loop(); db.init(); seed()
    t = asyncio.create_task(_promise_loop())
    yield
    t.cancel()

app = FastAPI(title="RecoverIQ", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[o for o in os.environ.get("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o],
                   allow_methods=["*"], allow_headers=["*"])


class Login(BaseModel): username: str; password: str
class NoteIn(BaseModel): text: str; dispute: bool = False; ts: Optional[float] = None
class CheckIn(BaseModel): lat: float = 0; lng: float = 0; outcome: str = ""; ts: Optional[float] = None
class PromiseIn(BaseModel): amount: float; due: str; ts: Optional[float] = None
class RemindIn(BaseModel): channel: str = "sms"
class AssignIn(BaseModel): agent_id: int
class PayIn(BaseModel): amount: float
class TextIn(BaseModel): text: str


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket, token: Optional[str] = Query(None)):
    raw = token or ws.headers.get("authorization")
    try:
        verify_token(raw)
    except Exception:
        await ws.close(code=1008)
        return
    await ws.accept(); clients.add(ws)
    try:
        while True: await ws.receive_text()
    except WebSocketDisconnect:
        clients.discard(ws)

@app.get("/health")
def health(): return {"status": "ok"}

@app.get("/api/config")
def config():
    return {"demo_mode": DEMO_MODE, "field_threshold": scoring.FIELD_THRESHOLD, "quiet_hours": [runner.QUIET_START, runner.QUIET_END],
            "max_reminders_7d": runner.MAX_REMINDERS_7D, "gateway": "sandbox (simulated)"}

@app.post("/api/login")
def login(b: Login):
    u = db.one("SELECT * FROM users WHERE username=?", (b.username,))
    if not u or not verify_pw(b.password, u["pw"]): raise HTTPException(401, "Invalid credentials")
    db.audit(u["username"], "login", role=u["role"])
    return {"token": make_token(u), "user": {"id": u["id"], "username": u["username"], "role": u["role"]}}

@app.get("/api/me")
def me(u=Depends(current_user)): return u

@app.get("/api/agents")
def list_agents(u=Depends(need("manager"))): return db.rows("SELECT id,username,pin_code FROM users WHERE role='agent'")


# ---------- cases ----------
@app.post("/api/cases/import")
async def import_csv(file: UploadFile = File(...), u=Depends(need("manager"))):
    text = (await file.read()).decode("utf-8-sig")
    return await asyncio.to_thread(import_rows, csv.DictReader(io.StringIO(text)), u["username"], u["role"])

@app.post("/api/cases/load-sample")
def load_sample(u=Depends(need("manager"))):
    if not DEMO_MODE: raise HTTPException(403, "Sample loading disabled when DEMO_MODE=false")
    with open(os.path.join(os.path.dirname(__file__), "sample_accounts.csv"), encoding="utf-8") as f:
        return import_rows(csv.DictReader(f), u["username"], u["role"])

@app.post("/api/score")
def rescore(u=Depends(need("manager"))):
    ids = [c["id"] for c in db.rows("SELECT id FROM recovery_cases WHERE status!='paid'")]
    for i in ids: scoring.apply(i)
    db.audit(u["username"], "rescore", None, f"{len(ids)} cases", role=u["role"]); broadcast("rescore")
    return {"scored": len(ids)}

@app.post("/api/allocate")
def allocate(u=Depends(need("manager"))):
    n = 0
    for c in db.rows("SELECT id FROM recovery_cases WHERE status!='paid' AND agent_id IS NULL AND channel='field'"):
        a = agents.allocate_case(c["id"])
        if a:
            db.run("UPDATE recovery_cases SET agent_id=? WHERE id=?", (a, c["id"]))
            db.run("INSERT INTO case_assignments(case_id,agent_id,by_user,ts) VALUES(?,?,?,?)", (c["id"], a, u["username"], time.time())); n += 1
    db.audit(u["username"], "allocate", None, f"{n} cases", role=u["role"]); broadcast("allocate")
    return {"allocated": n}

@app.get("/api/cases")
def list_cases(u=Depends(current_user)):
    if u["role"] == "agent":
        r = db.rows("SELECT * FROM recovery_cases WHERE agent_id=? AND status!='paid' ORDER BY score DESC", (u["id"],))
    else:
        r = db.rows("SELECT c.*, u.username agent FROM recovery_cases c LEFT JOIN users u ON u.id=c.agent_id ORDER BY score DESC")
    return [mask(c) for c in r]

@app.get("/api/cases/{cid}")
def case_detail(cid: int, u=Depends(current_user)):
    c = get_case(cid, u); db.audit(u["username"], "view_case", cid, role=u["role"])
    q = lambda t, o="ts": db.rows(f"SELECT * FROM {t} WHERE case_id=? ORDER BY {o} DESC", (cid,))
    return {"case": mask(c), "notes": q("borrower_notes"), "visits": q("visit_logs"), "comms": q("communication_logs"),
            "payments": q("payment_transactions"), "promises": q("payment_promises", "id"), "next_best_action": agents.next_best_action(c),
            "audit": db.rows("SELECT * FROM audit_logs WHERE case_id=? ORDER BY ts DESC LIMIT 15", (cid,)),
            "pay_link": f"/pay/{cid}/{pay_token(cid)}"}

@app.post("/api/cases/{cid}/notes")
def add_note(cid: int, b: NoteIn, u=Depends(current_user)):
    get_case(cid, u)
    if u["role"] == "executive": raise HTTPException(403, "Read-only role")
    if b.text.strip(): db.run("INSERT INTO borrower_notes(case_id,user_id,text,sentiment,ts) VALUES(?,?,?,?,?)", (cid, u["id"], b.text.strip(), agents.sentiment(b.text), stamp(b.ts)))
    if b.dispute:
        db.run("UPDATE recovery_cases SET status='disputed' WHERE id=? AND status!='paid'", (cid,))
        db.run("INSERT INTO escalations(case_id,reason,owner,ts) VALUES(?,?,?,?)", (cid, "dispute", "manager", time.time())); db.audit(u["username"], "dispute", cid, role=u["role"])
    db.audit(u["username"], "note", cid, role=u["role"]); broadcast("note", cid)
    return {"ok": True}

@app.post("/api/cases/{cid}/extract")
def extract(cid: int, b: TextIn, u=Depends(need("agent", "manager"))):
    get_case(cid, u); return agents.extract_fields(b.text)  # candidates only; agent confirms

@app.post("/api/cases/{cid}/checkin")
def checkin(cid: int, b: CheckIn, u=Depends(need("agent", "manager"))):
    get_case(cid, u)
    db.run("INSERT INTO visit_logs(case_id,agent_id,lat,lng,outcome,ts) VALUES(?,?,?,?,?,?)", (cid, u["id"], b.lat, b.lng, b.outcome, stamp(b.ts)))
    db.audit(u["username"], "visit_checkin", cid, f"{b.lat},{b.lng}", role=u["role"]); broadcast("checkin", cid)
    return {"ok": True}

@app.post("/api/cases/{cid}/promise")
def promise(cid: int, b: PromiseIn, u=Depends(need("agent", "manager"))):
    get_case(cid, u)
    try: date.fromisoformat(b.due)
    except ValueError: raise HTTPException(422, "due must be YYYY-MM-DD")
    if b.amount <= 0: raise HTTPException(422, "amount must be positive")
    db.run("INSERT INTO payment_promises(case_id,amount,due,ts) VALUES(?,?,?,?)", (cid, b.amount, b.due, stamp(b.ts)))
    db.run("UPDATE recovery_cases SET status='promised' WHERE id=? AND status IN ('open','escalated')", (cid,))
    db.audit(u["username"], "promise", cid, f"{b.amount} by {b.due}", role=u["role"]); broadcast("promise", cid)
    return {"ok": True}

@app.post("/api/cases/{cid}/remind")
def remind(cid: int, b: RemindIn, u=Depends(need("agent", "manager"))):
    c = get_case(cid, u)
    ok, msg = runner.send_reminder(c, b.channel, u["username"], f"/pay/{cid}/{pay_token(cid)}", role=u["role"])
    if not ok: raise HTTPException(409, msg)
    broadcast("reminder", cid); return {"ok": True, "message": msg}

@app.post("/api/cases/{cid}/assign")
def assign(cid: int, b: AssignIn, u=Depends(need("manager"))):
    get_case(cid, u)
    if not db.one("SELECT 1 FROM users WHERE id=? AND role='agent'", (b.agent_id,)): raise HTTPException(422, "Unknown agent")
    db.run("UPDATE recovery_cases SET agent_id=? WHERE id=?", (b.agent_id, cid))
    db.run("INSERT INTO case_assignments(case_id,agent_id,by_user,ts) VALUES(?,?,?,?)", (cid, b.agent_id, u["username"], time.time()))
    db.audit(u["username"], "assign", cid, str(b.agent_id), role=u["role"]); return {"ok": True}


# ---------- borrower payment (public, signed link) + sandbox gateway ----------
def _pay_case(cid, token):
    if not hmac.compare_digest(token, pay_token(cid)): raise HTTPException(404, "Invalid link")
    c = db.one("SELECT * FROM recovery_cases WHERE id=?", (cid,))
    if not c: raise HTTPException(404, "Invalid link")
    return c

@app.get("/api/pay/{cid}/{token}")
def pay_info(cid: int, token: str):
    c = _pay_case(cid, token)
    return {"name": c["borrower_name"], "amount": c["overdue_amount"], "status": c["status"],
            "payments": db.rows("SELECT txn_ref,amount,status FROM payment_transactions WHERE case_id=?", (cid,))}

@app.post("/api/pay/{cid}/{token}")
def pay_start(cid: int, token: str, b: PayIn):
    c = _pay_case(cid, token)
    if c["status"] == "paid": raise HTTPException(409, "Already paid")
    if not 0 < b.amount <= c["overdue_amount"]: raise HTTPException(422, "Invalid amount")
    return {"txn_ref": runner.create_payment(cid, b.amount), "status": "pending"}

@app.post("/api/payments/{ref}/confirm")
def confirm(ref: str, x_gateway_secret: Optional[str] = Header(None), authorization: Optional[str] = Header(None)):
    gw = os.environ.get("GATEWAY_SECRET")
    if gw and x_gateway_secret and hmac.compare_digest(x_gateway_secret, gw): who, role = "gateway", "gateway"
    else:
        u = current_user(authorization)
        if u["role"] not in ("agent", "manager"): raise HTTPException(403, "Forbidden for your role")
        who, role = u["username"], u["role"]
    r = runner.confirm_payment(ref, who, role=role)
    if not r: raise HTTPException(404, "Unknown transaction")
    broadcast("payment_confirmed", r["case_id"]); return r

@app.post("/api/promises/check")
def promises_check(u=Depends(need("manager"))): return {"flagged": runner.check_promises(u["username"], role=u["role"])}


# ---------- dashboards ----------
@app.get("/api/dashboard")
def dashboard(visit_cost: Optional[float] = None, msg_cost: Optional[float] = None, u=Depends(need("manager", "executive"))):
    vc = float(os.environ.get("COST_PER_VISIT", "350")) if visit_cost is None else visit_cost
    mc = float(os.environ.get("COST_PER_MESSAGE", "2")) if msg_cost is None else msg_cost
    if vc < 0 or mc < 0: raise HTTPException(422, "Cost assumptions must be non-negative")
    cs = db.rows("SELECT * FROM recovery_cases")
    collected = db.one("SELECT COALESCE(SUM(amount),0) s FROM payment_transactions WHERE status='success'")["s"]
    out = sum(c["overdue_amount"] for c in cs if c["status"] != "paid")
    ageing = {"0-30": 0, "31-60": 0, "61-90": 0, "90+": 0}
    for c in cs:
        if c["status"] != "paid": ageing["0-30" if c["dpd"] <= 30 else "31-60" if c["dpd"] <= 60 else "61-90" if c["dpd"] <= 90 else "90+"] += 1
    kept = db.one("SELECT COUNT(*) n FROM payment_promises WHERE status='kept'")["n"]
    broken = db.one("SELECT COUNT(*) n FROM payment_promises WHERE status='broken'")["n"]
    perf = db.rows("SELECT u.username, (SELECT COUNT(*) FROM recovery_cases c WHERE c.agent_id=u.id) cases, (SELECT COUNT(*) FROM visit_logs v WHERE v.agent_id=u.id) visits FROM users u WHERE role='agent'")
    nv = db.one("SELECT COUNT(*) n FROM visit_logs")["n"]; nm = db.one("SELECT COUNT(*) n FROM communication_logs")["n"]
    rec = db.one("SELECT COUNT(DISTINCT case_id) n FROM payment_transactions WHERE status='success'")["n"]
    cost = nv * vc + nm * mc  # configured assumptions
    return {"cost": round(cost), "cost_per_recovery": round(cost / rec) if rec else None, "visit_cost": vc, "msg_cost": mc,
            "total": len(cs), "outstanding": out, "collected": collected, "collection_rate": round(collected / (collected + out) * 100, 1) if collected + out else 0,
            "promise_fulfilment": round(kept / (kept + broken) * 100) if kept + broken else None, "ageing": ageing, "agents": perf,
            "field_activity": db.rows("SELECT case_id,lat,lng,outcome,ts FROM visit_logs ORDER BY ts DESC LIMIT 8"), "simulated": DEMO_MODE}

@app.get("/api/audit")
def audit_log(u=Depends(need("manager", "executive"))): return db.rows("SELECT * FROM audit_logs ORDER BY ts DESC LIMIT 200")

@app.get("/api/sentiment")
def sentiment_map(u=Depends(need("manager", "executive"))):  # aggregated by PIN prefix only
    agg = {}
    for n in db.rows("SELECT n.sentiment, c.pin_code FROM borrower_notes n JOIN recovery_cases c ON c.id=n.case_id"):
        agg.setdefault((n["pin_code"] or "")[:3], {"positive": 0, "neutral": 0, "negative": 0})[n["sentiment"]] += 1
    return agg

@app.post("/api/demo/reset")
def demo_reset(x_demo_admin_token: Optional[str] = Header(None)):
    tok = os.environ.get("DEMO_ADMIN_TOKEN")
    if not DEMO_MODE or not tok or not x_demo_admin_token or not hmac.compare_digest(x_demo_admin_token, tok): raise HTTPException(403, "Forbidden")
    db.reset(); seed(); return {"ok": True}


# ---------- static SPA ----------
if os.path.isdir(STATIC_DIR):
    ROOT = os.path.abspath(STATIC_DIR)

    @app.get("/{full:path}")
    def spa(full: str):
        if full.startswith("api/"): raise HTTPException(404)
        f = os.path.abspath(os.path.join(ROOT, full))
        if full and f.startswith(ROOT) and os.path.isfile(f): return FileResponse(f)
        return FileResponse(os.path.join(ROOT, "index.html"))
