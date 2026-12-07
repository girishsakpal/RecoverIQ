import { useEffect, useState } from 'react';
import { api, type AuditRow } from '../api/client';

export function AuditPanel() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  useEffect(() => {
    setLoading(true);
    api.audit().then((r) => { setRows(r); setErr(''); }).catch((e: Error) => setErr(e.message)).finally(() => setLoading(false));
  }, []);
  return (
    <section className="card overflow-x-auto" aria-labelledby="audit-log-heading">
      <h2 id="audit-log-heading" className="mb-2 text-base font-semibold">Audit log</h2>
      {loading && <div className="mut">Loading audit entries…</div>}
      {err && <div role="alert" className="banner-err mb-2">Unable to load audit log: {err}</div>}
      {!loading && !err && rows.length === 0 && <div className="mut">No audit entries recorded yet.</div>}
      {!loading && rows.length > 0 && (
        <table>
          <thead>
            <tr><th>Time</th><th>User</th><th>Role</th><th>Case</th><th>Action</th><th>Detail</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="num">{new Date(r.ts * 1000).toLocaleString('en-IN')}</td>
                <td>{r.user}</td>
                <td>{r.role || '-'}</td>
                <td className="num">{r.case_id ?? '-'}</td>
                <td>{r.action}</td>
                <td>{r.detail || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
