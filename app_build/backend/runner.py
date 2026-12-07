"""Operational workflows: reminders (fair-practice rules), simulated gateway, promise tracking."""
import os, time, uuid
from datetime import datetime, timedelta, timezone, date
import db, scoring

QUIET_START = int(os.environ.get("QUIET_START", "20"))
QUIET_END = int(os.environ.get("QUIET_END", "8"))
MAX_REMINDERS_7D = int(os.environ.get("MAX_REMINDERS_7D", "3"))
TZ_OFFSET_MIN = int(os.environ.get("TZ_OFFSET_MIN", "330"))  # IST


def local_hour():
    return (datetime.now(timezone.utc) + timedelta(minutes=TZ_OFFSET_MIN)).hour


def in_quiet_hours(h=None):
    h = local_hour() if h is None else h
    return h >= QUIET_START or h < QUIET_END


def send_reminder(case, channel, user, link, role=""):
    if channel not in ("sms", "whatsapp", "email"): return False, "Unknown channel"
    if case["status"] == "paid": return False, "Case already paid"
    if in_quiet_hours():
        reason = "Blocked: quiet hours (fair-practice rule)"
        db.audit(user, "reminder_blocked", case["id"], f"{channel}: {reason}", role=role)
        return False, reason
    n = db.one("SELECT COUNT(*) n FROM communication_logs WHERE case_id=? AND ts>?", (case["id"], time.time() - 7 * 86400))["n"]
    if n >= MAX_REMINDERS_7D:
        reason = "Blocked: reminder frequency cap reached"
        db.audit(user, "reminder_blocked", case["id"], f"{channel}: {reason}", role=role)
        return False, reason
    msg = f"[SIMULATED {channel}] Dear {case['borrower_name']}, Rs {case['overdue_amount']:,.0f} is overdue. Pay securely: {link}"
    db.run("INSERT INTO communication_logs(case_id,channel,msg,simulated,ts) VALUES(?,?,?,1,?)", (case["id"], channel, msg, time.time()))
    db.audit(user, "reminder", case["id"], channel, role=role)
    return True, "Reminder logged (simulated send)"


def create_payment(case_id, amount):
    ref = "TXN" + uuid.uuid4().hex[:10].upper()
    db.run("INSERT INTO payment_transactions(case_id,amount,txn_ref,status,ts) VALUES(?,?,?, 'pending',?)", (case_id, amount, ref, time.time()))
    db.audit("borrower", "payment_initiated", case_id, ref, role="borrower")
    return ref


def confirm_payment(ref, user, role=""):
    """Idempotent. A case becomes 'paid' ONLY here, after gateway confirmation."""
    p = db.one("SELECT * FROM payment_transactions WHERE txn_ref=?", (ref,))
    if not p: return None
    if p["status"] == "success": return {"case_id": p["case_id"], "already": True, "paid": False}
    db.run("UPDATE payment_transactions SET status='success' WHERE txn_ref=? AND status='pending'", (ref,))
    c = db.one("SELECT * FROM recovery_cases WHERE id=?", (p["case_id"],))
    total = db.one("SELECT COALESCE(SUM(amount),0) s FROM payment_transactions WHERE case_id=? AND status='success'", (c["id"],))["s"]
    paid = total >= c["overdue_amount"]
    if paid: db.run("UPDATE recovery_cases SET status='paid' WHERE id=?", (c["id"],))
    db.run("UPDATE payment_promises SET status='kept' WHERE case_id=? AND status='pending'", (c["id"],))
    db.audit(user, "payment_confirmed", c["id"], ref, role=role)
    return {"case_id": c["id"], "already": False, "paid": paid}


def check_promises(user="system", role="system"):
    """Missed promise -> manager review. Never an automatic aggressive action."""
    n = 0
    for pr in db.rows("SELECT * FROM payment_promises WHERE status='pending' AND due<?", (date.today().isoformat(),)):
        db.run("UPDATE payment_promises SET status='broken' WHERE id=?", (pr["id"],))
        db.run("UPDATE recovery_cases SET status='escalated' WHERE id=? AND status!='paid'", (pr["case_id"],))
        db.run("INSERT INTO escalations(case_id,reason,owner,ts) VALUES(?,?,?,?)", (pr["case_id"], "broken promise", "manager", time.time()))
        scoring.apply(pr["case_id"]); db.audit(user, "promise_broken", pr["case_id"], "flagged for manager review", role=role); n += 1
    return n
