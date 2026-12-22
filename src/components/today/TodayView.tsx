import { useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  Droplets,
  Flame,
  Footprints,
  Minus,
  Moon,
  Plus,
  Scale,
  ShieldAlert,
  Sparkles,
  Soup,
  Utensils,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SORENESS_TAGS } from '../../data/defaultDayTypes';
import {
  calculateDailyTotals,
  calculateSevenDayStats,
  formatNumberPT,
  getDayTarget,
  getSuggestedDayTypeId,
  isWeekendDate,
} from '../../lib/utils';
import { ProgressBar } from '../ui/ProgressBar';

const LEG_LABELS: Record<number, string> = {
  1: 'Muito pesadas',
  2: 'Pesadas',
  3: 'Normais',
  4: 'Boas',
  5: 'Frescas',
};

const SLEEP_QUALITY_LABELS: Record<number, string> = {
  1: 'Fraca',
  2: 'Razoável',
  3: 'Boa',
  4: 'Muito boa',
  5: 'Excelente',
};

export function TodayView() {
  const {
    data,
    selectedDate,
    currentDayLog,
    setDayType,
    addWater,
    updateDailyLog,
    toggleValerianTea,
    toggleSorenessTag,
    setActiveTab,
  } = useApp();

  const [showSodiumPanel, setShowSodiumPanel] = useState(false);
  const [customSodiumInput, setCustomSodiumInput] = useState('');

  const target = getDayTarget(data.dayTypes, currentDayLog.dayTypeId);
  const totals = calculateDailyTotals(currentDayLog);
  const suggestedId = getSuggestedDayTypeId(selectedDate);

  const effectiveWaterTarget = target.waterMl + (currentDayLog.waterTargetBonusMl || 0);
  const effectiveSodiumTarget = target.sodiumMg + (currentDayLog.sodiumTargetBonusMg || 0);

  const stats7d = calculateSevenDayStats(
    data.dailyLogs,
    data.dayTypes,
    data.workoutSessions,
    data.footballSessions.map((f) => f.date),
    selectedDate,
  );

  const showPreGameChecklist =
    isWeekendDate(selectedDate) ||
    currentDayLog.dayTypeId === 'pre_jogo' ||
    currentDayLog.dayTypeId === 'dia_jogo';

  const remainingKcal = target.calories - totals.calories;

  return (
    <div className="space-y-5">
      {/* 1. Seletor Rápido de Tipo de Dia */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Tipo de Dia</h2>
            <p className="text-xs text-zinc-400">{target.description}</p>
          </div>
          {currentDayLog.dayTypeId !== suggestedId && (
            <button
              type="button"
              onClick={() => setDayType(selectedDate, suggestedId)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-700"
            >
              Usar sugestão do dia (
              {data.dayTypes.find((d) => d.id === suggestedId)?.shortLabel ?? 'Normal'})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {data.dayTypes.map((dt) => {
            const active = dt.id === currentDayLog.dayTypeId;
            const isSuggested = dt.id === suggestedId;
            return (
              <button
                key={dt.id}
                type="button"
                onClick={() => setDayType(selectedDate, dt.id)}
                className={`relative flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition active:scale-[0.98] ${
                  active
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-white'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-xs font-bold">{dt.shortLabel}</span>
                  {isSuggested && (
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400">
                      Auto
                    </span>
                  )}
                </div>
                <span className="mt-1 text-[11px] tabular-nums text-zinc-400">
                  {formatNumberPT(dt.calories)} kcal · {dt.carbs}g H
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Resumo Nutricional do Dia + Média Móvel 7 Dias */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-emerald-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Energia & Macros Hoje
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tabular-nums text-white">
                {formatNumberPT(totals.calories)}
              </span>
              <span className="text-sm font-medium tabular-nums text-zinc-400">
                / {formatNumberPT(target.calories)} kcal
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">
              {remainingKcal > 80
                ? `Faltam ~${formatNumberPT(remainingKcal)} kcal para a meta de hoje`
                : remainingKcal >= -180
                  ? 'Dentro da zona alvo — excelente consistência'
                  : 'Dia mais reforçado — sem problema, o que conta é a média de 7 dias'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('food')}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 active:scale-95"
          >
            <Utensils className="h-3.5 w-3.5" />
            Registar Comida
          </button>
        </div>

        <div className="mt-3">
          <ProgressBar value={totals.calories} max={target.calories} heightClass="h-2.5" />
        </div>

        {/* 7-day rolling context pill (flexibility principle) */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-2 text-xs">
          <span className="font-medium text-zinc-400">Média móvel 7 dias</span>
          <div className="flex flex-wrap items-center gap-3 tabular-nums text-zinc-200">
            <span>
              <strong className="text-emerald-400">
                {stats7d.avgCalories > 0 ? formatNumberPT(stats7d.avgCalories) : '—'}
              </strong>{' '}
              kcal/dia
            </span>
            <span>
              <strong className="text-sky-400">
                {stats7d.avgProtein > 0 ? `${stats7d.avgProtein} g` : '—'}
              </strong>{' '}
              prot/dia
            </span>
            {stats7d.avgFastingWeight && (
              <span>
                Peso 7d:{' '}
                <strong className="text-zinc-100">
                  {formatNumberPT(stats7d.avgFastingWeight, 2)} kg
                </strong>
              </span>
            )}
          </div>
        </div>

        {/* 4 Macros Grid */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              label: 'Proteína',
              val: totals.protein,
              max: target.protein,
              unit: 'g',
              color: 'bg-sky-400',
              text: 'text-sky-300',
            },
            {
              label: 'Hidratos',
              val: totals.carbs,
              max: target.carbs,
              unit: 'g',
              color: 'bg-emerald-400',
              text: 'text-emerald-300',
            },
            {
              label: 'Gordura',
              val: totals.fat,
              max: target.fat,
              unit: 'g',
              color: 'bg-amber-400',
              text: 'text-amber-300',
            },
            {
              label: 'Fibra',
              val: totals.fiber,
              max: target.fiber,
              unit: 'g',
              color: 'bg-violet-400',
              text: 'text-violet-300',
            },
          ].map((m) => (
            <div key={m.label} className="rounded-xl bg-zinc-950/70 p-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-medium text-zinc-400">{m.label}</span>
                <span className={`text-xs font-bold tabular-nums ${m.text}`}>
                  {m.val}/{m.max}
                  {m.unit}
                </span>
              </div>
              <div className="mt-2">
                <ProgressBar value={m.val} max={m.max} colorClass={m.color} heightClass="h-1.5" />
              </div>
            </div>
          ))}
        </div>

        {/* Electrolytes & Minerals Strip */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { label: 'Sódio', val: totals.sodiumMg, max: effectiveSodiumTarget, unit: 'mg' },
            { label: 'Potássio', val: totals.potassiumMg, max: target.potassiumMg, unit: 'mg' },
            { label: 'Magnésio', val: totals.magnesiumMg, max: target.magnesiumMg, unit: 'mg' },
          ].map((mi) => (
            <div
              key={mi.label}
              className="rounded-xl border border-zinc-800/70 bg-zinc-950/50 px-2.5 py-2 text-center"
            >
              <div className="text-[10px] font-medium text-zinc-500">{mi.label}</div>
              <div className="mt-0.5 text-xs font-semibold tabular-nums text-zinc-200">
                {formatNumberPT(mi.val)}{' '}
                <span className="text-zinc-500">/ {formatNumberPT(mi.max)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Checklist Contextual Pré-Jogo (Sábado e Domingo) */}
      {showPreGameChecklist && (
        <section className="rounded-2xl border border-sky-500/30 bg-sky-950/20 p-4">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-bold text-sky-100">
              Checklist Pré-Jogo & Dia de Jogo (Fim de semana)
            </h3>
          </div>
          <div className="space-y-2">
            {[
              {
                key: 'carbLoadSatNight' as const,
                label: 'Reforço de hidratos sábado à noite (massa, arroz, fruta)',
              },
              {
                key: 'avoidHeavyFiber3h' as const,
                label: 'Evitar fibra alta e pratos pesados (rojões/panados/bacon) nas 3h antes do jogo',
              },
              {
                key: 'hydrationSodiumBoost' as const,
                label: 'Reforço de água + sódio / eletrólitos antes e após o jogo',
              },
            ].map((item) => {
              const checked = currentDayLog.preGameChecklist[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    updateDailyLog(selectedDate, (log) => ({
                      ...log,
                      preGameChecklist: {
                        ...log.preGameChecklist,
                        [item.key]: !log.preGameChecklist[item.key],
                      },
                    }))
                  }
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                    checked
                      ? 'border-sky-500/40 bg-sky-500/15 text-sky-100'
                      : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      checked
                        ? 'border-sky-400 bg-sky-400 text-zinc-950'
                        : 'border-zinc-600 bg-zinc-900'
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Hidratação + Checklist Diária Rápida */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Água */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Droplets className="h-4 w-4 text-sky-400" />
              <h3 className="text-sm font-bold text-white">Hidratação</h3>
            </div>
            <div className="text-sm font-bold tabular-nums text-sky-300">
              {formatNumberPT(totals.waterMl / 1000, 2)} L{' '}
              <span className="text-xs font-normal text-zinc-400">
                / {formatNumberPT(effectiveWaterTarget / 1000, 2)} L
              </span>
            </div>
          </div>

          {currentDayLog.waterTargetBonusMl > 0 && (
            <p className="mt-1 text-[11px] text-sky-300/90">
              Inclui +{formatNumberPT(currentDayLog.waterTargetBonusMl)} ml de reposição de suor pós-jogo.
            </p>
          )}

          <div className="mt-3">
            <ProgressBar
              value={totals.waterMl}
              max={effectiveWaterTarget}
              colorClass="bg-sky-400"
              heightClass="h-2.5"
            />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => addWater(selectedDate, -250)}
              className="flex h-12 items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 text-xs font-semibold text-zinc-400 hover:bg-zinc-800 hover:text-white active:scale-95"
            >
              <Minus className="h-3.5 w-3.5" />
              250 ml
            </button>
            <button
              type="button"
              onClick={() => addWater(selectedDate, 250)}
              className="flex h-12 items-center justify-center gap-1 rounded-xl bg-sky-500/20 text-sm font-bold text-sky-200 ring-1 ring-inset ring-sky-500/40 hover:bg-sky-500/30 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              250 ml
            </button>
            <button
              type="button"
              onClick={() => addWater(selectedDate, 500)}
              className="flex h-12 items-center justify-center gap-1 rounded-xl bg-sky-500 text-sm font-bold text-zinc-950 hover:bg-sky-400 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              500 ml
            </button>
          </div>
        </section>

        {/* Checkboxes de 1 Clique */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
          <div className="mb-3 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Checklist Rápida</h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Creatina */}
            <button
              type="button"
              onClick={() =>
                updateDailyLog(selectedDate, (log) => ({ ...log, creatineDone: !log.creatineDone }))
              }
              className={`flex min-h-[60px] flex-col justify-between rounded-xl border p-3 text-left transition active:scale-[0.98] ${
                currentDayLog.creatineDone
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <Zap className="h-4 w-4" />
                {currentDayLog.creatineDone && <Check className="h-4 w-4 text-emerald-400" />}
              </div>
              <div className="mt-1.5">
                <div className="text-xs font-bold">Creatina</div>
                <div className="text-[10px] opacity-75">5 g / dia</div>
              </div>
            </button>

            {/* Sopa */}
            <button
              type="button"
              onClick={() =>
                updateDailyLog(selectedDate, (log) => ({ ...log, soupDone: !log.soupDone }))
              }
              className={`flex min-h-[60px] flex-col justify-between rounded-xl border p-3 text-left transition active:scale-[0.98] ${
                currentDayLog.soupDone
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <Soup className="h-4 w-4" />
                {currentDayLog.soupDone && <Check className="h-4 w-4 text-emerald-400" />}
              </div>
              <div className="mt-1.5">
                <div className="text-xs font-bold">Sopa comida</div>
                <div className="text-[10px] opacity-75">Fibra + K + Mg</div>
              </div>
            </button>

            {/* Eletrólitos / Sal Extra */}
            <button
              type="button"
              onClick={() => setShowSodiumPanel((v) => !v)}
              className={`flex min-h-[60px] flex-col justify-between rounded-xl border p-3 text-left transition active:scale-[0.98] ${
                currentDayLog.electrolytesDone || currentDayLog.extraSodiumMg > 0
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                  : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <Activity className="h-4 w-4" />
                {(currentDayLog.electrolytesDone || currentDayLog.extraSodiumMg > 0) && (
                  <Check className="h-4 w-4 text-amber-400" />
                )}
              </div>
              <div className="mt-1.5">
                <div className="text-xs font-bold">Eletrólitos / Sal</div>
                <div className="text-[10px] tabular-nums opacity-80">
                  {currentDayLog.extraSodiumMg > 0
                    ? `+${formatNumberPT(currentDayLog.extraSodiumMg)} mg sódio`
                    : 'Registar sódio extra'}
                </div>
              </div>
            </button>

            {/* Chá de Valeriana */}
            <button
              type="button"
              onClick={() => toggleValerianTea(selectedDate)}
              className={`flex min-h-[60px] flex-col justify-between rounded-xl border p-3 text-left transition active:scale-[0.98] ${
                currentDayLog.valerianTeaDone
                  ? 'border-violet-500/50 bg-violet-500/15 text-violet-200'
                  : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <Moon className="h-4 w-4" />
                {currentDayLog.valerianTeaDone && <Check className="h-4 w-4 text-violet-400" />}
              </div>
              <div className="mt-1.5">
                <div className="text-xs font-bold">Chá de Valeriana</div>
                <div className="text-[10px] opacity-80">À noite · +250 ml água</div>
              </div>
            </button>
          </div>

          {/* Painel rápido de mg de Sódio Extra */}
          {showSodiumPanel && (
            <div className="mt-3 rounded-xl border border-amber-500/30 bg-zinc-950 p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-200">Sódio extra / Eletrólitos</span>
                <span className="tabular-nums text-zinc-400">
                  Atual: +{formatNumberPT(currentDayLog.extraSodiumMg)} mg
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[500, 800, 1000].map((mg) => (
                  <button
                    key={mg}
                    type="button"
                    onClick={() =>
                      updateDailyLog(selectedDate, (log) => ({
                        ...log,
                        electrolytesDone: true,
                        extraSodiumMg: (log.extraSodiumMg || 0) + mg,
                      }))
                    }
                    className="rounded-lg bg-amber-500/20 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    +{mg} mg
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateDailyLog(selectedDate, (log) => ({
                      ...log,
                      electrolytesDone: false,
                      extraSodiumMg: 0,
                    }))
                  }
                  className="rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-zinc-400 hover:bg-zinc-700"
                >
                  Repor 0
                </button>
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="number"
                  placeholder="Outro valor (mg)"
                  value={customSodiumInput}
                  onChange={(e) => setCustomSodiumInput(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = Number(customSodiumInput);
                    if (v > 0) {
                      updateDailyLog(selectedDate, (log) => ({
                        ...log,
                        electrolytesDone: true,
                        extraSodiumMg: (log.extraSodiumMg || 0) + Math.round(v),
                      }));
                      setCustomSodiumInput('');
                    }
                  }}
                  className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                >
                  Somar
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 4. Peso em Jejum + Sono + Prontidão das Pernas + Incómodos */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Peso em Jejum & Sono */}
        <section className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
          {/* Peso em jejum */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Peso em Jejum</h3>
              </div>
              {stats7d.avgFastingWeight && (
                <span className="text-xs text-zinc-400 tabular-nums">
                  Média 7d: <strong className="text-zinc-200">{formatNumberPT(stats7d.avgFastingWeight, 2)} kg</strong>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  updateDailyLog(selectedDate, (log) => ({
                    ...log,
                    fastingWeightKg: Number(
                      Math.max(40, (log.fastingWeightKg ?? data.profile.currentWeightKg) - 0.1).toFixed(1),
                    ),
                  }))
                }
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-200 hover:bg-zinc-700 active:scale-95"
              >
                <Minus className="h-4 w-4" />
              </button>
              <div className="relative flex-1">
                <input
                  type="number"
                  step="0.1"
                  placeholder={`${data.profile.currentWeightKg}`}
                  value={currentDayLog.fastingWeightKg ?? ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? undefined : Number(e.target.value);
                    updateDailyLog(selectedDate, (log) => ({
                      ...log,
                      fastingWeightKg: val && val > 0 ? val : undefined,
                    }));
                  }}
                  className="h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 pr-10 text-center text-base font-bold tabular-nums text-white focus:border-emerald-500 focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500">
                  kg
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateDailyLog(selectedDate, (log) => ({
                    ...log,
                    fastingWeightKg: Number(
                      ((log.fastingWeightKg ?? data.profile.currentWeightKg) + 0.1).toFixed(1),
                    ),
                  }))
                }
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-200 hover:bg-zinc-700 active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="border-t border-zinc-800/80 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Moon className="h-4 w-4 text-violet-400" />
                <h3 className="text-sm font-bold text-white">Sono</h3>
              </div>
              {currentDayLog.sleepQuality && (
                <span className="text-xs font-medium text-violet-300">
                  Qualidade: {SLEEP_QUALITY_LABELS[currentDayLog.sleepQuality]}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-28">
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  max={16}
                  placeholder="7.5"
                  value={currentDayLog.sleepHours ?? ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? undefined : Number(e.target.value);
                    updateDailyLog(selectedDate, (log) => ({
                      ...log,
                      sleepHours: val && val >= 0 ? val : undefined,
                    }));
                  }}
                  className="h-10 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 pr-7 text-center text-sm font-bold tabular-nums text-white focus:border-violet-400 focus:outline-none"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-zinc-500">
                  h
                </span>
              </div>
              <div className="flex flex-1 flex-wrap gap-1">
                {[6.5, 7, 7.5, 8, 8.5].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() =>
                      updateDailyLog(selectedDate, (log) => ({ ...log, sleepHours: hrs }))
                    }
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold tabular-nums transition ${
                      currentDayLog.sleepHours === hrs
                        ? 'bg-violet-500 text-zinc-950'
                        : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    {formatNumberPT(hrs, hrs % 1 === 0 ? 0 : 1)}h
                  </button>
                ))}
              </div>
            </div>

            {/* Qualidade 1-5 */}
            <div className="mt-3">
              <span className="mb-1.5 block text-[11px] font-medium text-zinc-400">
                Qualidade do sono (1–5)
              </span>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((q) => {
                  const active = currentDayLog.sleepQuality === q;
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() =>
                        updateDailyLog(selectedDate, (log) => ({ ...log, sleepQuality: q }))
                      }
                      className={`h-10 rounded-xl text-sm font-bold transition active:scale-95 ${
                        active
                          ? 'bg-violet-500 text-zinc-950 shadow-sm shadow-violet-500/30'
                          : 'bg-zinc-950 text-zinc-400 ring-1 ring-inset ring-zinc-800 hover:text-white'
                      }`}
                    >
                      {q}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Prontidão das Pernas + Incómodo/Dor */}
        <section className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Footprints className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Prontidão das Pernas</h3>
              </div>
              {currentDayLog.legReadiness && (
                <span className="text-xs font-semibold text-emerald-300">
                  {LEG_LABELS[currentDayLog.legReadiness]}
                </span>
              )}
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((lvl) => {
                const active = currentDayLog.legReadiness === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() =>
                      updateDailyLog(selectedDate, (log) => ({ ...log, legReadiness: lvl }))
                    }
                    className={`flex h-12 flex-col items-center justify-center rounded-xl text-sm font-bold transition active:scale-95 ${
                      active
                        ? 'bg-emerald-500 text-zinc-950 shadow-sm shadow-emerald-500/30'
                        : 'bg-zinc-950 text-zinc-400 ring-1 ring-inset ring-zinc-800 hover:text-white'
                    }`}
                  >
                    <span>{lvl}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 flex justify-between text-[10px] text-zinc-500">
              <span>1 · Pesadas</span>
              <span>5 · Frescas</span>
            </div>
          </div>

          <div className="border-t border-zinc-800/80 pt-4">
            <div className="mb-2.5 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white">Incómodo / Dor (opcional)</h3>
            </div>
            <p className="mb-2.5 text-[11px] text-zinc-400">
              Monitoriza sobrecarga entre ginásio e futebol.
            </p>
            <div className="flex flex-wrap gap-2">
              {SORENESS_TAGS.map((tag) => {
                const selected = currentDayLog.sorenessTags.includes(tag);
                const isNone = tag === 'Sem dores';
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleSorenessTag(selectedDate, tag)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95 ${
                      selected
                        ? isNone
                          ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-inset ring-emerald-500/40'
                          : 'bg-amber-500/20 text-amber-200 ring-1 ring-inset ring-amber-500/50'
                        : 'bg-zinc-950 text-zinc-400 ring-1 ring-inset ring-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
