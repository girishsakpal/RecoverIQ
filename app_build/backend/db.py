"""SQLite data layer (swap for PostgreSQL later; table names follow the concept doc)."""
import os, sqlite3, threading, time

_lock = threading.RLock()


def path():
    u = os.environ.get("DATABASE_URL", "")
    if u.startswith("sqlite:///"):
        return u[len("sqlite:///"):]  # sqlite:////data/x.db -> /data/x.db
    return os.environ.get("RECOVERIQ_DB", os.path.join(os.path.dirname(__file__), "recoveriq.db"))


def _conn():
    c = sqlite3.connect(path(), check_same_thread=False)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA busy_timeout=5000")
    return c


SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE, pw TEXT, role TEXT, pin_code TEXT);
CREATE TABLE IF NOT EXISTS recovery_cases(  -- borrower + loan folded in for the MVP; one row per account
  id INTEGER PRIMARY KEY, account_id TEXT UNIQUE NOT NULL, borrower_name TEXT, phone TEXT, pin_code TEXT,
  loan_type TEXT, overdue_amount REAL, missed_emis INTEGER, dpd INTEGER, lat REAL, lng REAL,
  status TEXT DEFAULT 'open', score REAL DEFAULT 0, reasons TEXT DEFAULT '', channel TEXT DEFAULT 'digital',
  agent_id INTEGER, created REAL);
CREATE TABLE IF NOT EXISTS risk_scores(id INTEGER PRIMARY KEY, case_id INTEGER, score REAL, reasons TEXT, ts REAL);
CREATE TABLE IF NOT EXISTS case_assignments(id INTEGER PRIMARY KEY, case_id INTEGER, agent_id INTEGER, by_user TEXT, ts REAL);
CREATE TABLE IF NOT EXISTS visit_logs(id INTEGER PRIMARY KEY, case_id INTEGER, agent_id INTEGER, lat REAL, lng REAL, outcome TEXT, ts REAL);
CREATE TABLE IF NOT EXISTS communication_logs(id INTEGER PRIMARY KEY, case_id INTEGER, channel TEXT, msg TEXT, simulated INTEGER DEFAULT 1, ts REAL);
CREATE TABLE IF NOT EXISTS borrower_notes(id INTEGER PRIMARY KEY, case_id INTEGER, user_id INTEGER, text TEXT, sentiment TEXT, ts REAL);
CREATE TABLE IF NOT EXISTS payment_transactions(id INTEGER PRIMARY KEY, case_id INTEGER, amount REAL, txn_ref TEXT UNIQUE, status TEXT DEFAULT 'pending', ts REAL);
CREATE TABLE IF NOT EXISTS payment_promises(id INTEGER PRIMARY KEY, case_id INTEGER, amount REAL, due TEXT, status TEXT DEFAULT 'pending', ts REAL);
CREATE TABLE IF NOT EXISTS escalations(id INTEGER PRIMARY KEY, case_id INTEGER, reason TEXT, owner TEXT, status TEXT DEFAULT 'open', ts REAL);
CREATE TABLE IF NOT EXISTS audit_logs(id INTEGER PRIMARY KEY, user TEXT, role TEXT DEFAULT '', action TEXT, case_id INTEGER, detail TEXT, ts REAL);
"""


def init():
    with _lock:
        c = _conn()
        try:
            c.execute("PRAGMA journal_mode=WAL")
            c.executescript(SCHEMA)
            cols = {r["name"] for r in c.execute("PRAGMA table_info(audit_logs)").fetchall()}
            if "role" not in cols:
                c.execute("ALTER TABLE audit_logs ADD COLUMN role TEXT DEFAULT ''")
            c.commit()
        finally:
            c.close()


def rows(sql, a=()):
    with _lock:
        c = _conn()
        try:
            return [dict(r) for r in c.execute(sql, a).fetchall()]
        finally:
            c.close()


def one(sql, a=()):
    r = rows(sql, a)
    return r[0] if r else None


def run(sql, a=()):
    with _lock:
        c = _conn()
        try:
            cur = c.execute(sql, a); c.commit(); return cur.lastrowid
        finally:
            c.close()


def audit(user, action, case_id=None, detail="", role=""):
    run("INSERT INTO audit_logs(user,role,action,case_id,detail,ts) VALUES(?,?,?,?,?,?)", (user, role, action, case_id, detail, time.time()))


def reset():
    with _lock:
        c = _conn()
        try:
            for t in ("audit_logs", "escalations", "payment_promises", "payment_transactions", "borrower_notes",
                      "communication_logs", "visit_logs", "case_assignments", "risk_scores", "recovery_cases"):
                c.execute(f"DELETE FROM {t}")
            c.commit()
        finally:
            c.close()
