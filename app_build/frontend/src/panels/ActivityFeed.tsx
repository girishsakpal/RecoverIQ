import { useStore } from '../store/useStore';

export function ActivityFeed() {
  const { events, wsStatus } = useStore();
  return (
    <div className="card"><b>Live activity</b> <span className="mut">({wsStatus})</span>
      {events.length === 0 && <div className="mut">No events yet.</div>}
      {events.slice(0, 8).map((e, i) => <div key={i} className="mut">{new Date(e.ts * 1000).toLocaleTimeString('en-IN')} · {e.type}{e.case_id ? ` · case ${e.case_id}` : ''} {e.detail}</div>)}
    </div>
  );
}
