import { useCallback, useEffect, useState } from 'react';
import { api, type CaseDetail as CD } from '../api/client';
import { useStore } from '../store/useStore';
import { ScoreBadge } from '../components/ScoreBadge';
import { SimulatedTag } from '../components/SimulatedTag';

const fmt = (t: number) => new Date(t * 1000).toLocaleString('en-IN');

export function CaseDetail({ id }: { id: number }) {
  const { user, select, load, say, tick } = useStore();
  const [d, setD] = useState<CD | null>(null);
  const [agents, setAgents] = useState<{ id: number; username: string }[]>([]);
  const [note, setNote] = useState(''), [dispute, setDispute] = useState(false), [outcome, setOutcome] = useState('');
  const [amt, setAmt] = useState(''), [due, setDue] = useState(''), [channel, setChannel] = useState('sms');
  const refresh = useCallback(() => api.detail(id).then(setD).catch((e: Error) => say(e.message)), [id, say]);
  useEffect(() => { void refresh(); }, [refresh, tick]);
  useEffect(() => { if (user?.role === 'manager') api.agents().then(setAgents).catch(() => undefined); }, [user]);
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); say(ok); await refresh(); await load(); } catch (e) { say((e as Error).message); }
  };
  if (!d) return <div className="mut">Loading…</div>;
  const c = d.case, canAct = user?.role !== 'executive' && c.status !== 'paid';
  const checkin = () => navigator.geolocation
    ? navigator.geolocation.getCurrentPosition(
        (p) => void act(() => api.checkin(id, p.coords.latitude, p.coords.longitude, outcome), 'Checked in (GPS + time stamped)'),
        () => say('GPS unavailable; check-in blocked'))
    : say('GPS unsupported');
  const suggest = async () => {
    try { const r = await api.extract(id, note); if (r.amount) setAmt(String(r.amount)); if (r.due) setDue(r.due); say('Suggested fields filled; please confirm'); } catch (e) { say((e as Error).message); }
  };
  return (
    <div>
      <button className="btn ghost mb-2" onClick={() => select(null)}>← Back</button>
      <div className="card">
        <h2 className="text-lg font-semibold">{c.borrower_name} · {c.account_id} <span className="mut">[{c.status}]</span></h2>
        <div className="mut">{c.loan_type} · PIN {c.pin_code} · {c.phone} · DPD {c.dpd} · Missed EMIs {c.missed_emis} · Rs {c.overdue_amount.toLocaleString('en-IN')}</div>
        <p className="mt-2"><ScoreBadge score={c.score} channel={c.channel} /> {c.reasons}</p>
        <p className="mt-1 text-sm"><b>Next best action:</b> {d.next_best_action.action} <span className="mut">— {d.next_best_action.why}{d.next_best_action.human_review && ' (human review)'}</span></p>
        {user?.role === 'manager' && (
          <select className="inp mt-2" value={c.agent_id ?? ''} onChange={(e) => void act(() => api.assign(id, Number(e.target.value)), 'Reassigned')}>
            <option value="">Unassigned</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.username}</option>)}
          </select>
        )}
      </div>
      {canAct && (
        <div className="card flex flex-col gap-3">
          <div className="flex flex-wrap gap-2"><input className="inp" placeholder="visit outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} /><button className="btn" onClick={checkin}>GPS check-in</button></div>
          <div className="flex flex-col gap-2"><textarea className="inp" rows={2} placeholder="Borrower's own words (type or dictate)" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex flex-wrap items-center gap-2"><label className="mut"><input type="checkbox" checked={dispute} onChange={(e) => setDispute(e.target.checked)} /> dispute</label>
              <button className="btn" onClick={() => void act(() => api.note(id, note, dispute).then(() => { setNote(''); setDispute(false); }), 'Note saved')}>Save note</button>
              <button className="btn ghost" onClick={suggest}>Suggest promise fields</button></div></div>
          <div className="flex flex-wrap gap-2"><input className="inp" type="number" placeholder="amount" value={amt} onChange={(e) => setAmt(e.target.value)} />
            <input className="inp" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            <button className="btn" onClick={() => void act(() => api.promise(id, Number(amt), due), 'Promise recorded')}>Record promise</button></div>
          <div className="flex flex-wrap items-center gap-2"><select className="inp" value={channel} onChange={(e) => setChannel(e.target.value)}><option>sms</option><option>whatsapp</option><option>email</option></select>
            <button className="btn" onClick={() => void act(() => api.remind(id, channel), 'Reminder logged (simulated send)')}>Send reminder + pay link</button>
            <a className="mut underline" href={d.pay_link} target="_blank" rel="noreferrer">Borrower pay page</a></div>
        </div>
      )}
      <div className="card"><b>Payments</b> <SimulatedTag label="SANDBOX" />
        {d.payments.map((p) => <div key={p.id} className="text-sm">{p.txn_ref} · Rs {p.amount} · {p.status}{p.status === 'pending' && user?.role !== 'executive' && <button className="btn ghost ml-2" onClick={() => void act(() => api.confirm(p.txn_ref), 'Gateway confirmation recorded')}>Simulate gateway confirm</button>}</div>)}
        <div className="mut">A case is marked paid only after gateway confirmation.</div></div>
      <div className="card"><b>Promises</b>{d.promises.map((p) => <div key={p.id} className="text-sm">Rs {p.amount} by {p.due} — {p.status}</div>)}</div>
      <div className="card"><b>Notes</b>{d.notes.map((n) => <div key={n.id} className="text-sm">{fmt(n.ts)} · {n.text} <span className="mut">({n.sentiment})</span></div>)}
        <b className="mt-2 block">Visits</b>{d.visits.map((v) => <div key={v.id} className="mut">{fmt(v.ts)} · {v.lat.toFixed(4)},{v.lng.toFixed(4)} · {v.outcome}</div>)}
        <b className="mt-2 block">Messages</b>{d.comms.map((m) => <div key={m.id} className="mut">{fmt(m.ts)} · {m.msg}</div>)}</div>
      <div className="card"><b>Audit trail</b>{d.audit.map((a) => <div key={a.id} className="mut">{fmt(a.ts)} {a.user}: {a.action} {a.detail}</div>)}</div>
    </div>
  );
}
