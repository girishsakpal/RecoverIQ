import os
import sys
import tempfile

_BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app_build", "backend"))
sys.path.insert(0, _BACKEND)
_TMP_DB = os.path.join(tempfile.gettempdir(), "recoveriq_api_test.db")
if os.path.exists(_TMP_DB):
    os.remove(_TMP_DB)
os.environ.update(RECOVERIQ_DB=_TMP_DB, DEMO_MODE="true", SECRET_KEY="test-secret", STATIC_DIR="/nonexistent")

from fastapi.testclient import TestClient  # noqa: E402
import main  # noqa: E402
import scoring  # noqa: E402


def login(c, user):
    r = c.post("/api/login", json={"username": user, "password": "demo123"})
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['token']}"}


def test_scoring_is_explained_and_field_threshold():
    s, text, ch = scoring.compute({"missed_emis": 5, "dpd": 130, "overdue_amount": 120000}, 0)
    assert ch == "field" and "missed EMIs" in text and "not a credit score" in text
    assert scoring.compute({"missed_emis": 1, "dpd": 10, "overdue_amount": 5000}, 0)[2] == "digital"


def test_import_is_duplicate_safe():
    with TestClient(main.app) as c:
        m = login(c, "manager")
        csv_bytes = b"account_id,borrower_name,phone,pin_code,loan_type,overdue_amount,missed_emis,dpd\nACC1001,Asha,9800000001,400001,Personal,45000,3,95\nNEW1,Zed,9800000009,400001,Auto,1000,1,5\n"
        r = c.post("/api/cases/import", headers=m, files={"file": ("x.csv", csv_bytes, "text/csv")}).json()
        assert r["new"] == 1 and r["updated"] == 1
        ids = [x["account_id"] for x in c.get("/api/cases", headers=m).json()]
        assert len(ids) == len(set(ids))


def test_agent_sees_only_own_cases_and_phone_is_masked():
    with TestClient(main.app) as c:
        m, a1, a2 = login(c, "manager"), login(c, "agent1"), login(c, "agent2")
        c.post("/api/score", headers=m); c.post("/api/allocate", headers=m)
        mine = c.get("/api/cases", headers=a1).json()
        assert all(x["phone"].startswith("XXXXXX") for x in mine)
        other = c.get("/api/cases", headers=a2).json()
        if mine and other:
            assert c.get(f"/api/cases/{other[0]['id']}", headers=a1).status_code == 403
        assert c.get("/api/dashboard", headers=a1).status_code == 403


def test_paid_only_after_gateway_confirmation_and_idempotent():
    with TestClient(main.app) as c:
        m = login(c, "manager")
        cid = c.get("/api/cases", headers=m).json()[0]["id"]
        detail = c.get(f"/api/cases/{cid}", headers=m).json()
        _, _, pid, tok = detail["pay_link"].split("/")
        amount = detail["case"]["overdue_amount"]
        ref = c.post(f"/api/pay/{pid}/{tok}", json={"amount": amount}).json()["txn_ref"]
        assert c.get(f"/api/cases/{cid}", headers=m).json()["case"]["status"] != "paid"  # pending is not paid
        assert c.post(f"/api/payments/{ref}/confirm", headers=m).json()["paid"] is True
        assert c.post(f"/api/payments/{ref}/confirm", headers=m).json()["already"] is True
        assert c.get(f"/api/cases/{cid}", headers=m).json()["case"]["status"] == "paid"


def test_promise_validation_and_audit():
    with TestClient(main.app) as c:
        m = login(c, "manager")
        cid = [x for x in c.get("/api/cases", headers=m).json() if x["status"] != "paid"][0]["id"]
        assert c.post(f"/api/cases/{cid}/promise", headers=m, json={"amount": 100, "due": "bad"}).status_code == 422
        assert c.post(f"/api/cases/{cid}/promise", headers=m, json={"amount": 100, "due": "2099-01-01", "ts": 1700000000}).status_code == 200
        audit_rows = c.get("/api/audit", headers=m).json()
        assert any(a["action"] == "promise" and a["role"] == "manager" for a in audit_rows)


def test_blocked_reminder_is_audited(monkeypatch):
    monkeypatch.setattr(main.runner, "in_quiet_hours", lambda h=None: True)
    with TestClient(main.app) as c:
        m = login(c, "manager")
        cid = [x for x in c.get("/api/cases", headers=m).json() if x["status"] != "paid"][0]["id"]
        r = c.post(f"/api/cases/{cid}/remind", headers=m, json={"channel": "sms"})
        assert r.status_code == 409
        audit_rows = c.get("/api/audit", headers=m).json()
        assert any(a["action"] == "reminder_blocked" and "quiet hours" in a["detail"] for a in audit_rows)


def test_per_user_random_salt():
    import db
    with TestClient(main.app):
        users = db.rows("SELECT username, pw FROM users WHERE username IN ('manager', 'agent1')")
        assert len(users) == 2
        assert all("$" in u["pw"] for u in users)
        assert users[0]["pw"] != users[1]["pw"]


def test_dashboard_cost_assumptions():
    with TestClient(main.app) as c:
        m = login(c, "manager")
        r = c.get("/api/dashboard?visit_cost=500&msg_cost=5", headers=m)
        assert r.status_code == 200
        assert r.json()["visit_cost"] == 500 and r.json()["msg_cost"] == 5
        assert c.get("/api/dashboard?visit_cost=-1", headers=m).status_code == 422
