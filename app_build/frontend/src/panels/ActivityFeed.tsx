import { useStore } from '../store/useStore';

export function ActivityFeed() {
  const { events, wsStatus } = useStore();
  return (
    <section className="card" aria-labelledby="live-activity-heading">
      <div className="flex items-center justify-between gap-2">
        <h3 id="live-activity-heading" className="font-semibold">Live activity</h3>
        <span className="mut">Socket: {wsStatus}</span>
      </div>
      <div aria-live="polite" aria-atomic="false" className="mt-2 space-y-1">
        {events.length === 0 && <div className="mut">No live events recorded in this session yet.</div>}
        {events.slice(0, 8).map((e, i) => (
          <div key={i} className="mut num">
            {new Date(e.ts * 1000).toLocaleTimeString('en-IN')} · {e.type}{e.case_id ? ` · case #${e.case_id}` : ''} {e.detail}
          </div>
        ))}
      </div>
    </section>
  );
}
