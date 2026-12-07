export function SimulatedTag({ label = 'SIMULATED' }: { label?: string }) {
  return <span className="badge-sim ml-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide">{label}</span>;
}
