"""Transparent, configurable recovery-priority rules. NOT a creditworthiness score."""
import os, time
import db

FIELD_THRESHOLD = float(os.environ.get("FIELD_THRESHOLD", "60"))


def compute(c, broken_promises=0):
    pts, why = 0.0, []
    p = min(c["missed_emis"] * 8, 30); pts += p
    if c["missed_emis"] >= 2: why.append(f"{c['missed_emis']} missed EMIs (+{p:.0f})")
    d = min(c["dpd"] / 90 * 35, 35); pts += d
    if c["dpd"] >= 30: why.append(f"{c['dpd']} days past due (+{d:.0f})")
    a = min(c["overdue_amount"] / 200000 * 20, 20); pts += a
    if a >= 5: why.append(f"overdue Rs {c['overdue_amount']:,.0f} (+{a:.0f})")
    if broken_promises: pts += 15; why.append("unfulfilled payment promise (+15)")
    score = round(min(pts, 100), 1)
    channel = "field" if score >= FIELD_THRESHOLD else "digital"
    text = ("High" if channel == "field" else "Lower") + " priority: " + (", ".join(why) or "limited risk signals") + ". Recovery priority only, not a credit score."
    return score, text, channel


def apply(case_id):
    c = db.one("SELECT * FROM recovery_cases WHERE id=?", (case_id,))
    broken = db.one("SELECT COUNT(*) n FROM payment_promises WHERE case_id=? AND status='broken'", (case_id,))["n"]
    s, text, ch = compute(c, broken)
    db.run("UPDATE recovery_cases SET score=?, reasons=?, channel=? WHERE id=?", (s, text, ch, case_id))
    db.run("INSERT INTO risk_scores(case_id,score,reasons,ts) VALUES(?,?,?,?)", (case_id, s, text, time.time()))
    return s
