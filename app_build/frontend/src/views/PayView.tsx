import { useCallback, useEffect, useState } from 'react';
import { api, type PayInfo } from '../api/client';

export function PayView() {
  const [, , cid, token] = location.pathname.split('/');
  const [info, setInfo] = useState<PayInfo | null>(null), [amt, setAmt] = useState(''), [msg, setMsg] = useState('');
  const load = useCallback(() => api.payInfo(cid, token).then((i) => { setInfo(i); setAmt(String(i.amount)); }).catch(() => setMsg('This link is invalid.')), [cid, token]);
  useEffect(() => { void load(); }, [load]);
  const pay = async () => {
    try { const r = await api.payStart(cid, token, Number(amt)); setMsg(`Payment ${r.txn_ref} is pending gateway confirmation.`); await load(); } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <div className="mx-auto mt-16 max-w-sm card">
      <h1 className="text-lg font-bold">Pay overdue amount</h1>
      {info && (info.status === 'paid'
        ? <p>Paid. Thank you. Receipt: {info.payments.filter((p) => p.status === 'success').map((p) => p.txn_ref).join(', ')}</p>
        : <><p className="mut">Hello {info.name}. Outstanding: Rs {info.amount.toLocaleString('en-IN')}</p>
            <div className="mt-2 flex gap-2"><input className="inp" type="number" value={amt} onChange={(e) => setAmt(e.target.value)} /><button className="btn" onClick={pay}>Pay (sandbox)</button></div></>)}
      {info?.payments.map((p) => <div key={p.txn_ref} className="mut">{p.txn_ref} · {p.status}</div>)}
      {msg && <p className="mt-2 text-sm">{msg}</p>}
      <p className="mut mt-3">Sandbox only. To dispute, contact your lender.</p>
    </div>
  );
}
