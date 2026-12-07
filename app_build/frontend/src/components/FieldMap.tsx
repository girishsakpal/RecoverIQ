import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Case } from '../api/client';

interface Visit { case_id: number; lat: number; lng: number; outcome: string }

/** Leaflet + OpenStreetMap paired with a text list of the same recorded visits and mapped cases. */
export function FieldMap({ cases, visits }: { cases: Case[]; visits: Visit[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const mappedCases = cases.filter((c) => c.lat && c.lng && c.status !== 'paid');
  const mappedVisits = visits.filter((v) => v.lat && v.lng);

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current).setView([19.0, 73.0], 8);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(m);
    map.current = m; layer.current = L.layerGroup().addTo(m);
    return () => { m.remove(); map.current = null; layer.current = null; };
  }, []);

  useEffect(() => {
    const g = layer.current, m = map.current;
    if (!g || !m) return;
    g.clearLayers();
    const pts: L.LatLngTuple[] = [];
    mappedCases.forEach((c) => {
      L.circleMarker([c.lat, c.lng], { radius: 7, color: c.channel === 'field' ? '#ef4444' : '#3b82f6', fillOpacity: 0.7 })
        .bindPopup(`${c.account_id} · Priority ${c.score} · ${c.channel}`).addTo(g);
      pts.push([c.lat, c.lng]);
    });
    mappedVisits.forEach((v) => {
      L.circleMarker([v.lat, v.lng], { radius: 5, color: '#22c55e', fillOpacity: 1 })
        .bindPopup(`Check-in · case ${v.case_id} · ${v.outcome || 'no outcome'}`).addTo(g);
      pts.push([v.lat, v.lng]);
    });
    if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 14 });
  }, [mappedCases, mappedVisits]);

  return (
    <div>
      <div ref={el} className="h-72 w-full rounded-lg lg:h-80" aria-label="Map of open cases and recorded field visits" />
      <details className="mt-2">
        <summary className="mut cursor-pointer">Text list of mapped locations ({mappedCases.length} open cases, {mappedVisits.length} check-ins)</summary>
        <div className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
          {mappedVisits.length === 0 && mappedCases.length === 0 && <div className="mut">No coordinates recorded yet.</div>}
          {mappedVisits.map((v, i) => (
            <div key={`v-${i}`} className="mut num">
              Visit · Case #{v.case_id} · {v.lat.toFixed(4)}, {v.lng.toFixed(4)} · {v.outcome || 'no outcome recorded'}
            </div>
          ))}
          {mappedCases.map((c) => (
            <div key={`c-${c.id}`} className="mut num">
              Case {c.account_id} ({c.channel}) · Priority {c.score} · {c.lat.toFixed(4)}, {c.lng.toFixed(4)}
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
