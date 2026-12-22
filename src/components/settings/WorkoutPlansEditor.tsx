import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import type { ExerciseTemplate } from '../../types';
import { useApp } from '../../context/AppContext';
import { formatSecondsClock, uid } from '../../lib/utils';

export function WorkoutPlansEditor() {
  const { data, updatePreferences, saveWorkoutModels } = useApp();
  const [expandedWorkoutId, setExpandedWorkoutId] = useState<string | null>(null);

  const activeModel =
    data.workoutModels.find((m) => m.id === data.preferences.activeModelId) ??
    data.workoutModels[0];

  const updateExercise = (
    modelId: string,
    workoutId: string,
    exerciseId: string,
    patch: Partial<ExerciseTemplate>,
  ) => {
    const next = data.workoutModels.map((m) => {
      if (m.id !== modelId) return m;
      return {
        ...m,
        workouts: m.workouts.map((w) => {
          if (w.id !== workoutId) return w;
          return {
            ...w,
            exercises: w.exercises.map((ex) => (ex.id === exerciseId ? { ...ex, ...patch } : ex)),
          };
        }),
      };
    });
    saveWorkoutModels(next);
  };

  const addExercise = (modelId: string, workoutId: string) => {
    const fresh: ExerciseTemplate = {
      id: uid('ex'),
      name: 'Novo Exercício',
      targetSets: 2,
      repMin: 8,
      repMax: 12,
      rirTarget: 'RIR 1',
      restSeconds: 120,
    };
    const next = data.workoutModels.map((m) => {
      if (m.id !== modelId) return m;
      return {
        ...m,
        workouts: m.workouts.map((w) =>
          w.id === workoutId ? { ...w, exercises: [...w.exercises, fresh] } : w,
        ),
      };
    });
    saveWorkoutModels(next);
  };

  const removeExercise = (modelId: string, workoutId: string, exerciseId: string) => {
    const next = data.workoutModels.map((m) => {
      if (m.id !== modelId) return m;
      return {
        ...m,
        workouts: m.workouts.map((w) =>
          w.id === workoutId
            ? { ...w, exercises: w.exercises.filter((ex) => ex.id !== exerciseId) }
            : w,
        ),
      };
    });
    saveWorkoutModels(next);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
      <div>
        <h3 className="text-sm font-bold text-white">Planos de Treino (Ginásio)</h3>
        <p className="text-xs text-zinc-400">
          Alterna entre o Modelo 1 (Upper/Lower) e o Modelo 2 (Plano Original 4 Dias) e edita
          qualquer exercício, série, repetições ou tempo de descanso.
        </p>
      </div>

      {/* Model Switcher */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {data.workoutModels.map((model) => {
          const isActive = model.id === activeModel.id;
          return (
            <button
              key={model.id}
              type="button"
              onClick={() => updatePreferences({ activeModelId: model.id })}
              className={`rounded-xl border p-3 text-left transition ${
                isActive
                  ? 'border-emerald-500/60 bg-emerald-500/15'
                  : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{model.name}</span>
                {isActive && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-zinc-950">
                    <Check className="h-3 w-3" /> Ativo
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">{model.description}</p>
            </button>
          );
        })}
      </div>

      {/* Editable Workouts inside Active Model */}
      <div className="space-y-2 border-t border-zinc-800 pt-3">
        <div className="text-xs font-semibold text-zinc-300">
          Sessões em &ldquo;{activeModel.name}&rdquo;
        </div>
        {activeModel.workouts.map((w) => {
          const open = expandedWorkoutId === w.id;
          return (
            <div
              key={w.id}
              className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/70"
            >
              <button
                type="button"
                onClick={() => setExpandedWorkoutId(open ? null : w.id)}
                className="flex w-full items-center justify-between px-3.5 py-3 text-left"
              >
                <div>
                  <div className="text-xs font-bold text-white">{w.name}</div>
                  <div className="text-[11px] text-zinc-500">{w.exercises.length} exercícios</div>
                </div>
                {open ? (
                  <ChevronUp className="h-4 w-4 text-zinc-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-zinc-400" />
                )}
              </button>

              {open && (
                <div className="space-y-2.5 border-t border-zinc-800 p-3">
                  {w.exercises.map((ex) => (
                    <div
                      key={ex.id}
                      className="space-y-2 rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={ex.name}
                          onChange={(e) =>
                            updateExercise(activeModel.id, w.id, ex.id, { name: e.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-white"
                        />
                        <button
                          type="button"
                          onClick={() => removeExercise(activeModel.id, w.id, ex.id)}
                          aria-label="Apagar exercício"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        <div>
                          <label className="block text-[10px] text-zinc-500">Séries</label>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={ex.targetSets}
                            onChange={(e) =>
                              updateExercise(activeModel.id, w.id, ex.id, {
                                targetSets: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs font-bold tabular-nums text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-zinc-500">Rep mín.</label>
                          <input
                            type="number"
                            min={1}
                            value={ex.repMin}
                            onChange={(e) =>
                              updateExercise(activeModel.id, w.id, ex.id, {
                                repMin: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs font-bold tabular-nums text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-zinc-500">Rep máx.</label>
                          <input
                            type="number"
                            min={1}
                            value={ex.repMax}
                            onChange={(e) =>
                              updateExercise(activeModel.id, w.id, ex.id, {
                                repMax: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs font-bold tabular-nums text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-zinc-500">RIR</label>
                          <input
                            type="text"
                            value={ex.rirTarget}
                            onChange={(e) =>
                              updateExercise(activeModel.id, w.id, ex.id, {
                                rirTarget: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs font-semibold text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-zinc-500">
                            Desc. ({formatSecondsClock(ex.restSeconds)})
                          </label>
                          <input
                            type="number"
                            step={15}
                            min={30}
                            value={ex.restSeconds}
                            onChange={(e) =>
                              updateExercise(activeModel.id, w.id, ex.id, {
                                restSeconds: Math.max(30, Number(e.target.value) || 90),
                              })
                            }
                            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs font-bold tabular-nums text-white"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => addExercise(activeModel.id, w.id)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-700 py-2.5 text-xs font-semibold text-emerald-300 hover:border-emerald-500/40 hover:bg-emerald-500/10"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar exercício a {w.name}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
