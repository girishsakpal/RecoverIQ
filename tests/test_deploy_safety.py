import os
import sys
import tempfile

_BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app_build", "backend"))
sys.path.insert(0, _BACKEND)
_TMP_DB = os.path.join(tempfile.gettempdir(), "recoveriq_deploy_test.db")
if os.path.exists(_TMP_DB):
    os.remove(_TMP_DB)
os.environ.update(RECOVERIQ_DB=_TMP_DB, DEMO_MODE="true", DEMO_ADMIN_TOKEN="secret-test-token", SECRET_KEY="test-secret", STATIC_DIR="/nonexistent")

from fastapi.testclient import TestClient  # noqa: E402
import main  # noqa: E402
import runner  # noqa: E402


def test_health_config_and_seed():
    with TestClient(main.app) as c:
        assert c.get("/health").json() == {"status": "ok"}
        assert c.get("/api/config").json()["demo_mode"] is True


def test_requires_auth():
    with TestClient(main.app) as c:
        assert c.get("/api/cases").status_code == 401
        assert c.get("/api/cases", headers={"Authorization": "Bearer bad.token"}).status_code == 401


def test_demo_reset_guard():
    with TestClient(main.app) as c:
        assert c.post("/api/demo/reset").status_code == 403
        assert c.post("/api/demo/reset", headers={"X-Demo-Admin-Token": "wrong"}).status_code == 403
        assert c.post("/api/demo/reset", headers={"X-Demo-Admin-Token": "secret-test-token"}).status_code == 200


def test_quiet_hours():
    assert runner.in_quiet_hours(22) and runner.in_quiet_hours(3)
    assert not runner.in_quiet_hours(12)


def test_bad_pay_link_rejected():
    with TestClient(main.app) as c:
        assert c.get("/api/pay/1/not-a-token").status_code == 404
