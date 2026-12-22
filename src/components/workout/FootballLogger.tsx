import { useState } from 'react';
import { Check, Droplets, Flame, Plus, Trash2 } from 'lucide-react';
import type { FootballIntensity, FootballSessionType } from '../../types';
import { useApp } from '../../context/AppContext';
import { formatDatePT, formatNumberPT } from '../../lib/utils';

const FOOTBALL_TYPES: FootballSessionType[] = ['Treino Terça', 'Treino Sexta', 'Jogo Domingo'];
const INTENSITIES: FootballIntensity[] = ['Baixa', 'Média', 'Altíssima'];

export function FootballLogger() {
  const { data, selectedDate, addFootballSession, deleteFootballSession } = useApp();

  const [type, setType] = useState<FootballSessionType>('Treino Terça');
  const [date, setDate] = useState(selectedDate);
  const [durationMin, setDurationMin] = useState(80);
  const [intensity, setIntensity] = useState<FootballIntensity>('Média');
  const [weightBefore, setWeightBefore] = useState('');
  const [weightAfter, setWeightAfter] = useState('');
  const [applyToDay, setApplyToDay] = useState(true);
  const [notes, setNotes] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  const wBefore = Number(weightBefore);
  const wAfter = Number(weightAfter);
  const hasSweatCalc = wBefore > 40 && wAfter > 40 && wBefore > wAfter;
  const sweatLossL = hasSweatCalc ? Number((wBefore - wAfter).toFixed(2)) : 0;
  const recommendedWaterMl = hasSweatCalc ? Math.round(sweatLossL * 1350) : 0; // × 1,35 L
  const recommendedSodiumMg = hasSweatCalc ? Math.round(sweatLossL * 900) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addFootballSession(
      {
        date,
        type,
        durationMin: Math.max(10, Number(durationMin) || 60),
        intensity,
        weightBeforeKg: hasSweatCalc ? wBefore : undefined,
        weightAfterKg: hasSweatCalc ? wAfter : undefined,
        sweatLossL: hasSweatCalc ? sweatLossL : undefined,
        recommendedWaterMl: hasSweatCalc ? recommendedWaterMl : undefined,
        recommendedSodiumMg: hasSweatCalc ? recommendedSodiumMg : undefined,
        notes: notes.trim() || undefined,
      },
      hasSweatCalc && applyToDay,
    );

    setWeightBefore('');
    setWeightAfter('');
    setNotes('');
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 2600);
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white">Registar Futebol</h3>
            <p className="text-xs text-zinc-400">
              Treinos da semana, jogo de domingo e reposição de líquidos pós-jogo
            </p>
          </div>
          {savedBanner && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Check className="h-3.5 w-3.5" /> Guardado!
            </span>
          )}
        </div>

        {/* Session Type */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-400">Sessão</label>
          <div className="grid grid-cols-3 gap-2">
            {FOOTBALL_TYPES.map((ft) => (
              <button
                key={ft}
                type="button"
                onClick={() => {
                  setType(ft);
                  if (ft === 'Jogo Domingo') {
                    setIntensity('Altíssima');
                    setDurationMin(90);
                  } else if (ft === 'Treino Sexta') {
                    setIntensity('Baixa');
                    setDurationMin(65);
                  } else {
                    setIntensity('Média');
                    setDurationMin(80);
                  }
                }}
                className={`rounded-xl border px-2.5 py-2.5 text-xs font-bold transition ${
                  type === ft
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {ft}
              </button>
            ))}
          </div>
        </div>

        {/* Date, Duration, Intensity */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Data</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Duração (min)</label>
            <input
              type="number"
              min={10}
              max={180}
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value) || 60)}
              className="h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm font-bold tabular-nums text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Intensidade</label>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-950 p-1">
              {INTENSITIES.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setIntensity(lvl)}
                  className={`h-9 rounded-lg text-[11px] font-bold transition ${
                    intensity === lvl
                      ? lvl === 'Altíssima'
                        ? 'bg-amber-500 text-zinc-950'
                        : 'bg-emerald-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Calculadora de Suor Pós-Jogo */}
        <div className="rounded-2xl border border-sky-500/25 bg-sky-950/20 p-3.5">
          <div className="mb-2.5 flex items-center gap-2">
            <Droplets className="h-4 w-4 text-sky-400" />
            <h4 className="text-xs font-bold text-sky-200">
              Calculadora de Suor Pós-Jogo (opcional)
            </h4>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Peso antes (kg)</label>
              <input
                type="number"
                step="0.1"
                placeholder="Ex.: 85.4"
                value={weightBefore}
                onChange={(e) => setWeightBefore(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm font-bold tabular-nums text-white focus:border-sky-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Peso depois (kg)</label>
              <input
                type="number"
                step="0.1"
                placeholder="Ex.: 84.3"
                value={weightAfter}
                onChange={(e) => setWeightAfter(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm font-bold tabular-nums text-white focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          {hasSweatCalc && (
            <div className="mt-3 space-y-2.5 rounded-xl border border-sky-500/30 bg-zinc-950/80 p-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-[10px] text-zinc-400">Perda suor</div>
                  <div className="text-sm font-extrabold tabular-nums text-white">
                    {formatNumberPT(sweatLossL, 2)} L
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">Água (×1,35)</div>
                  <div className="text-sm font-extrabold tabular-nums text-sky-300">
                    +{formatNumberPT(recommendedWaterMl)} ml
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">Sódio extra</div>
                  <div className="text-sm font-extrabold tabular-nums text-amber-300">
                    +{formatNumberPT(recommendedSodiumMg)} mg
                  </div>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200">
                <input
                  type="checkbox"
                  checked={applyToDay}
                  onChange={(e) => setApplyToDay(e.target.checked)}
                  className="h-4 w-4 rounded accent-sky-400"
                />
                Somar +{formatNumberPT(recommendedWaterMl)} ml e +{formatNumberPT(recommendedSodiumMg)}{' '}
                mg à meta de {formatDatePT(date)}
              </label>
            </div>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">Notas (opcional)</label>
          <input
            type="text"
            placeholder="Ex.: 90 minutos completos, campo pesado..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="h-10 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 active:scale-[0.99]"
        >
          <Plus className="h-4 w-4" />
          Registar Futebol
        </button>
      </form>

      {/* Recent Football Sessions */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <h3 className="mb-3 text-sm font-bold text-white">
          Sessões de Futebol ({data.footballSessions.length})
        </h3>
        {data.footballSessions.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500">
            Ainda não tens sessões de futebol registadas.
          </p>
        ) : (
          <div className="space-y-2">
            {[...data.footballSessions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((fb) => (
                <div
                  key={fb.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">{fb.type}</span>
                      <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                        {formatDatePT(fb.date)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                          fb.intensity === 'Altíssima'
                            ? 'bg-amber-500/20 text-amber-300'
                            : fb.intensity === 'Média'
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        <Flame className="h-2.5 w-2.5" />
                        {fb.intensity} · {fb.durationMin} min
                      </span>
                    </div>
                    {fb.sweatLossL && fb.recommendedWaterMl && (
                      <div className="mt-1.5 text-xs text-sky-300">
                        Suor: {formatNumberPT(fb.sweatLossL, 2)} L → Reposição:{' '}
                        <strong>+{formatNumberPT(fb.recommendedWaterMl)} ml</strong> água
                        {fb.recommendedSodiumMg ? ` + ${fb.recommendedSodiumMg} mg sódio` : ''}
                      </div>
                    )}
                    {fb.notes && <p className="mt-1 text-xs text-zinc-400">{fb.notes}</p>}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteFootballSession(fb.id)}
                    aria-label="Apagar sessão de futebol"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
