"""Assistive helpers. Everything here SUGGESTS; a human confirms. Rule-based so it works offline."""
import re
from datetime import date, timedelta
import db

POS = ("will pay", "salary", "paid", "sorry", "arrange", "next week", "tomorrow")
NEG = ("refuse", "cannot", "can't", "lost job", "no money", "dispute", "angry", "not my loan")


def sentiment(text):
    t = text.lower()
    s = sum(w in t for w in POS) - sum(w in t for w in NEG)
    return "positive" if s > 0 else "negative" if s < 0 else "neutral"  # indicator only


def extract_fields(text):
    """Voice-to-case candidates (agent must confirm). Handles 'Rs 5000', '5,000', 'tomorrow', 'in 3 days', dd/mm."""
    t = text.lower(); out = {"amount": None, "due": None, "reason": None}
    m = re.search(r"(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d+)?)|([\d,]{3,})\s*(?:rupees|rs)", t)
    if m: out["amount"] = float((m.group(1) or m.group(2)).replace(",", ""))
    today = date.today()
    if "tomorrow" in t: out["due"] = (today + timedelta(days=1)).isoformat()
    elif (m := re.search(r"in (\d+) days?", t)): out["due"] = (today + timedelta(days=int(m.group(1)))).isoformat()
    elif "next week" in t: out["due"] = (today + timedelta(days=7)).isoformat()
    elif (m := re.search(r"(\d{1,2})/(\d{1,2})(?:/(\d{2,4}))?", t)):
        try:
            y = int(m.group(3) or today.year); y += 2000 if y < 100 else 0
            out["due"] = date(y, int(m.group(2)), int(m.group(1))).isoformat()
        except ValueError: pass
    for k in ("job", "medical", "salary", "business", "family"):
        if k in t: out["reason"] = k; break
    return out


def next_best_action(c):
    now_ts = __import__("time").time()
    if c["status"] == "paid": return {"action": "No action", "why": "Payment confirmed by gateway.", "human_review": False}
    if c["status"] == "disputed": return {"action": "Route dispute to manager", "why": "Borrower dispute is recorded.", "human_review": True}
    if c["status"] == "escalated": return {"action": "Manager review before next contact", "why": "A promise was missed; no automatic aggressive action.", "human_review": True}
    pend = db.one("SELECT * FROM payment_promises WHERE case_id=? AND status='pending' ORDER BY due LIMIT 1", (c["id"],))
    if pend: return {"action": "Friendly reminder before promised date", "why": f"Promise of Rs {pend['amount']:,.0f} due {pend['due']}.", "human_review": True}
    if c["channel"] == "field":
        v = db.one("SELECT ts FROM visit_logs WHERE case_id=? ORDER BY ts DESC LIMIT 1", (c["id"],))
        if not v or now_ts - v["ts"] > 7 * 86400: return {"action": "Schedule field visit", "why": "High priority and no visit in 7 days.", "human_review": True}
    if not db.one("SELECT 1 FROM communication_logs WHERE case_id=?", (c["id"],)): return {"action": "Send digital reminder with pay link", "why": "No outreach yet.", "human_review": True}
    return {"action": "Follow-up call", "why": "Outreach done; no response recorded.", "human_review": True}


def allocate_case(case_id):
    """PIN match first, then lowest open workload. Returns agent_id or None."""
    c = db.one("SELECT * FROM recovery_cases WHERE id=?", (case_id,))
    ags = db.rows("SELECT * FROM users WHERE role='agent'")
    if not ags: return None
    load = lambda u: db.one("SELECT COUNT(*) n FROM recovery_cases WHERE agent_id=? AND status!='paid'", (u["id"],))["n"]
    pool = [u for u in ags if u["pin_code"] == c["pin_code"]] or ags
    return min(pool, key=load)["id"]
