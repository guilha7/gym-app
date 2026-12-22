import { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Sparkles } from 'lucide-react';
import type { CloseDaySuggestion } from '../../types';
import { formatNumberPT } from '../../lib/utils';

interface CloseTheDayCardProps {
  remainingKcal: number;
  remainingProtein: number;
  consumedPct: number;
  suggestions: CloseDaySuggestion[];
  onApplySuggestion: (suggestion: CloseDaySuggestion) => void;
}

export function CloseTheDayCard({
  remainingKcal,
  remainingProtein,
  consumedPct,
  suggestions,
  onApplySuggestion,
}: CloseTheDayCardProps) {
  // Starts collapsed by default so "Adicionar em 1 Clique" is immediately visible at the top
  const [expanded, setExpanded] = useState(false);

  if (suggestions.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/35 to-zinc-900/90">
      {/* Compact clickable toggle bar */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-emerald-500/5 active:bg-emerald-500/10"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="text-xs font-bold text-emerald-100 sm:text-sm">
              Sugestor &ldquo;Fecha o Dia&rdquo;
            </span>
            {consumedPct >= 50 && !expanded && (
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                Pronto a fechar
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-zinc-300 tabular-nums">
            Ver {suggestions.length} sugestões para ~{formatNumberPT(Math.max(0, remainingKcal))}{' '}
            kcal
            {remainingProtein > 5 ? ` · ${Math.round(remainingProtein)} g prot` : ''} em falta
          </p>
        </div>

        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-950/70 text-emerald-300">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {/* Expandable suggestions body */}
      {expanded && (
        <div className="space-y-2.5 border-t border-emerald-500/20 px-4 pb-4 pt-3">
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
      )}
    </section>
  );
}
