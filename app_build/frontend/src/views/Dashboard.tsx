import { useEffect, useMemo, useRef, useState } from 'react';
import { api, type Dashboard as Dash } from '../api/client';
import { useStore } from '../store/useStore';
import { ScoreBadge } from '../components/ScoreBadge';
import { SimulatedTag } from '../components/SimulatedTag';
import { FieldMap } from '../components/FieldMap';
import { ActivityFeed } from '../panels/ActivityFeed';

function Kpi({ label, value, simulated }: { label: string; value: string | number; simulated?: boolean }) {
  return (
    <div className="card mb-0">
      <div className="text-xl font-bold num">{value}</div>
      <div className="mut flex flex-wrap items-center">
        <span>{label}</span>
        {simulated && <SimulatedTag label="ASSUMPTION" />}
      </div>
    </div>
  );
}

const rs = (n: number) => `Rs ${n.toLocaleString('en-IN')}`;
type SortKey = 'score' | 'dpd' | 'overdue_amount';

export function Dashboard() {
  const { user, cases, select, load, say, tick } = useStore();
  const [d, setD] = useState<Dash | null>(null);
  const [dashErr, setDashErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | 'field' | 'digital'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortKey, setSortKey] = useState<SortKey>('score');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [visitCost, setVisitCost] = useState<string>('');
  const [msgCost, setMsgCost] = useState<string>('');
  const [appliedRates, setAppliedRates] = useState<{ visit?: number; msg?: number }>({});
  const [rateErr, setRateErr] = useState('');
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.dashboard(appliedRates.visit, appliedRates.msg)
      .then((data) => {
        setD(data); setDashErr('');
        if (visitCost === '' && data.visit_cost !== undefined) setVisitCost(String(data.visit_cost));
        if (msgCost === '' && data.msg_cost !== undefined) setMsgCost(String(data.msg_cost));
      })
      .catch((e: Error) => setDashErr(e.message));
  }, [tick, appliedRates]);

  const applyRates = () => {
    const v = Number(visitCost), m = Number(msgCost);
    if (!Number.isFinite(v) || v < 0 || !Number.isFinite(m) || m < 0) {
      setRateErr('Enter non-negative numbers for per-visit and per-message cost.');
      return;
    }
    setRateErr('');
    setAppliedRates({ visit: v, msg: m });
  };

  const act = async (fn: () => Promise<string>) => {
    setBusy(true);
    try { say(await fn()); await load(); }
    catch (e) { say((e as Error).message); }
    finally { setBusy(false); }
  };

  const summary = (r: { new: number; updated: number; errors: string[] }) =>
    `Imported ${r.new} new, ${r.updated} updated${r.errors.length ? `, ${r.errors.length} skipped: ${r.errors[0]}` : ''}. Next step: click "Score & route".`;

  const runImport = async (label: string, fn: () => Promise<{ new: number; updated: number; errors: string[] }>) => {
    setStatus(label);
    setBusy(true);
    try { setStatus(summary(await fn())); await load(); }
    catch (e) { setStatus(`Failed: ${(e as Error).message}`); }
    finally { setBusy(false); }
  };

  const doImport = () => {
    const f = file.current?.files?.[0];
    if (!f) { setStatus('Choose a .csv file first, then click Import CSV.'); return; }
    void runImport(`Uploading ${f.name}…`, () => api.importCsv(f));
  };

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    else { setSortKey(k); setSortDir('desc'); }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...cases]
      .filter((c) => {
        if (channelFilter !== 'all' && c.channel !== channelFilter) return false;
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (!q) return true;
        return c.account_id.toLowerCase().includes(q) || c.borrower_name.toLowerCase().includes(q) || c.pin_code.includes(q);
      })
      .sort((a, b) => (sortDir === 'desc' ? b[sortKey] - a[sortKey] : a[sortKey] - b[sortKey]));
  }, [cases, query, channelFilter, statusFilter, sortKey, sortDir]);

  return (
    <div>
      {dashErr && <div role="alert" className="banner-err mb-3">Dashboard metrics unavailable: {dashErr}</div>}
      {!d && !dashErr && <div className="mut mb-3">Loading portfolio metrics…</div>}
      {d && (
        <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Kpi label="Cases" value={d.total} />
          <Kpi label="Outstanding" value={rs(d.outstanding)} />
          <Kpi label="Collected" value={rs(d.collected)} />
          <Kpi label="Collection rate" value={`${d.collection_rate}%`} />
          <Kpi label="Promise fulfilment" value={d.promise_fulfilment === null ? '-' : `${d.promise_fulfilment}%`} />
          <Kpi label="Cost / recovery" value={d.cost_per_recovery === null ? '-' : rs(d.cost_per_recovery)} simulated />
        </div>
      )}
      {d?.simulated && (
        <div className="mut mb-3 flex flex-wrap items-center gap-1">
          <span>Demo portfolio active</span>
          <SimulatedTag label="SYNTHETIC" />
          <span>Metrics are simulated demo data, not measured real-world outcomes.</span>
        </div>
      )}

      {user?.role === 'manager' && (
        <section className="card flex flex-wrap items-end gap-3" aria-label="Manager workflow controls">
          <div>
            <label htmlFor="csv-upload" className="lbl">Import overdue accounts (.csv)</label>
            <input id="csv-upload" ref={file} type="file" accept=".csv" className="inp max-w-full" />
          </div>
          <button type="button" className="btn" disabled={busy} onClick={doImport}>Import CSV</button>
          <button type="button" className="btn ghost" disabled={busy} onClick={() => void runImport('Loading sample accounts…', api.loadSample)}>Load sample data</button>
          <button type="button" className="btn" disabled={busy} onClick={() => act(async () => { const r = await api.score(); return `Scored ${r.scored} cases`; })}>Score &amp; route</button>
          <button type="button" className="btn" disabled={busy} onClick={() => act(async () => { const r = await api.allocate(); return `Allocated ${r.allocated} field cases`; })}>Allocate field cases</button>
          <button type="button" className="btn ghost" disabled={busy} onClick={() => act(async () => { const r = await api.checkPromises(); return `${r.flagged} promise(s) flagged for review`; })}>Check promises</button>
          {status && <div role="status" aria-live="polite" className="mut w-full">{status}</div>}
        </section>
      )}

      <div className="grid items-start gap-x-4 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <section className="card" aria-labelledby="queue-heading">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 id="queue-heading" className="text-base font-semibold">Priority queue</h2>
                <p className="mut">Scores indicate recovery priority only, never creditworthiness.</p>
              </div>
              <span className="mut num">{filtered.length} of {cases.length} cases</span>
            </div>

            <div className="mb-3 grid gap-2 sm:grid-cols-3">
              <div>
                <label htmlFor="queue-search" className="lbl">Search account, borrower, or PIN</label>
                <input id="queue-search" className="inp w-full" placeholder="e.g. ACC1001 or 400001" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <div>
                <label htmlFor="queue-channel" className="lbl">Channel</label>
                <select id="queue-channel" className="inp w-full" value={channelFilter} onChange={(e) => setChannelFilter(e.target.value as 'all' | 'field' | 'digital')}>
                  <option value="all">All channels</option>
                  <option value="field">Field</option>
                  <option value="digital">Digital</option>
                </select>
              </div>
              <div>
                <label htmlFor="queue-status" className="lbl">Case status</label>
                <select id="queue-status" className="inp w-full" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="all">All statuses</option>
                  <option value="open">Open</option>
                  <option value="promised">Promised</option>
                  <option value="escalated">Escalated</option>
                  <option value="disputed">Disputed</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Borrower</th>
                    <th>PIN</th>
                    <th className="text-right">
                      <button type="button" className="cursor-pointer font-semibold hover:underline" onClick={() => toggleSort('dpd')}>
                        DPD {sortKey === 'dpd' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                      </button>
                    </th>
                    <th className="text-right">
                      <button type="button" className="cursor-pointer font-semibold hover:underline" onClick={() => toggleSort('overdue_amount')}>
                        Overdue {sortKey === 'overdue_amount' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="cursor-pointer font-semibold hover:underline" onClick={() => toggleSort('score')}>
                        Priority {sortKey === 'score' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                      </button>
                    </th>
                    <th>Status</th>
                    <th>Agent</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={8} className="mut py-4 text-center">
                        {cases.length === 0 ? 'No cases imported yet. Upload a CSV or load sample data above.' : 'No cases match the current search or filters.'}
                      </td>
                    </tr>
                  )}
                  {filtered.map((c) => (
                    <tr
                      key={c.id}
                      className="row-click"
                      tabIndex={0}
                      onClick={() => select(c.id)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(c.id); } }}
                    >
                      <td className="mono">{c.account_id}</td>
                      <td>{c.borrower_name}</td>
                      <td className="num">{c.pin_code}</td>
                      <td className="num text-right">{c.dpd}</td>
                      <td className="num text-right">{c.overdue_amount.toLocaleString('en-IN')}</td>
                      <td><ScoreBadge score={c.score} channel={c.channel} /></td>
                      <td>{c.status}</td>
                      <td>{c.agent ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {d && (
            <section className="card overflow-x-auto" aria-labelledby="ageing-heading">
              <h3 id="ageing-heading" className="mb-2 font-semibold">Ageing (open cases)</h3>
              <div className="mb-3 flex flex-wrap gap-3">
                {Object.entries(d.ageing).map(([k, v]) => (
                  <span key={k} className="mut num">{k} days: <strong>{v}</strong></span>
                ))}
              </div>
              <table>
                <thead><tr><th>Agent</th><th className="text-right">Assigned cases</th><th className="text-right">Visits logged</th></tr></thead>
                <tbody>
                  {d.agents.length === 0 && <tr><td colSpan={3} className="mut">No field agents configured.</td></tr>}
                  {d.agents.map((a) => (
                    <tr key={a.username}>
                      <td>{a.username}</td>
                      <td className="num text-right">{a.cases}</td>
                      <td className="num text-right">{a.visits}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-3 border-t border-[var(--line)] pt-3">
                <div className="mut mb-2 flex flex-wrap items-center">
                  <span>Cost per recovery uses configured per-visit and per-message rate assumptions (not accounting data).</span>
                  <SimulatedTag label="ASSUMPTION" />
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <label htmlFor="visit-cost" className="lbl">Per-visit cost (Rs)</label>
                    <input id="visit-cost" className="inp w-32 num" type="number" min="0" step="1" value={visitCost} onChange={(e) => setVisitCost(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="msg-cost" className="lbl">Per-message cost (Rs)</label>
                    <input id="msg-cost" className="inp w-32 num" type="number" min="0" step="0.5" value={msgCost} onChange={(e) => setMsgCost(e.target.value)} />
                  </div>
                  <button type="button" className="btn ghost" onClick={applyRates}>Apply rates</button>
                </div>
                {rateErr && <div className="mt-1 text-sm text-[var(--bad)]" role="alert">{rateErr}</div>}
              </div>
            </section>
          )}
        </div>

        <div className="min-w-0">
          <section className="card" aria-labelledby="map-heading">
            <h3 id="map-heading" className="font-semibold">Field map</h3>
            <p className="mut mb-2">Red = field cases · blue = digital · green = recorded GPS check-ins</p>
            <FieldMap cases={cases} visits={d?.field_activity ?? []} />
          </section>
          <ActivityFeed />
        </div>
      </div>
    </div>
  );
}
