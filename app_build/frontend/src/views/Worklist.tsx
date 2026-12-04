import { useStore } from '../store/useStore';
import { ScoreBadge } from '../components/ScoreBadge';

export function Worklist() {
  const { cases, select, online } = useStore();
  return (
    <div>
      <h2 className="mb-2 text-lg font-semibold">My prioritised worklist {!online && <span className="mut">(offline copy)</span>}</h2>
      {cases.length === 0 && <div className="card mut">No cases assigned.</div>}
      <div className="grid gap-x-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {cases.map((c) => (
          <div key={c.id} className="card cursor-pointer" onClick={() => select(c.id)}>
            <div className="flex items-center justify-between gap-2"><b>{c.borrower_name}</b><ScoreBadge score={c.score} channel={c.channel} /></div>
            <div className="mut">PIN {c.pin_code} · DPD {c.dpd} · Rs {c.overdue_amount.toLocaleString('en-IN')} · {c.phone}</div>
            <div className="mt-1 text-sm">{c.reasons}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
