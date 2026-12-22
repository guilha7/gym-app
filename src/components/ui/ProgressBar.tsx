interface ProgressBarProps {
  value: number;
  max: number;
  colorClass?: string;
  heightClass?: string;
}

export function ProgressBar({
  value,
  max,
  colorClass = 'bg-emerald-500',
  heightClass = 'h-2',
}: ProgressBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`w-full overflow-hidden rounded-full bg-zinc-800/90 ${heightClass}`}>
      <div
        className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
