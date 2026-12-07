export function ScoreBadge({ score, channel }: { score: number; channel: string }) {
  const hot = channel === 'field';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold num ${hot ? 'badge-bad' : 'badge-info'}`}>
      <span>Priority {score}</span>
      <span aria-hidden="true">·</span>
      <span>{channel}</span>
    </span>
  );
}
