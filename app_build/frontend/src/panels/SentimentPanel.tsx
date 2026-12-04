import { useEffect, useState } from 'react';
import { api } from '../api/client';

export function SentimentPanel() {
  const [agg, setAgg] = useState<Record<string, Record<string, number>>>({});
  useEffect(() => { api.sentiment().then(setAgg).catch(() => undefined); }, []);
  return (
    <div className="card"><h2 className="font-semibold">Aggregated sentiment by PIN region</h2>
      <p className="mut mb-2">Indicator only. Not proof of intent or financial condition. No individual data shown.</p>
      <table><thead><tr><th>PIN prefix</th><th>Positive</th><th>Neutral</th><th>Negative</th></tr></thead>
        <tbody>{Object.entries(agg).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v.positive}</td><td>{v.neutral}</td><td>{v.negative}</td></tr>)}</tbody></table>
    </div>
  );
}
