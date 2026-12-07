import { useStore } from '../store/useStore';
import { queuedJobs } from '../store/offline';
import { ScoreBadge } from '../components/ScoreBadge';

export function Worklist() {
  const { cases, select, online } = useStore();
  return (
    <section aria-labelledby="worklist-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 id="worklist-heading" className="text-lg font-semibold">
          My prioritised worklist {!online && <span className="mut">(offline cached copy)</span>}
        </h1>
        <span className="mut num">{cases.length} active case(s)</span>
      </div>
      {cases.length === 0 && (
        <div className="card mut">
          No active cases are currently assigned to you. Ask your manager to run "Allocate field cases" when new accounts are imported.
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {cases.map((c) => {
          const pendingLocal = queuedJobs(c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              className="card mb-0 block w-full text-left transition-colors hover:border-[var(--mut)]"
              onClick={() => select(c.id)}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">{c.borrower_name}</div>
                  <div className="mut mono">{c.account_id} · {c.status}</div>
                </div>
                <ScoreBadge score={c.score} channel={c.channel} />
              </div>
              <div className="mut num mt-2">
                PIN {c.pin_code} · DPD {c.dpd} · Rs {c.overdue_amount.toLocaleString('en-IN')} · {c.phone}
              </div>
              <div className="mt-1.5 text-sm">{c.reasons}</div>
              {pendingLocal > 0 && (
                <div className="badge-warn mt-2 inline-block rounded px-2 py-0.5 text-xs font-semibold num">
                  Queued ({pendingLocal})
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
