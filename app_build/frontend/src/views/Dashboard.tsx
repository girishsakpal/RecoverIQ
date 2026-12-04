import { useEffect, useRef, useState } from 'react';
import { api, type Dashboard as Dash } from '../api/client';
import { useStore } from '../store/useStore';
import { ScoreBadge } from '../components/ScoreBadge';
import { SimulatedTag } from '../components/SimulatedTag';
import { FieldMap } from '../components/FieldMap';
import { ActivityFeed } from '../panels/ActivityFeed';

function K({ l, v }: { l: string; v: string | number }) {
  return <div className="card" style={{ marginBottom: 0 }}><div className="text-xl font-bold">{v}</div><div className="mut">{l}</div></div>;
}
const rs = (n: number) => `Rs ${n.toLocaleString('en-IN')}`;

export function Dashboard() {
  const { user, cases, select, load, say, tick } = useStore();
  const [d, setD] = useState<Dash | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { api.dashboard().then(setD).catch(() => undefined); }, [tick]);
  const act = async (fn: () => Promise<string>) => {
    try { say(await fn()); await load(); } catch (e) { say((e as Error).message); }
  };
  const [status, setStatus] = useState('');
  const summary = (r: { new: number; updated: number; errors: string[] }) =>
    `Imported ${r.new} new, ${r.updated} updated${r.errors.length ? `, ${r.errors.length} skipped: ${r.errors[0]}` : ''}. Now click "Score & route".`;
  const run = async (label: string, fn: () => Promise<{ new: number; updated: number; errors: string[] }>) => {
    setStatus(label);
    try { setStatus(summary(await fn())); await load(); } catch (e) { setStatus(`Failed: ${(e as Error).message}`); }
  };
  const doImport = () => {
    const f = file.current?.files?.[0];
    if (!f) { setStatus('Pick a .csv file first, then click Import CSV.'); return; }
    void run(`Uploading ${f.name}…`, () => api.importCsv(f));
  };
  return (
    <div>
      {d && (
        <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <K l="Cases" v={d.total} /><K l="Outstanding" v={rs(d.outstanding)} /><K l="Collected" v={rs(d.collected)} />
          <K l="Collection rate" v={`${d.collection_rate}%`} />
          <K l="Promise fulfilment" v={d.promise_fulfilment === null ? '-' : `${d.promise_fulfilment}%`} />
          <K l="Cost / recovery (assumed rates)" v={d.cost_per_recovery === null ? '-' : rs(d.cost_per_recovery)} />
        </div>
      )}
      {d?.simulated && <div className="mut mb-2">Demo data <SimulatedTag label="SYNTHETIC" /> Metrics are not measured real-world outcomes.</div>}
      {user?.role === 'manager' && (
        <div className="card flex flex-wrap items-center gap-2">
          <input ref={file} type="file" accept=".csv" className="mut max-w-full" />
          <button className="btn" onClick={doImport}>Import CSV</button>
          <button className="btn ghost" onClick={() => void run('Loading sample accounts…', api.loadSample)}>Load sample data</button>
          {status && <div className="mut w-full">{status}</div>}
          <button className="btn" onClick={() => act(async () => { const r = await api.score(); return `Scored ${r.scored} cases`; })}>Score &amp; route</button>
          <button className="btn" onClick={() => act(async () => { const r = await api.allocate(); return `Allocated ${r.allocated} field cases`; })}>Allocate field cases</button>
          <button className="btn ghost" onClick={() => act(async () => { const r = await api.checkPromises(); return `${r.flagged} promise(s) flagged for review`; })}>Check promises</button>
        </div>
      )}
      <div className="grid items-start gap-x-4 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <div className="card overflow-x-auto"><b>Priority queue</b>
            <table><thead><tr><th>Account</th><th>Borrower</th><th>PIN</th><th>DPD</th><th>Overdue</th><th>Score</th><th>Status</th><th>Agent</th></tr></thead>
              <tbody>{cases.map((c) => (
                <tr key={c.id} className="cursor-pointer" onClick={() => select(c.id)}>
                  <td>{c.account_id}</td><td>{c.borrower_name}</td><td>{c.pin_code}</td><td>{c.dpd}</td><td>{c.overdue_amount.toLocaleString('en-IN')}</td>
                  <td><ScoreBadge score={c.score} channel={c.channel} /></td><td>{c.status}</td><td>{c.agent ?? ''}</td>
                </tr>))}</tbody></table>
          </div>
          {d && (
            <div className="card overflow-x-auto"><b>Ageing (open cases)</b>: {Object.entries(d.ageing).map(([k, v]) => <span key={k} className="mr-3 mut">{k}: {v}</span>)}
              <table className="mt-2"><thead><tr><th>Agent</th><th>Cases</th><th>Visits</th></tr></thead>
                <tbody>{d.agents.map((a) => <tr key={a.username}><td>{a.username}</td><td>{a.cases}</td><td>{a.visits}</td></tr>)}</tbody></table>
              <div className="mut mt-2">Cost uses configured per-visit and per-message rates (assumptions, not accounting data).</div>
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="card"><b>Field map</b> <span className="mut">red field · blue digital · green check-ins</span>
            <div className="mt-2"><FieldMap cases={cases} visits={d?.field_activity ?? []} /></div></div>
          <ActivityFeed />
        </div>
      </div>
    </div>
  );
}
