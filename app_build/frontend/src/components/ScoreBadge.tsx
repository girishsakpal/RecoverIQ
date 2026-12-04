export function ScoreBadge({ score, channel }: { score: number; channel: string }) {
  const hot = channel === 'field';
  return (
    <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: hot ? '#5c1f1f' : '#1f3d5c', color: hot ? '#ffb4b4' : '#b4d6ff' }}>
      {score} · {channel}
    </span>
  );
}
