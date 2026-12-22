import { Plus, Sparkles } from 'lucide-react';
import type { CloseDaySuggestion } from '../../types';
import { formatNumberPT } from '../../lib/utils';

interface CloseTheDayCardProps {
  remainingKcal: number;
  remainingProtein: number;
  suggestions: CloseDaySuggestion[];
  onApplySuggestion: (suggestion: CloseDaySuggestion) => void;
}

export function CloseTheDayCard({
  remainingKcal,
  remainingProtein,
  suggestions,
  onApplySuggestion,
}: CloseTheDayCardProps) {
  if (suggestions.length === 0) return null;

  return (
    <section className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/35 to-zinc-900/90 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-emerald-100">Sugestor &ldquo;Fecha o Dia&rdquo;</h3>
        </div>
        <span className="rounded-lg bg-zinc-950/80 px-2.5 py-1 text-xs font-semibold tabular-nums text-emerald-300">
          Faltam ~{formatNumberPT(Math.max(0, remainingKcal))} kcal
          {remainingProtein > 5 ? ` · ${Math.round(remainingProtein)} g prot` : ''}
        </span>
      </div>

      <div className="space-y-2.5">
        {suggestions.map((sug) => (
          <div
            key={sug.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white">{sug.title}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs tabular-nums text-zinc-400">
                <span className="font-semibold text-emerald-400">
                  +{formatNumberPT(sug.totalCalories)} kcal
                </span>
                <span className="text-sky-300">{sug.totalProtein}g P</span>
                <span>{sug.totalCarbs}g H</span>
                <span>{sug.totalFat}g G</span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">{sug.fitNote}</p>
            </div>
            <button
              type="button"
              onClick={() => onApplySuggestion(sug)}
              className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              Adicionar
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
