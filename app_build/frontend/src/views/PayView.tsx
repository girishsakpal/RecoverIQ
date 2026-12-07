import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, type PayInfo } from '../api/client';
import { SimulatedTag } from '../components/SimulatedTag';

export function PayView() {
  const [, , cid, token] = location.pathname.split('/');
  const [info, setInfo] = useState<PayInfo | null>(null);
  const [amt, setAmt] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    return api.payInfo(cid, token)
      .then((i) => { setInfo(i); setAmt(String(i.amount)); setErr(''); })
      .catch(() => setErr('This payment link is invalid or expired. Please contact your lender for a fresh link.'))
      .finally(() => setLoading(false));
  }, [cid, token]);

  useEffect(() => { void load(); }, [load]);

  const pay = async (e: FormEvent) => {
    e.preventDefault();
    const val = Number(amt);
    if (!info || !Number.isFinite(val) || val <= 0 || val > info.amount) {
      setErr(`Enter an amount between Rs 1 and Rs ${info?.amount.toLocaleString('en-IN') ?? 0}.`);
      return;
    }
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const r = await api.payStart(cid, token, val);
      setMsg(`Reference ${r.txn_ref} created. Awaiting gateway confirmation — your case will close once the payment gateway confirms.`);
      await load();
    } catch (ex) {
      setErr((ex as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto my-12 max-w-md px-4">
      <div className="card">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-bold">Pay overdue amount</h1>
          <SimulatedTag label="SANDBOX" />
        </div>
        {loading && !info && <p className="mut mt-3">Loading payment details…</p>}
        {err && <div role="alert" aria-live="polite" className="banner-err mt-3">{err}</div>}
        {info && (
          info.status === 'paid' ? (
            <div className="banner-ok mt-3">
              <p className="font-semibold">Payment confirmed. Thank you.</p>
              <p className="mt-1 text-xs mono">
                Receipt: {info.payments.filter((p) => p.status === 'success').map((p) => p.txn_ref).join(', ') || 'Recorded'}
              </p>
            </div>
          ) : (
            <form onSubmit={pay} className="mt-3 space-y-3" noValidate>
              <p className="text-sm">
                Hello <strong>{info.name}</strong>. Your current overdue balance is{' '}
                <strong className="num">Rs {info.amount.toLocaleString('en-IN')}</strong>.
              </p>
              <div>
                <label htmlFor="pay-amount" className="lbl">Payment amount (Rs)</label>
                <div className="flex flex-wrap gap-2">
                  <input id="pay-amount" className="inp num flex-1" type="number" min="1" max={info.amount} step="any" value={amt} onChange={(e) => setAmt(e.target.value)} />
                  <button type="submit" className="btn" disabled={busy}>{busy ? 'Submitting…' : 'Pay (sandbox)'}</button>
                </div>
              </div>
            </form>
          )
        )}
        {msg && <div role="status" aria-live="polite" className="banner-warn mt-3">{msg}</div>}
        {info && info.payments.length > 0 && (
          <div className="mt-4 border-t border-[var(--line)] pt-3">
            <h2 className="lbl">Payment attempts</h2>
            <div className="space-y-1">
              {info.payments.map((p) => (
                <div key={p.txn_ref} className="mut num flex justify-between gap-2">
                  <span className="mono">{p.txn_ref}</span>
                  <span>Rs {p.amount.toLocaleString('en-IN')} · {p.status === 'pending' ? 'Awaiting gateway confirmation' : p.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        <p className="mut mt-4">Sandbox simulation only. If you believe this balance is incorrect or wish to raise a dispute, please contact your lender.</p>
      </div>
    </main>
  );
}
