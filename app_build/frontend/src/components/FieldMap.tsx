import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Case } from '../api/client';

interface Visit { case_id: number; lat: number; lng: number; outcome: string }

/** Leaflet + OpenStreetMap. Red = field cases, blue = digital, green = recorded GPS check-ins. */
export function FieldMap({ cases, visits }: { cases: Case[]; visits: Visit[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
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
    cases.filter((c) => c.lat && c.lng && c.status !== 'paid').forEach((c) => {
      L.circleMarker([c.lat, c.lng], { radius: 7, color: c.channel === 'field' ? '#ef4444' : '#3b82f6', fillOpacity: 0.7 })
        .bindPopup(`${c.account_id} · score ${c.score} · ${c.channel}`).addTo(g);
      pts.push([c.lat, c.lng]);
    });
    visits.filter((v) => v.lat && v.lng).forEach((v) => {
      L.circleMarker([v.lat, v.lng], { radius: 5, color: '#22c55e', fillOpacity: 1 }).bindPopup(`Check-in · case ${v.case_id} · ${v.outcome || 'no outcome'}`).addTo(g);
      pts.push([v.lat, v.lng]);
    });
    if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 14 });
  }, [cases, visits]);
  return <div ref={el} className="h-72 w-full rounded-lg lg:h-96" />;
}
