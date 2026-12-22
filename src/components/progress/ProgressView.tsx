import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Dumbbell,
  Flame,
  Moon,
  Scale,
  Soup,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  calculateSevenDayStats,
  calculateWeightAutoAdjust,
  estimateE1RM,
  formatNumberPT,
  formatShortDatePT,
  getTodayISO,
} from '../../lib/utils';

export function ProgressView() {
  const { data, applyWeekdayCalorieAdjustment, setActiveTab } = useApp();
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  const todayISO = getTodayISO();

  const stats7d = useMemo(
    () =>
      calculateSevenDayStats(
        data.dailyLogs,
        data.dayTypes,
        data.workoutSessions,
        data.footballSessions.map((f) => f.date),
        todayISO,
      ),
    [data.dailyLogs, data.dayTypes, data.workoutSessions, data.footballSessions, todayISO],
  );

  const autoAdjust = useMemo(() => calculateWeightAutoAdjust(data.dailyLogs), [data.dailyLogs]);

  // Weight chart series with 7-day rolling average
  const weightChartData = useMemo(() => {
    const sorted = Object.values(data.dailyLogs)
      .filter((l) => typeof l.fastingWeightKg === 'number' && (l.fastingWeightKg ?? 0) > 0)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30);

    return sorted.map((log, idx) => {
      const windowSlice = sorted.slice(Math.max(0, idx - 6), idx + 1);
      const rollingAvg =
        windowSlice.reduce((s, item) => s + (item.fastingWeightKg ?? 0), 0) / windowSlice.length;
      return {
        date: formatShortDatePT(log.date),
        peso: Number((log.fastingWeightKg ?? 0).toFixed(2)),
        media7d: Number(rollingAvg.toFixed(2)),
      };
    });
  }, [data.dailyLogs]);

  // Available exercises for Load Evolution chart
  const trackedExercises = useMemo(() => {
    const map = new Map<string, string>();
    for (const session of data.workoutSessions) {
      for (const ex of session.exercises) {
        const hasWorking = ex.sets.some(
          (s) => s.type === 'working' && s.completed && s.weightKg > 0,
        );
        if (hasWorking && !map.has(ex.exerciseId)) {
          map.set(ex.exerciseId, ex.exerciseName);
        }
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [data.workoutSessions]);

  const [selectedExId, setSelectedExId] = useState<string>('');
  const activeExerciseId =
    selectedExId && trackedExercises.some((e) => e.id === selectedExId)
      ? selectedExId
      : trackedExercises[0]?.id ?? '';

  const loadEvolutionData = useMemo(() => {
    if (!activeExerciseId) return [];
    const sorted = [...data.workoutSessions].sort((a, b) => a.date.localeCompare(b.date));
    const points: { date: string; cargaMax: number; e1rm: number }[] = [];

    for (const session of sorted) {
      const ex = session.exercises.find((e) => e.exerciseId === activeExerciseId);
      if (!ex) continue;
      const working = ex.sets.filter((s) => s.type === 'working' && s.completed && s.weightKg > 0);
      if (working.length === 0) continue;
      const cargaMax = Math.max(...working.map((s) => s.weightKg));
      const e1rm = Math.max(...working.map((s) => estimateE1RM(s.weightKg, s.reps)));
      points.push({
        date: formatShortDatePT(session.date),
        cargaMax: Number(cargaMax.toFixed(1)),
        e1rm: Number(e1rm.toFixed(1)),
      });
    }
    return points;
  }, [activeExerciseId, data.workoutSessions]);

  // Sleep quality vs Valerian Tea comparison
  const sleepValerianStats = useMemo(() => {
    const logs = Object.values(data.dailyLogs).filter(
      (l) => typeof l.sleepQuality === 'number' && (l.sleepQuality ?? 0) > 0,
    );
    const withTea = logs.filter((l) => l.valerianTeaDone);
    const withoutTea = logs.filter((l) => !l.valerianTeaDone);

    const avg = (arr: number[]) =>
      arr.length > 0 ? Number((arr.reduce((s, v) => s + v, 0) / arr.length).toFixed(2)) : 0;

    const withQuality = avg(withTea.map((l) => l.sleepQuality ?? 0));
    const withoutQuality = avg(withoutTea.map((l) => l.sleepQuality ?? 0));
    const withHours = avg(withTea.filter((l) => l.sleepHours).map((l) => l.sleepHours ?? 0));
    const withoutHours = avg(withoutTea.filter((l) => l.sleepHours).map((l) => l.sleepHours ?? 0));

    return {
      totalNights: logs.length,
      withCount: withTea.length,
      withoutCount: withoutTea.length,
      withQuality,
      withoutQuality,
      withHours,
      withoutHours,
      chart: [
        {
          grupo: 'Com Valeriana',
          qualidade: withQuality,
          horas: withHours,
        },
        {
          grupo: 'Sem Valeriana',
          qualidade: withoutQuality,
          horas: withoutHours,
        },
      ],
    };
  }, [data.dailyLogs]);

  const handleApplyAdjustment = () => {
    if (autoAdjust.suggestedDeltaKcal === 0) return;
    applyWeekdayCalorieAdjustment(autoAdjust.suggestedDeltaKcal);
    setAppliedMsg(
      `Aplicado ${autoAdjust.suggestedDeltaKcal > 0 ? '+' : ''}${autoAdjust.suggestedDeltaKcal} kcal ao Dia Normal!`,
    );
    window.setTimeout(() => setAppliedMsg(null), 3500);
  };

  return (
    <div className="space-y-5">
      {/* 1. Cartões de Média de 7 Dias */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Média Móvel de 7 Dias</h2>
            <p className="text-xs text-zinc-400">
              O progresso real mede-se na semana — não num dia isolado.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Flame className="h-3.5 w-3.5 text-emerald-400" />
              Calorias / dia
            </div>
            <div className="mt-1.5 text-xl font-extrabold tabular-nums text-white">
              {stats7d.avgCalories > 0 ? `${formatNumberPT(stats7d.avgCalories)} kcal` : '—'}
            </div>
            <div className="mt-0.5 text-[11px] tabular-nums text-zinc-500">
              Alvo médio: {formatNumberPT(stats7d.avgTargetCalories)} kcal
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              Proteína / dia
            </div>
            <div className="mt-1.5 text-xl font-extrabold tabular-nums text-white">
              {stats7d.avgProtein > 0 ? `${stats7d.avgProtein} g` : '—'}
            </div>
            <div className="mt-0.5 text-[11px] tabular-nums text-zinc-500">
              Alvo médio: {stats7d.avgTargetProtein} g
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Moon className="h-3.5 w-3.5 text-violet-400" />
              Sono médio
            </div>
            <div className="mt-1.5 text-xl font-extrabold tabular-nums text-white">
              {stats7d.avgSleepHours !== null ? `${formatNumberPT(stats7d.avgSleepHours, 1)} h` : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-500">Alvo ideal: 7,5 – 8,5 h</div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              Adesão Creatina
            </div>
            <div className="mt-1.5 text-xl font-extrabold tabular-nums text-white">
              {stats7d.creatineAdherencePct}%
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-500">Últimos 7 dias</div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Soup className="h-3.5 w-3.5 text-emerald-400" />
              Dias com Sopa
            </div>
            <div className="mt-1.5 text-xl font-extrabold tabular-nums text-white">
              {stats7d.soupDays} / 7
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-500">Fibra, potássio & magnésio</div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Dumbbell className="h-3.5 w-3.5 text-sky-400" />
              Treinos (7 dias)
            </div>
            <div className="mt-1.5 text-xl font-extrabold tabular-nums text-white">
              {stats7d.gymSessionsCount + stats7d.footballSessionsCount}
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-500">
              {stats7d.gymSessionsCount} ginásio · {stats7d.footballSessionsCount} futebol
            </div>
          </div>
        </div>
      </section>

      {/* 2. Motor de Auto-Ajuste de Calorias (14 dias) */}
      <section
        className={`rounded-2xl border p-4 ${
          autoAdjust.status === 'ideal'
            ? 'border-emerald-500/40 bg-emerald-950/20'
            : autoAdjust.status === 'increase' || autoAdjust.status === 'decrease'
              ? 'border-amber-500/40 bg-amber-950/20'
              : 'border-zinc-800 bg-zinc-900/70'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                autoAdjust.status === 'ideal'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : autoAdjust.status === 'increase'
                    ? 'bg-amber-500/20 text-amber-300'
                    : autoAdjust.status === 'decrease'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {autoAdjust.status === 'ideal' ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : autoAdjust.status === 'decrease' ? (
                <TrendingDown className="h-5 w-5" />
              ) : (
                <TrendingUp className="h-5 w-5" />
              )}
            </div>

            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Motor de Auto-Ajuste de Calorias (14 dias)
              </span>
              <h3 className="mt-0.5 text-base font-extrabold text-white">{autoAdjust.headline}</h3>
              <p className="mt-1 text-xs text-zinc-300">{autoAdjust.explanation}</p>

              {autoAdjust.hasEnoughData &&
                autoAdjust.prevWeekAvg !== null &&
                autoAdjust.lastWeekAvg !== null &&
                autoAdjust.weeklyRateKg !== null && (
                  <div className="mt-2.5 flex flex-wrap gap-3 text-xs tabular-nums">
                    <span className="rounded-lg bg-zinc-950/80 px-2.5 py-1 text-zinc-300">
                      Sem. anterior: <strong>{formatNumberPT(autoAdjust.prevWeekAvg, 2)} kg</strong>
                    </span>
                    <span className="rounded-lg bg-zinc-950/80 px-2.5 py-1 text-zinc-300">
                      Última sem.: <strong>{formatNumberPT(autoAdjust.lastWeekAvg, 2)} kg</strong>
                    </span>
                    <span className="rounded-lg bg-zinc-950/80 px-2.5 py-1 font-bold text-emerald-300">
                      Taxa: {autoAdjust.weeklyRateKg >= 0 ? '+' : ''}
                      {formatNumberPT(autoAdjust.weeklyRateKg, 2)} kg/sem
                    </span>
                  </div>
                )}
            </div>
          </div>

          {autoAdjust.suggestedDeltaKcal !== 0 && (
            <button
              type="button"
              onClick={handleApplyAdjustment}
              className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 active:scale-95"
            >
              Aplicar {autoAdjust.suggestedDeltaKcal > 0 ? '+' : ''}
              {autoAdjust.suggestedDeltaKcal} kcal/dia
            </button>
          )}
        </div>

        {appliedMsg && (
          <div className="mt-3 rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-200">
            {appliedMsg}
          </div>
        )}

        {!autoAdjust.hasEnoughData && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-950/70 px-3 py-2 text-xs text-zinc-400">
            <span>Queres testar os gráficos e o auto-ajuste agora mesmo?</span>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="font-semibold text-emerald-400 hover:underline"
            >
              Carregar dados demo (14 dias) nas Definições →
            </button>
          </div>
        )}
      </section>

      {/* 3. Gráfico de Peso em Jejum + Média Móvel Semanal */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">
              Peso em Jejum & Média Móvel (7 dias)
            </h3>
          </div>
          <span className="text-xs text-zinc-400">Alvo: +0,25 a +0,35 kg/sem</span>
        </div>

        {weightChartData.length < 2 ? (
          <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-zinc-800 text-xs text-zinc-500">
            Regista pelo menos 2 dias de peso em jejum no ecrã Hoje para ver a curva de evolução.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weightChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="date" stroke="#a1a1aa" fontSize={11} />
                <YAxis
                  stroke="#a1a1aa"
                  fontSize={11}
                  domain={['dataMin - 0.5', 'dataMax + 0.5']}
                  tickFormatter={(v: number) => `${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    border: '1px solid #3f3f46',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#e2e8f0',
                  }}
                  labelStyle={{ color: '#f8fafc', fontWeight: 600 }}
                  itemStyle={{ color: '#e2e8f0' }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px', color: '#e2e8f0', paddingTop: '6px' }}
                  formatter={(value: string) => (
                    <span className="text-slate-200">{value}</span>
                  )}
                />
                <Line
                  type="monotone"
                  dataKey="peso"
                  name="Peso diário (kg)"
                  stroke="#71717a"
                  strokeWidth={1.5}
                  dot={{ r: 3, fill: '#a1a1aa' }}
                />
                <Line
                  type="monotone"
                  dataKey="media7d"
                  name="Média móvel 7d (kg)"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 4. Evolução de Cargas por Exercício + Sono vs Valeriana */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Evolução de Cargas */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Dumbbell className="h-4 w-4 text-sky-400" />
              <h3 className="text-sm font-bold text-white">Evolução de Cargas</h3>
            </div>
            {trackedExercises.length > 0 && (
              <select
                value={activeExerciseId}
                onChange={(e) => setSelectedExId(e.target.value)}
                aria-label="Selecionar exercício"
                className="h-9 max-w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 text-xs font-semibold text-zinc-200 focus:border-emerald-500 focus:outline-none sm:max-w-[210px]"
              >
                {trackedExercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {loadEvolutionData.length === 0 ? (
            <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-zinc-800 text-xs text-zinc-500">
              Conclui sessões de ginásio para acompanhar a progressão de carga e 1RM estimado.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={loadEvolutionData}
                  margin={{ top: 8, right: 10, left: -14, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="date" stroke="#a1a1aa" fontSize={11} />
                  <YAxis stroke="#a1a1aa" fontSize={11} domain={['dataMin - 5', 'dataMax + 5']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181b',
                      border: '1px solid #3f3f46',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#e2e8f0',
                    }}
                    labelStyle={{ color: '#f8fafc', fontWeight: 600 }}
                    itemStyle={{ color: '#e2e8f0' }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', color: '#e2e8f0', paddingTop: '6px' }}
                    formatter={(value: string) => (
                      <span className="text-slate-200">{value}</span>
                    )}
                  />
                  <Line
                    type="monotone"
                    dataKey="cargaMax"
                    name="Carga máx. (kg)"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="e1rm"
                    name="1RM est. (kg)"
                    stroke="#10b981"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Qualidade de Sono vs. Chá de Valeriana */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
          <div className="mb-3 flex items-center gap-2">
            <Moon className="h-4 w-4 text-violet-400" />
            <h3 className="text-sm font-bold text-white">Sono vs. Chá de Valeriana</h3>
          </div>

          {sleepValerianStats.totalNights === 0 ? (
            <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-zinc-800 text-xs text-zinc-500">
              Regista a qualidade do sono e o chá de valeriana no ecrã Hoje para comparar.
            </div>
          ) : (
            <>
              <div className="mb-3 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-2.5">
                  <div className="text-[11px] font-semibold text-violet-200">
                    Com Valeriana ({sleepValerianStats.withCount} noites)
                  </div>
                  <div className="mt-1 text-base font-extrabold tabular-nums text-white">
                    {formatNumberPT(sleepValerianStats.withQuality, 1)} / 5
                    <span className="ml-2 text-xs font-normal text-violet-300">
                      ({formatNumberPT(sleepValerianStats.withHours, 1)} h)
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5">
                  <div className="text-[11px] font-semibold text-zinc-400">
                    Sem Valeriana ({sleepValerianStats.withoutCount} noites)
                  </div>
                  <div className="mt-1 text-base font-extrabold tabular-nums text-white">
                    {formatNumberPT(sleepValerianStats.withoutQuality, 1)} / 5
                    <span className="ml-2 text-xs font-normal text-zinc-400">
                      ({formatNumberPT(sleepValerianStats.withoutHours, 1)} h)
                    </span>
                  </div>
                </div>
              </div>

              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={sleepValerianStats.chart}
                    margin={{ top: 6, right: 10, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis dataKey="grupo" stroke="#a1a1aa" fontSize={11} />
                    <YAxis stroke="#a1a1aa" fontSize={11} domain={[0, 10]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#18181b',
                        border: '1px solid #3f3f46',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#e2e8f0',
                      }}
                      labelStyle={{ color: '#f8fafc', fontWeight: 600 }}
                      itemStyle={{ color: '#e2e8f0' }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '12px', color: '#e2e8f0', paddingTop: '6px' }}
                      formatter={(value: string) => (
                        <span className="text-slate-200">{value}</span>
                      )}
                    />
                    <Bar
                      dataKey="qualidade"
                      name="Qualidade (1–5)"
                      fill="#a78bfa"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="horas"
                      name="Horas dormidas"
                      fill="#38bdf8"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
