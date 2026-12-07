import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { api, type CaseDetail as CD } from '../api/client';
import { useStore } from '../store/useStore';
import { cacheDetail, cachedDetail, queued, queuedJobs, submit, type JobIn } from '../store/offline';
import { ScoreBadge } from '../components/ScoreBadge';
import { SimulatedTag } from '../components/SimulatedTag';
import { VoiceButton } from '../components/VoiceButton';

const fmt = (t: number) => new Date(t * 1000).toLocaleString('en-IN');

export function CaseDetail({ id }: { id: number }) {
  const { user, select, load, say, tick, online } = useStore();
  const [d, setD] = useState<CD | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [agents, setAgents] = useState<{ id: number; username: string }[]>([]);
  const [note, setNote] = useState('');
  const [dispute, setDispute] = useState(false);
  const [outcome, setOutcome] = useState('');
  const [amt, setAmt] = useState('');
  const [due, setDue] = useState('');
  const [channel, setChannel] = useState('sms');
  const [formErr, setFormErr] = useState('');
  const [formOk, setFormOk] = useState('');
  const [busy, setBusy] = useState(false);

  const noteRef = useRef<HTMLTextAreaElement>(null);
  const amtRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const x = await api.detail(id);
      cacheDetail(id, x);
      setD(x);
      setLoadErr('');
    } catch (e) {
      if (e instanceof TypeError) {
        const c = cachedDetail(id);
        if (c) { setD(c); setLoadErr(''); }
        else setLoadErr('You are offline and this case has not been cached on this device yet.');
      } else {
        setLoadErr((e as Error).message);
      }
    }
  }, [id]);

  useEffect(() => { void refresh(); }, [refresh, tick]);
  useEffect(() => {
    if (user?.role === 'manager' && online) api.agents().then(setAgents).catch(() => undefined);
  }, [user, online]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setFormErr(''); setFormOk(''); setBusy(true);
    try { await fn(); setFormOk(ok); say(ok); await refresh(); await load(); }
    catch (e) { setFormErr((e as Error).message); }
    finally { setBusy(false); }
  };

  // Note, check-in, and promise pass client validation before entering the offline sync queue.
  const send = async (j: JobIn, ok: string, after?: () => void) => {
    setFormErr(''); setFormOk(''); setBusy(true);
    try {
      const r = await submit(j);
      const msg = r === 'queued' ? 'Offline: saved on this device and queued for sync.' : ok;
      setFormOk(msg);
      say(msg);
      useStore.setState({ queue: queued() });
      after?.();
      await refresh();
      await load();
    } catch (e) {
      setFormErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (loadErr && !d) {
    return (
      <div>
        <button type="button" className="btn ghost mb-3 inline-flex items-center gap-1.5" onClick={() => select(null)}>
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </button>
        <div role="alert" className="banner-err">{loadErr}</div>
      </div>
    );
  }
  if (!d) return <div className="mut">Loading case details…</div>;

  const c = d.case;
  const canAct = user?.role !== 'executive' && c.status !== 'paid';
  const localQueued = queuedJobs(id);

  const checkin = () => {
    if (!navigator.geolocation) { setFormErr('GPS is not supported by this browser.'); return; }
    setFormErr(''); setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => void send({ kind: 'checkin', id, lat: p.coords.latitude, lng: p.coords.longitude, outcome }, 'Visit checked in (GPS + timestamp recorded)', () => setOutcome('')),
      () => { setBusy(false); setFormErr('GPS location unavailable; allow location access to record a field check-in.'); }
    );
  };

  const suggest = async () => {
    if (!note.trim()) { setFormErr('Enter or dictate a borrower note first to extract promise fields.'); return; }
    setFormErr(''); setBusy(true);
    try {
      const r = await api.extract(id, note);
      if (r.amount) setAmt(String(r.amount));
      if (r.due) setDue(r.due);
      setFormOk('Suggested promise fields filled from note — please verify and confirm.');
    } catch (e) {
      setFormErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submitPromise = () => {
    void send(
      { kind: 'promise', id, amount: Number(amt), due },
      'Payment promise recorded',
      () => { setAmt(''); setDue(''); }
    );
  };

  return (
    <div className={canAct ? 'pb-20 sm:pb-0' : ''}>
      <button type="button" className="btn ghost mb-3 inline-flex items-center gap-1.5" onClick={() => select(null)}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to {user?.role === 'agent' ? 'worklist' : 'dashboard'}
      </button>

      <div className="grid items-start gap-x-4 lg:grid-cols-2">
        <div className="min-w-0">
          <section className="card" aria-labelledby="case-summary-heading">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 id="case-summary-heading" className="text-lg font-bold">{c.borrower_name}</h1>
                <div className="mut mono">{c.account_id} · Status: {c.status}</div>
              </div>
              <ScoreBadge score={c.score} channel={c.channel} />
            </div>
            <div className="mut num mt-2">
              {c.loan_type} · PIN {c.pin_code} · {c.phone} · DPD {c.dpd} · Missed EMIs {c.missed_emis} · Rs {c.overdue_amount.toLocaleString('en-IN')}
            </div>
            <p className="mt-2 text-sm">{c.reasons}</p>
            <p className="mt-2 text-sm">
              <strong>Next best action:</strong> {d.next_best_action.action}{' '}
              <span className="mut">— {d.next_best_action.why}{d.next_best_action.human_review ? ' (human review)' : ''}</span>
            </p>
            {user?.role === 'manager' && (
              <div className="mt-3">
                <label htmlFor="assign-agent" className="lbl">Assigned field agent</label>
                <select id="assign-agent" className="inp" disabled={busy || !online} value={c.agent_id ?? ''} onChange={(e) => void act(() => api.assign(id, Number(e.target.value)), 'Case reassigned')}>
                  <option value="">Unassigned</option>
                  {agents.map((a) => <option key={a.id} value={a.id}>{a.username}</option>)}
                </select>
              </div>
            )}
          </section>

          {localQueued.length > 0 && (
            <section className="card" aria-label="Queued offline updates">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">Pending sync on this device</h2>
                <span className="badge-warn rounded px-2 py-0.5 text-xs font-semibold num">Queued ({localQueued.length})</span>
              </div>
              <div className="mt-2 space-y-1">
                {localQueued.map((j, idx) => (
                  <div key={idx} className="mut flex items-center justify-between gap-2">
                    <span>{j.kind === 'note' ? `Note: ${j.text.slice(0, 40)}` : j.kind === 'checkin' ? `Check-in: ${j.outcome || 'GPS logged'}` : `Promise: Rs ${j.amount} by ${j.due}`}</span>
                    <span className="badge-warn rounded px-1.5 py-0.5 text-[10px] font-semibold">Queued</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {formErr && <div role="alert" aria-live="polite" className="banner-err mb-3">{formErr}</div>}
          {formOk && <div role="status" aria-live="polite" className="banner-ok mb-3">{formOk}</div>}

          {canAct && (
            <div className="space-y-3">
              {!online && (
                <div className="banner-warn">
                  Offline mode: check-ins, notes, and promises are saved locally and sync automatically when online. Digital reminders require a connection.
                </div>
              )}

              <section className="card" aria-labelledby="checkin-heading">
                <h2 id="checkin-heading" className="mb-2 font-semibold">Field check-in</h2>
                <label htmlFor="visit-outcome" className="lbl">Visit outcome</label>
                <div className="flex flex-wrap gap-2">
                  <input id="visit-outcome" className="inp flex-1" placeholder="e.g. Borrower met, requested 3 days" value={outcome} onChange={(e) => setOutcome(e.target.value)} />
                  <button type="button" className="btn" disabled={busy} onClick={checkin}>GPS check-in</button>
                </div>
              </section>

              <section className="card" aria-labelledby="notes-heading">
                <h2 id="notes-heading" className="mb-2 font-semibold">Borrower notes &amp; voice dictation</h2>
                <label htmlFor="borrower-note" className="lbl">Borrower&apos;s own words (type or dictate)</label>
                <textarea id="borrower-note" ref={noteRef} className="inp w-full" rows={3} placeholder="Record borrower response accurately" value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <VoiceButton onText={(t) => setNote((n) => (n ? `${n} ${t}` : t))} />
                  <label className="mut inline-flex items-center gap-1.5">
                    <input type="checkbox" checked={dispute} onChange={(e) => setDispute(e.target.checked)} />
                    <span>Mark borrower dispute (routes to manager)</span>
                  </label>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn" disabled={busy} onClick={() => void send({ kind: 'note', id, text: note, dispute }, 'Note saved', () => { setNote(''); setDispute(false); })}>
                    Save note
                  </button>
                  <button type="button" className="btn ghost" disabled={!online || busy} onClick={suggest}>
                    Suggest promise fields
                  </button>
                </div>
              </section>

              <section className="card" aria-labelledby="promise-heading">
                <h2 id="promise-heading" className="mb-2 font-semibold">Promise to pay</h2>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label htmlFor="promise-amount" className="lbl">Promised amount (Rs)</label>
                    <input id="promise-amount" ref={amtRef} className="inp num w-full" type="number" min="1" step="any" placeholder="e.g. 5000" value={amt} onChange={(e) => setAmt(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="promise-due" className="lbl">Promised due date</label>
                    <input id="promise-due" className="inp w-full" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
                  </div>
                </div>
                <button type="button" className="btn mt-3" disabled={busy} onClick={submitPromise}>Record promise</button>
              </section>

              <section className="card" aria-labelledby="reminder-heading">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 id="reminder-heading" className="font-semibold">Digital reminder</h2>
                  <SimulatedTag label="SIMULATED" />
                </div>
                <label htmlFor="reminder-channel" className="lbl">Channel (enforces quiet hours &amp; 7-day cap)</label>
                <div className="flex flex-wrap items-center gap-2">
                  <select id="reminder-channel" className="inp" value={channel} onChange={(e) => setChannel(e.target.value)}>
                    <option value="sms">SMS</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">Email</option>
                  </select>
                  <button type="button" className="btn" disabled={!online || busy} onClick={() => void act(() => api.remind(id, channel), 'Reminder logged (simulated send)')}>
                    Send reminder + pay link
                  </button>
                  <a className="mut underline" href={d.pay_link} target="_blank" rel="noreferrer">Open borrower pay page</a>
                </div>
              </section>
            </div>
          )}

          <section className="card" aria-labelledby="payments-heading">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 id="payments-heading" className="font-semibold">Payments</h2>
              <SimulatedTag label="SANDBOX" />
            </div>
            {d.payments.length === 0 && <div className="mut">No payment transactions initiated yet.</div>}
            <div className="space-y-2">
              {d.payments.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="num">
                    <span className="mono">{p.txn_ref}</span> · Rs {p.amount.toLocaleString('en-IN')} ·{' '}
                    <strong>{p.status === 'pending' ? 'Awaiting gateway confirmation' : p.status}</strong>
                  </span>
                  {p.status === 'pending' && user?.role !== 'executive' && (
                    <button type="button" className="btn ghost" disabled={!online || busy} onClick={() => void act(() => api.confirm(p.txn_ref), 'Gateway confirmation recorded')}>
                      Simulate gateway confirm
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="mut mt-2">A case is marked paid only after verified gateway confirmation.</div>
          </section>

          <section className="card" aria-labelledby="promises-heading">
            <h2 id="promises-heading" className="mb-2 font-semibold">Promises</h2>
            {d.promises.length === 0 && <div className="mut">No payment promises recorded.</div>}
            <div className="space-y-1">
              {d.promises.map((p) => (
                <div key={p.id} className="text-sm num">
                  Rs {p.amount.toLocaleString('en-IN')} by {p.due} — <strong>{p.status}</strong>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="min-w-0">
          <section className="card" aria-labelledby="history-heading">
            <h2 id="history-heading" className="mb-2 font-semibold">Case history</h2>
            <h3 className="lbl mt-2">Notes (sentiment is an indicator only)</h3>
            {d.notes.length === 0 && <div className="mut">No notes recorded.</div>}
            <div className="space-y-1">
              {d.notes.map((n) => (
                <div key={n.id} className="text-sm">
                  <span className="mut num">{fmt(n.ts)}</span> · {n.text} <span className="mut">(indicator: {n.sentiment})</span>
                </div>
              ))}
            </div>

            <h3 className="lbl mt-4">Field visits</h3>
            {d.visits.length === 0 && <div className="mut">No GPS check-ins recorded.</div>}
            <div className="space-y-1">
              {d.visits.map((v) => (
                <div key={v.id} className="mut num">{fmt(v.ts)} · {v.lat.toFixed(4)}, {v.lng.toFixed(4)} · {v.outcome || 'no outcome'}</div>
              ))}
            </div>

            <h3 className="lbl mt-4">Messages</h3>
            {d.comms.length === 0 && <div className="mut">No reminders sent.</div>}
            <div className="space-y-1">
              {d.comms.map((m) => <div key={m.id} className="mut num">{fmt(m.ts)} · {m.msg}</div>)}
            </div>
          </section>

          <section className="card" aria-labelledby="case-audit-heading">
            <h2 id="case-audit-heading" className="mb-2 font-semibold">Audit trail</h2>
            {d.audit.length === 0 && <div className="mut">No audit entries yet.</div>}
            <div className="space-y-1">
              {d.audit.map((a) => (
                <div key={a.id} className="mut num">
                  {fmt(a.ts)} · {a.user}{a.role ? ` (${a.role})` : ''}: {a.action} {a.detail}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {canAct && (
        <div className="fixed inset-x-0 bottom-0 z-[1050] flex gap-2 border-t border-[var(--line)] bg-[var(--panel)] p-2 sm:hidden">
          <button type="button" className="btn flex-1" disabled={busy} onClick={checkin}>Check-in</button>
          <button type="button" className="btn ghost flex-1" onClick={() => noteRef.current?.focus()}>Note</button>
          <button type="button" className="btn ghost flex-1" onClick={() => amtRef.current?.focus()}>Promise</button>
        </div>
      )}
    </div>
  );
}
