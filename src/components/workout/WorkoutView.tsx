import { useState, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  History,
  Link2,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDatePT, formatDurationReadable, formatNumberPT } from '../../lib/utils';
import { ActiveWorkoutMode } from './ActiveWorkoutMode';
import { FootballLogger } from './FootballLogger';
import { WorkoutSummaryModal } from './WorkoutSummaryModal';

type WorkoutSubTab = 'gym' | 'football' | 'history';

export function WorkoutView() {
  const {
    data,
    activeWorkout,
    startWorkout,
    lastCompletedSession,
    clearLastCompletedSession,
    deleteWorkoutSession,
    setActiveTab,
  } = useApp();

  const [subTab, setSubTab] = useState<WorkoutSubTab>('gym');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const activeModel =
    data.workoutModels.find((m) => m.id === data.preferences.activeModelId) ??
    data.workoutModels[0];

  // Suggest next workout in rotation (not tied to fixed weekdays!)
  const mainWorkouts = activeModel.workouts.filter((w) => !w.isOptional);
  const lastGymInModel = data.workoutSessions.find((s) => s.modelId === activeModel.id);
  let suggestedTemplateId = mainWorkouts[0]?.id;
  if (lastGymInModel && mainWorkouts.length > 0) {
    const idx = mainWorkouts.findIndex((w) => w.id === lastGymInModel.workoutTemplateId);
    if (idx >= 0) {
      suggestedTemplateId = mainWorkouts[(idx + 1) % mainWorkouts.length].id;
    }
  }

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-zinc-800/80 bg-zinc-900/80 p-1.5">
        {(
          [
            {
              id: 'gym',
              label: activeWorkout ? 'Treino Ativo' : 'Ginásio',
              icon: Dumbbell,
            },
            { id: 'football', label: 'Futebol', icon: Sparkles },
            { id: 'history', label: 'Histórico', icon: History },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                active
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.id === 'gym' && activeWorkout && !active && (
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              )}
            </button>
          );
        })}
      </div>

      {/* GYM TAB */}
      {subTab === 'gym' && (
        <>
          {activeWorkout ? (
            <ActiveWorkoutMode />
          ) : (
            <div className="space-y-4">
              {/* Active Model Header */}
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Plano Ativo (Ordem livre · sem dias fixos)
                  </span>
                  <h2 className="mt-0.5 text-base font-bold text-white">{activeModel.name}</h2>
                  <p className="text-xs text-zinc-400">{activeModel.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Trocar / Editar Plano
                </button>
              </section>

              {/* Workout Cards */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {activeModel.workouts.map((tpl) => {
                  const isSuggested = tpl.id === suggestedTemplateId;
                  const lastDone = data.workoutSessions.find(
                    (s) => s.workoutTemplateId === tpl.id,
                  );

                  return (
                    <div
                      key={tpl.id}
                      className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                        isSuggested
                          ? 'border-emerald-500/50 bg-gradient-to-br from-emerald-950/30 to-zinc-900/90'
                          : 'border-zinc-800/80 bg-zinc-900/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-extrabold text-white">{tpl.name}</h3>
                          {isSuggested && (
                            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                              Próximo sugerido
                            </span>
                          )}
                          {tpl.isOptional && (
                            <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                              Opcional
                            </span>
                          )}
                        </div>
                        {tpl.subtitle && (
                          <p className="mt-0.5 text-xs text-zinc-400">{tpl.subtitle}</p>
                        )}

                        <div className="mt-3 space-y-1.5">
                          {(() => {
                            const rows: ReactNode[] = [];
                            let idx = 0;
                            while (idx < tpl.exercises.length) {
                              const ex = tpl.exercises[idx];
                              if (ex.supersetGroup) {
                                const groupName = ex.supersetGroup;
                                const grouped = [ex];
                                while (
                                  idx + 1 < tpl.exercises.length &&
                                  tpl.exercises[idx + 1].supersetGroup === groupName
                                ) {
                                  idx++;
                                  grouped.push(tpl.exercises[idx]);
                                }
                                rows.push(
                                  <div
                                    key={`ss-${groupName}-${ex.id}`}
                                    className="mt-2 rounded-xl border border-violet-500/35 bg-violet-500/10 p-2.5"
                                  >
                                    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-300">
                                      <Link2 className="h-3 w-3" />
                                      <span>Supersérie</span>
                                    </div>
                                    <div className="space-y-1 border-l-2 border-violet-400/60 pl-2.5">
                                      {grouped.map((gEx) => (
                                        <div
                                          key={gEx.id}
                                          className="flex items-center justify-between gap-2 text-xs text-violet-100"
                                        >
                                          <span className="truncate font-medium">{gEx.name}</span>
                                          <span className="shrink-0 tabular-nums text-[11px] text-violet-300/90">
                                            {gEx.targetSets}×{gEx.repMin}–{gEx.repMax}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>,
                                );
                              } else {
                                rows.push(
                                  <div
                                    key={ex.id}
                                    className="flex items-center justify-between gap-2 text-xs text-zinc-300"
                                  >
                                    <span className="truncate">{ex.name}</span>
                                    <span className="shrink-0 tabular-nums text-[11px] text-zinc-500">
                                      {ex.targetSets}×{ex.repMin}–{ex.repMax}
                                    </span>
                                  </div>,
                                );
                              }
                              idx++;
                            }
                            return rows;
                          })()}
                        </div>
                      </div>

                      <div className="mt-4 border-t border-zinc-800/70 pt-3">
                        <div className="mb-2.5 flex items-center justify-between text-[11px] text-zinc-500">
                          <span>{tpl.exercises.length} exercícios</span>
                          <span>
                            {lastDone
                              ? `Último: ${formatDatePT(lastDone.date)}`
                              : 'Ainda sem registo'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => startWorkout(activeModel.id, tpl)}
                          className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition active:scale-[0.98] ${
                            isSuggested
                              ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                              : 'bg-zinc-800 text-white hover:bg-zinc-700'
                          }`}
                        >
                          <Play className="h-4 w-4 fill-current" />
                          Iniciar Treino
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* FOOTBALL TAB */}
      {subTab === 'football' && <FootballLogger />}

      {/* HISTORY TAB */}
      {subTab === 'history' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              Histórico de Ginásio ({data.workoutSessions.length})
            </h2>
          </div>

          {data.workoutSessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 py-10 text-center text-xs text-zinc-500">
              Ainda não concluíste nenhuma sessão de ginásio.
            </div>
          ) : (
            <div className="space-y-2.5">
              {[...data.workoutSessions]
                .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))
                .map((ws) => {
                  const isOpen = expandedSessionId === ws.id;
                  return (
                    <div
                      key={ws.id}
                      className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/70"
                    >
                      <div className="flex items-center justify-between gap-2 p-4">
                        <button
                          type="button"
                          onClick={() => setExpandedSessionId(isOpen ? null : ws.id)}
                          className="flex flex-1 flex-col items-start text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-white">{ws.workoutName}</span>
                            <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                              {formatDatePT(ws.date)}
                            </span>
                            {ws.prs.length > 0 && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                <Trophy className="h-3 w-3" />
                                {ws.prs.length} PR
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs tabular-nums text-zinc-400">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatDurationReadable(ws.durationSeconds)}
                            </span>
                            <span>{ws.totalWorkingSets} séries trabalho</span>
                            <span>{formatNumberPT(ws.totalVolumeKg)} kg vol.</span>
                          </div>
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setExpandedSessionId(isOpen ? null : ws.id)}
                            aria-label="Ver detalhes"
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                          >
                            {isOpen ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteWorkoutSession(ws.id)}
                            aria-label="Apagar sessão"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="space-y-2 border-t border-zinc-800 bg-zinc-950/60 p-4">
                          {ws.exercises.map((ex) => {
                            const doneWorking = ex.sets.filter(
                              (s) => s.type === 'working' && s.completed,
                            );
                            if (doneWorking.length === 0) return null;
                            return (
                              <div key={ex.exerciseId} className="text-xs">
                                <div className="font-semibold text-zinc-200">{ex.exerciseName}</div>
                                <div className="mt-1 flex flex-wrap gap-1.5">
                                  {doneWorking.map((s, idx) => (
                                    <span
                                      key={s.id}
                                      className="rounded-lg bg-zinc-900 px-2 py-1 tabular-nums text-zinc-300 ring-1 ring-inset ring-zinc-800"
                                    >
                                      S{idx + 1}: {formatNumberPT(s.weightKg, 1)} kg × {s.reps}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {/* Session Completed Summary Modal */}
      <WorkoutSummaryModal session={lastCompletedSession} onClose={clearLastCompletedSession} />
    </div>
  );
}
