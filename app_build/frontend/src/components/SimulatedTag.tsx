export function SimulatedTag({ label = 'SIMULATED' }: { label?: string }) {
  return <span className="ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold" style={{ background: '#5b4a12', color: '#ffd666' }}>{label}</span>;
}
