import { useEffect, useState } from 'react';
import { api, type AuditRow } from '../api/client';

export function AuditPanel() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  useEffect(() => { api.audit().then(setRows).catch(() => undefined); }, []);
  return (
    <div className="card overflow-x-auto"><h2 className="mb-2 font-semibold">Audit log</h2>
      <table><thead><tr><th>Time</th><th>User</th><th>Case</th><th>Action</th><th>Detail</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{new Date(r.ts * 1000).toLocaleString('en-IN')}</td><td>{r.user}</td><td>{r.case_id ?? ''}</td><td>{r.action}</td><td>{r.detail}</td></tr>)}</tbody></table>
    </div>
  );
}
