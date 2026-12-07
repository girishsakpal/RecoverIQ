import { useEffect, useState } from 'react';
import { api } from '../api/client';

export function SentimentPanel() {
  const [agg, setAgg] = useState<Record<string, Record<string, number>>>({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  useEffect(() => {
    setLoading(true);
    api.sentiment().then((r) => { setAgg(r); setErr(''); }).catch((e: Error) => setErr(e.message)).finally(() => setLoading(false));
  }, []);
  const entries = Object.entries(agg);
  return (
    <section className="card overflow-x-auto" aria-labelledby="sentiment-heading">
      <h2 id="sentiment-heading" className="text-base font-semibold">Aggregated sentiment by PIN region</h2>
      <p className="mut mb-3">Indicator only. Not proof of intent or financial condition. No individual borrower data shown.</p>
      {loading && <div className="mut">Loading regional sentiment…</div>}
      {err && <div role="alert" className="banner-err mb-2">Unable to load sentiment summary: {err}</div>}
      {!loading && !err && entries.length === 0 && <div className="mut">No borrower notes recorded yet. Sentiment appears once field or call notes are saved.</div>}
      {!loading && entries.length > 0 && (
        <table>
          <thead>
            <tr><th>PIN prefix</th><th className="text-right">Positive</th><th className="text-right">Neutral</th><th className="text-right">Negative</th></tr>
          </thead>
          <tbody>
            {entries.map(([k, v]) => (
              <tr key={k}>
                <td className="mono">{k || 'Unknown'}</td>
                <td className="num text-right">{v.positive}</td>
                <td className="num text-right">{v.neutral}</td>
                <td className="num text-right">{v.negative}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
