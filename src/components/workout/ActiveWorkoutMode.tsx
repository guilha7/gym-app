import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Disc,
  Flame,
  History,
  Link2,
  Minus,
  Plus,
  StickyNote,
  Sun,
  Timer,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useRestTimer } from '../../context/RestTimerContext';
import {
  formatNumberPT,
  formatSecondsClock,
  formatShortDatePT,
  getLastExercisePerformance,
  uid,
} from '../../lib/utils';
import { PlateCalculatorModal } from '../ui/PlateCalculatorModal';
import { Modal } from '../ui/Modal';

export function ActiveWorkoutMode() {
  const {
    data,
    activeWorkout,
    updateActiveWorkout,
    finishActiveWorkout,
    discardActiveWorkout,
    setExerciseNote,
  } = useApp();
  const { startRest, wakeLockEnabled, toggleWakeLock } = useRestTimer();

  const [elapsedSec, setElapsedSec] = useState(0);
  const [plateModal, setPlateModal] = useState<{
    open: boolean;
    setId: string;
    weightKg: number;
  }>({ open: false, setId: '', weightKg: 60 });
  const [addExerciseOpen, setAddExerciseOpen] = useState(false);
  const [customExName, setCustomExName] = useState('');
  const [customExSets, setCustomExSets] = useState(2);
  const [customExRest, setCustomExRest] = useState(90);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Live session elapsed timer
  useEffect(() => {
    if (!activeWorkout) return;
    const startMs = Date.parse(activeWorkout.startedAt);
    const update = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [activeWorkout]);

  if (!activeWorkout) return null;

  const activeEx =
    activeWorkout.exercises.find((e) => e.exerciseId === activeWorkout.activeExerciseId) ??
    activeWorkout.exercises[0];

  const activeIndex = activeWorkout.exercises.findIndex(
    (e) => e.exerciseId === activeEx?.exerciseId,
  );

  const lastPerf = activeEx
    ? getLastExercisePerformance(
        activeEx.exerciseId,
        activeEx.exerciseName,
        activeEx.repMax,
        data.workoutSessions,
      )
    : null;

  const totalCompletedWorking = activeWorkout.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.type === 'working' && s.completed).length,
    0,
  );
  const totalTargetWorking = activeWorkout.exercises.reduce((sum, ex) => sum + ex.targetSets, 0);

  const selectExercise = (exerciseId: string) => {
    updateActiveWorkout((prev) => ({ ...prev, activeExerciseId: exerciseId }));
  };

  const updateSetField = (
    exerciseId: string,
    setId: string,
    patch: { weightKg?: number; reps?: number; completed?: boolean; type?: 'warmup' | 'working' },
  ) => {
    updateActiveWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => {
        if (ex.exerciseId !== exerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
        };
      }),
    }));
  };

  const toggleSetComplete = (exerciseId: string, setId: string) => {
    const ex = activeWorkout.exercises.find((e) => e.exerciseId === exerciseId);
    const set = ex?.sets.find((s) => s.id === setId);
    if (!ex || !set) return;

    const nextCompleted = !set.completed;
    updateSetField(exerciseId, setId, {
      completed: nextCompleted,
    });

    if (nextCompleted) {
      const restSec =
        set.type === 'warmup' ? data.preferences.warmupRestSeconds : ex.restSeconds;
      startRest(
        restSec,
        `${ex.exerciseName} (${set.type === 'warmup' ? 'Aquecimento' : 'Descanso'})`,
      );
    }
  };

  const addSet = (exerciseId: string, type: 'warmup' | 'working') => {
    updateActiveWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => {
        if (ex.exerciseId !== exerciseId) return ex;
        const lastWorking = [...ex.sets].reverse().find((s) => s.type === 'working');
        const defaultWeight =
          type === 'warmup'
            ? Math.max(0, Math.round(((lastWorking?.weightKg ?? 40) * 0.55) / 2.5) * 2.5)
            : lastWorking?.weightKg ?? 0;
        const defaultReps = type === 'warmup' ? 8 : lastWorking?.reps ?? ex.repMin;
        const newSet = {
          id: uid('set'),
          type,
          weightKg: defaultWeight,
          reps: defaultReps,
          completed: false,
        };
        // Insert warm-up before first working set if none exist yet, else append cleanly
        if (type === 'warmup') {
          const firstWorkingIdx = ex.sets.findIndex((s) => s.type === 'working');
          if (firstWorkingIdx >= 0) {
            const copy = [...ex.sets];
            copy.splice(firstWorkingIdx, 0, newSet);
            return { ...ex, sets: copy };
          }
        }
        return { ...ex, sets: [...ex.sets, newSet] };
      }),
    }));
  };

  const removeSet = (exerciseId: string, setId: string) => {
    updateActiveWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => {
        if (ex.exerciseId !== exerciseId || ex.sets.length <= 1) return ex;
        return { ...ex, sets: ex.sets.filter((s) => s.id !== setId) };
      }),
    }));
  };

  const adjustExerciseRest = (exerciseId: string, deltaSec: number) => {
    updateActiveWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) =>
        ex.exerciseId === exerciseId
          ? { ...ex, restSeconds: Math.max(30, Math.min(360, ex.restSeconds + deltaSec)) }
          : ex,
      ),
    }));
  };

  const applySuggestedIncrease = (exerciseId: string, newWeightKg: number) => {
    updateActiveWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => {
        if (ex.exerciseId !== exerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) =>
            s.type === 'working' && !s.completed
              ? { ...s, weightKg: newWeightKg, reps: ex.repMin }
              : s,
          ),
        };
      }),
    }));
  };

  const handleAddCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customExName.trim()) return;
    const exId = uid('ex-custom');
    const sets = Array.from({ length: Math.max(1, customExSets) }).map(() => ({
      id: uid('set'),
      type: 'working' as const,
      weightKg: 0,
      reps: 10,
      completed: false,
    }));
    updateActiveWorkout((prev) => ({
      ...prev,
      activeExerciseId: exId,
      exercises: [
        ...prev.exercises,
        {
          exerciseId: exId,
          exerciseName: customExName.trim(),
          targetSets: Math.max(1, customExSets),
          repMin: 8,
          repMax: 12,
          rirTarget: 'RIR 1',
          restSeconds: customExRest,
          sets,
        },
      ],
    }));
    setCustomExName('');
    setAddExerciseOpen(false);
  };

  const addOptionalPreventionBlock = () => {
    const model1 = data.workoutModels.find((m) => m.id === 'model-ul-3d');
    const opt = model1?.workouts.find((w) => w.isOptional);
    if (!opt) return;

    updateActiveWorkout((prev) => {
      const existingIds = new Set(prev.exercises.map((e) => e.exerciseId));
      const newExercises = opt.exercises
        .filter((e) => !existingIds.has(e.id))
        .map((ex) => ({
          exerciseId: ex.id,
          exerciseName: ex.name,
          targetSets: ex.targetSets,
          repMin: ex.repMin,
          repMax: ex.repMax,
          rirTarget: ex.rirTarget,
          restSeconds: ex.restSeconds,
          perSide: ex.perSide,
          sets: Array.from({ length: ex.targetSets }).map(() => ({
            id: uid('set'),
            type: 'working' as const,
            weightKg: 0,
            reps: ex.repMin,
            completed: false,
          })),
        }));
      if (newExercises.length === 0) return prev;
      return {
        ...prev,
        activeExerciseId: newExercises[0].exerciseId,
        exercises: [...prev.exercises, ...newExercises],
      };
    });
    setAddExerciseOpen(false);
  };

  const fixedNote = activeEx ? data.exerciseNotes[activeEx.exerciseId] ?? '' : '';

  const supersetPartners = activeEx?.supersetGroup
    ? activeWorkout.exercises.filter(
        (e) =>
          e.supersetGroup === activeEx.supersetGroup && e.exerciseId !== activeEx.exerciseId,
      )
    : [];

  return (
    <div className="space-y-4">
      {/* Top Active Session Banner */}
      <section className="rounded-2xl border border-emerald-500/30 bg-zinc-900/90 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Modo Treino Ativo
              </span>
            </div>
            <h2 className="mt-0.5 text-lg font-extrabold text-white">
              {activeWorkout.workoutName}
            </h2>
            <div className="mt-1 flex items-center gap-3 text-xs tabular-nums text-zinc-400">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-zinc-500" />
                {formatSecondsClock(elapsedSec)}
              </span>
              <span>
                Séries trabalho:{' '}
                <strong className="text-zinc-200">
                  {totalCompletedWorking}/{totalTargetWorking}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Manter ecrã aceso toggle */}
            <button
              type="button"
              onClick={toggleWakeLock}
              className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition active:scale-95 ${
                wakeLockEnabled
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
              title="Impede o ecrã de desligar durante o treino"
            >
              <Sun className="h-4 w-4" />
              <span className="hidden sm:inline">Ecrã aceso</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDiscard(true)}
              aria-label="Cancelar treino"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
            >
              <X className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => finishActiveWorkout()}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 active:scale-95"
            >
              <CheckCircle2 className="h-4 w-4" />
              Terminar Treino
            </button>
          </div>
        </div>
      </section>

      {/* Free-Order Exercise Selector */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Escolher exercício (ordem livre)
          </span>
          <button
            type="button"
            onClick={() => setAddExerciseOpen(true)}
            className="flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-zinc-700"
          >
            <Plus className="h-3 w-3" />
            Adicionar
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {activeWorkout.exercises.map((ex, idx) => {
            const doneWorking = ex.sets.filter((s) => s.type === 'working' && s.completed).length;
            const allDone = doneWorking >= ex.targetSets && ex.targetSets > 0;
            const isActive = ex.exerciseId === activeEx?.exerciseId;

            return (
              <button
                key={ex.exerciseId}
                type="button"
                onClick={() => selectExercise(ex.exerciseId)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition active:scale-95 ${
                  isActive
                    ? 'border-emerald-400 bg-emerald-500/15 text-white ring-1 ring-emerald-400/30'
                    : allDone
                      ? 'border-emerald-500/25 bg-zinc-950/90 text-emerald-300'
                      : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-zinc-800 text-[10px] font-bold text-zinc-300">
                  {allDone ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : idx + 1}
                </span>
                <div className="max-w-[155px]">
                  <div className="truncate text-xs font-bold">{ex.exerciseName}</div>
                  <div className="flex items-center gap-1.5 text-[10px] tabular-nums text-zinc-400">
                    <span>
                      {doneWorking}/{ex.targetSets} séries
                    </span>
                    {ex.supersetGroup && (
                      <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[9px] font-bold text-violet-300">
                        Supersérie
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Focused Active Exercise Card */}
      {activeEx && (
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 shadow-xl">
          {/* Header & Badges */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeEx.supersetGroup && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/20 px-2 py-0.5 text-[11px] font-bold text-violet-300">
                    <Link2 className="h-3 w-3" />
                    {activeEx.supersetGroup}
                  </span>
                )}
                <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] font-semibold text-zinc-300">
                  {activeEx.targetSets}×{activeEx.repMin}–{activeEx.repMax}
                  {activeEx.perSide ? '/lado' : activeEx.isTimed ? 's' : ''}
                </span>
                <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                  {activeEx.rirTarget}
                </span>
              </div>
              <h3 className="mt-2 text-xl font-extrabold tracking-tight text-white">
                {activeEx.exerciseName}
              </h3>
            </div>

            {/* Double Progression Green Badge */}
            {lastPerf?.readyToIncreaseLoad && lastPerf.suggestedWeightKg !== null && (
              <button
                type="button"
                onClick={() =>
                  applySuggestedIncrease(activeEx.exerciseId, lastPerf.suggestedWeightKg!)
                }
                className="flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/30 active:scale-95"
                title="Clica para aplicar a nova carga sugerida às séries pendentes"
              >
                <TrendingUp className="h-4 w-4" />
                <span>Subir +2,5 kg</span>
              </button>
            )}
          </div>

          {/* 1-Click Superset Switcher Banner */}
          {supersetPartners.length > 0 && (
            <div className="mt-3 space-y-2 rounded-xl border border-violet-500/40 bg-violet-500/12 p-3">
              {supersetPartners.map((partner) => {
                const partnerDone = partner.sets.filter(
                  (s) => s.type === 'working' && s.completed,
                ).length;
                return (
                  <div
                    key={partner.exerciseId}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-300">
                        <Link2 className="h-3 w-3 shrink-0" />
                        <span>Supersérie ligada</span>
                      </div>
                      <div className="truncate text-xs font-semibold text-violet-100">
                        {partner.exerciseName}{' '}
                        <span className="font-normal tabular-nums text-violet-300/80">
                          ({partnerDone}/{partner.targetSets} séries)
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectExercise(partner.exerciseId)}
                      className="flex shrink-0 items-center gap-1.5 rounded-xl bg-violet-500 px-3.5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-violet-400 active:scale-95"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      <span>Alternar</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Last Session Reference */}
          <div className="mt-3 rounded-xl border border-zinc-800/80 bg-zinc-950/75 px-3 py-2.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-zinc-400">
              <History className="h-3.5 w-3.5 text-sky-400" />
              {lastPerf ? (
                <span>Última sessão ({formatShortDatePT(lastPerf.date)}):</span>
              ) : (
                <span>Primeira sessão registada deste exercício</span>
              )}
            </div>
            {lastPerf && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {lastPerf.workingSets.map((ws, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg bg-zinc-900 px-2 py-1 font-semibold tabular-nums text-zinc-200 ring-1 ring-inset ring-zinc-800"
                  >
                    {formatNumberPT(ws.weightKg, ws.weightKg % 1 === 0 ? 0 : 1)} kg × {ws.reps}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Fixed Exercise Notes */}
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/60 px-3 py-2">
            <StickyNote className="h-4 w-4 shrink-0 text-amber-400" />
            <input
              type="text"
              value={fixedNote}
              onChange={(e) => setExerciseNote(activeEx.exerciseId, e.target.value)}
              placeholder="Notas fixas (ex.: banco furo 4, polia 6, pausa 1s)..."
              className="w-full bg-transparent text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none"
            />
          </div>

          {/* Dedicated Rest Button + Rest Duration Control */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => startRest(activeEx.restSeconds, activeEx.exerciseName)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-500/20 px-4 py-3 text-sm font-bold text-sky-200 ring-1 ring-inset ring-sky-500/40 transition hover:bg-sky-500/30 active:scale-[0.99]"
            >
              <Timer className="h-4 w-4" />
              <span>Descansar ({formatSecondsClock(activeEx.restSeconds)})</span>
            </button>
            <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
              <button
                type="button"
                onClick={() => adjustExerciseRest(activeEx.exerciseId, -15)}
                aria-label="Reduzir 15 segundos ao descanso"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => adjustExerciseRest(activeEx.exerciseId, 15)}
                aria-label="Aumentar 15 segundos ao descanso"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Sets Logging List */}
          <div className="mt-4">
            <div className="mb-2 grid grid-cols-[44px_1fr_84px_52px_34px] items-center gap-2 px-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              <span className="text-center">Série</span>
              <span>Carga (kg)</span>
              <span className="text-center">{activeEx.isTimed ? 'Seg' : 'Reps'}</span>
              <span className="text-center">Feito</span>
              <span />
            </div>

            <div className="space-y-2">
              {activeEx.sets.map((s, idx) => {
                const isWarmup = s.type === 'warmup';
                const workingNumber = activeEx.sets
                  .slice(0, idx + 1)
                  .filter((item) => item.type === 'working').length;
                const setLabel = isWarmup ? 'W' : String(workingNumber);

                return (
                  <div
                    key={s.id}
                    className={`grid grid-cols-[44px_1fr_84px_52px_34px] items-center gap-2 rounded-xl border p-2 transition ${
                      s.completed
                        ? isWarmup
                          ? 'border-amber-500/35 bg-amber-500/10'
                          : 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-950/75'
                    }`}
                  >
                    {/* Set Type Toggle Badge */}
                    <button
                      type="button"
                      onClick={() =>
                        updateSetField(activeEx.exerciseId, s.id, {
                          type: isWarmup ? 'working' : 'warmup',
                        })
                      }
                      title="Toca para alternar entre Aquecimento (W) e Trabalho"
                      className={`flex h-11 w-11 items-center justify-center rounded-xl text-sm font-extrabold transition ${
                        isWarmup
                          ? 'bg-amber-500/20 text-amber-300 ring-1 ring-inset ring-amber-500/40'
                          : 'bg-zinc-800 text-zinc-100'
                      }`}
                    >
                      {setLabel}
                    </button>

                    {/* Weight + Plate Calculator Button */}
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        aria-label="Carga em kg"
                        value={s.weightKg === 0 ? '' : s.weightKg}
                        placeholder="0"
                        onChange={(e) =>
                          updateSetField(activeEx.exerciseId, s.id, {
                            weightKg: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="h-11 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 text-center text-base font-bold tabular-nums text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPlateModal({ open: true, setId: s.id, weightKg: s.weightKg || 60 })
                        }
                        aria-label="Calculadora de discos na barra"
                        title="Calculadora de discos (barra 20 kg)"
                        className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-emerald-500/40 hover:text-emerald-300 active:scale-95"
                      >
                        <Disc className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Reps Input */}
                    <input
                      type="number"
                      min={0}
                      aria-label="Repetições"
                      value={s.reps === 0 ? '' : s.reps}
                      placeholder={String(activeEx.repMin)}
                      onChange={(e) =>
                        updateSetField(activeEx.exerciseId, s.id, {
                          reps: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="h-11 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2 text-center text-base font-bold tabular-nums text-white focus:border-emerald-500 focus:outline-none"
                    />

                    {/* Big 1-tap Check Button */}
                    <button
                      type="button"
                      onClick={() => toggleSetComplete(activeEx.exerciseId, s.id)}
                      aria-label={s.completed ? 'Desmarcar série' : 'Concluir série e descansar'}
                      className={`flex h-11 w-full items-center justify-center rounded-xl transition active:scale-90 ${
                        s.completed
                          ? 'bg-emerald-500 text-zinc-950 shadow shadow-emerald-500/30'
                          : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                      }`}
                    >
                      <Check className="h-5 w-5 stroke-[2.8]" />
                    </button>

                    {/* Remove Set */}
                    <button
                      type="button"
                      onClick={() => removeSet(activeEx.exerciseId, s.id)}
                      disabled={activeEx.sets.length <= 1}
                      aria-label="Apagar série"
                      className="flex h-9 w-8 items-center justify-center rounded-lg text-zinc-600 hover:text-rose-400 disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <p className="mt-2 text-[11px] text-zinc-500">
              Séries de aquecimento (<strong className="text-amber-300">W</strong>) não contam para
              progressão nem volume. Concluir uma série inicia o descanso silencioso automaticamente.
            </p>

            {/* Bottom Set & Navigation Actions */}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => addSet(activeEx.exerciseId, 'warmup')}
                className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20 active:scale-95"
              >
                <Flame className="h-3.5 w-3.5" />+ Aquecimento (W)
              </button>
              <button
                type="button"
                onClick={() => addSet(activeEx.exerciseId, 'working')}
                className="flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3.5 py-2.5 text-xs font-bold text-zinc-100 hover:bg-zinc-700 active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />+ Série Trabalho
              </button>

              {activeIndex < activeWorkout.exercises.length - 1 && (
                <button
                  type="button"
                  onClick={() =>
                    selectExercise(activeWorkout.exercises[activeIndex + 1].exerciseId)
                  }
                  className="ml-auto flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3.5 py-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 active:scale-95"
                >
                  Próximo
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Plate Calculator Modal */}
      <PlateCalculatorModal
        open={plateModal.open}
        onClose={() => setPlateModal((p) => ({ ...p, open: false }))}
        initialWeightKg={plateModal.weightKg}
        defaultBarWeightKg={data.preferences.defaultBarbellKg}
        onApplyWeight={(w) => {
          if (activeEx && plateModal.setId) {
            updateSetField(activeEx.exerciseId, plateModal.setId, { weightKg: w });
          }
        }}
      />

      {/* Add Exercise to Active Session Modal */}
      <Modal
        open={addExerciseOpen}
        onClose={() => setAddExerciseOpen(false)}
        title="Adicionar Exercício à Sessão"
        subtitle="Adiciona um exercício extra ou o bloco opcional de prevenção/core"
      >
        <div className="space-y-4">
          <button
            type="button"
            onClick={addOptionalPreventionBlock}
            className="w-full rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-left transition hover:bg-emerald-500/20"
          >
            <div className="text-xs font-bold text-emerald-300">
              + Bloco Opcional (Prevenção & Core)
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-400">
              Glúteo médio + Hiperextensão lombar + Core anti-rotação
            </div>
          </button>

          <form onSubmit={handleAddCustomExercise} className="space-y-3 border-t border-zinc-800 pt-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Nome do exercício
              </label>
              <input
                type="text"
                required
                placeholder="Ex.: Prancha carregada, Curl martelo..."
                value={customExName}
                onChange={(e) => setCustomExName(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Séries alvo</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={customExSets}
                  onChange={(e) => setCustomExSets(Number(e.target.value) || 2)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-bold text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Descanso (seg)
                </label>
                <input
                  type="number"
                  min={30}
                  step={15}
                  value={customExRest}
                  onChange={(e) => setCustomExRest(Number(e.target.value) || 90)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-bold text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
            >
              Adicionar ao Treino
            </button>
          </form>
        </div>
      </Modal>

      {/* Discard Confirmation Modal */}
      <Modal
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Descartar treino ativo?"
        subtitle="As séries desta sessão não serão guardadas no histórico."
      >
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmDiscard(false)}
            className="flex-1 rounded-xl bg-zinc-800 py-3 text-sm font-semibold text-zinc-200 hover:bg-zinc-700"
          >
            Voltar ao Treino
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmDiscard(false);
              discardActiveWorkout();
            }}
            className="flex-1 rounded-xl bg-rose-500 py-3 text-sm font-bold text-white hover:bg-rose-400"
          >
            Descartar
          </button>
        </div>
      </Modal>
    </div>
  );
}
