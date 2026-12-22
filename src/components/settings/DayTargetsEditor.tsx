import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { DayTypeConfig } from '../../types';
import { useApp } from '../../context/AppContext';
import { uid } from '../../lib/utils';

export function DayTargetsEditor() {
  const { data, saveDayType, deleteDayType } = useApp();
  const [selectedId, setSelectedId] = useState(data.dayTypes[0]?.id ?? 'normal');
  const [savedToast, setSavedToast] = useState(false);

  const current = data.dayTypes.find((d) => d.id === selectedId) ?? data.dayTypes[0];
  const [draftState, setDraftState] = useState<{ baseKey: string; value: DayTypeConfig }>({
    baseKey: `${current.id}-${current.calories}-${current.carbs}`,
    value: { ...current },
  });

  const currentKey = `${current.id}-${current.calories}-${current.carbs}`;
  const draft = draftState.baseKey === currentKey ? draftState.value : { ...current };
  const setDraft = (next: DayTypeConfig) => setDraftState({ baseKey: currentKey, value: next });

  const handleSelect = (dt: DayTypeConfig) => {
    setSelectedId(dt.id);
    setDraftState({ baseKey: `${dt.id}-${dt.calories}-${dt.carbs}`, value: { ...dt } });
  };

  const handleAddNew = () => {
    const fresh: DayTypeConfig = {
      id: uid('daytype'),
      name: 'Novo Tipo de Dia',
      shortLabel: 'Personalizado',
      description: 'Metas personalizadas',
      calories: 3200,
      protein: 170,
      carbs: 450,
      fat: 75,
      fiber: 35,
      waterMl: 3500,
      sodiumMg: 2800,
      potassiumMg: 4000,
      magnesiumMg: 400,
    };
    saveDayType(fresh);
    setSelectedId(fresh.id);
    setDraft(fresh);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveDayType(draft);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2000);
  };

  const isBuiltIn = ['normal', 'pre_jogo', 'dia_jogo', 'descanso'].includes(draft.id);

  return (
    <div className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">Metas por Tipo de Dia</h3>
          <p className="text-xs text-zinc-400">
            Personaliza calorias, macros, fibra, água e eletrólitos para cada tipo de dia.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddNew}
          className="flex items-center gap-1 rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-zinc-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Novo Tipo
        </button>
      </div>

      {/* Selector pills */}
      <div className="flex flex-wrap gap-1.5">
        {data.dayTypes.map((dt) => (
          <button
            key={dt.id}
            type="button"
            onClick={() => handleSelect(dt)}
            className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
              dt.id === draft.id
                ? 'bg-emerald-500 text-zinc-950'
                : 'bg-zinc-950 text-zinc-400 ring-1 ring-inset ring-zinc-800 hover:text-white'
            }`}
          >
            {dt.shortLabel}
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="space-y-3 border-t border-zinc-800 pt-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Nome completo</label>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Etiqueta curta</label>
            <input
              type="text"
              value={draft.shortLabel}
              onChange={(e) => setDraft({ ...draft, shortLabel: e.target.value })}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Descrição</label>
            <input
              type="text"
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {(
            [
              { key: 'calories', label: 'Calorias (kcal)' },
              { key: 'protein', label: 'Proteína (g)' },
              { key: 'carbs', label: 'Hidratos (g)' },
              { key: 'fat', label: 'Gordura (g)' },
              { key: 'fiber', label: 'Fibra (g)' },
              { key: 'waterMl', label: 'Água (ml)' },
              { key: 'sodiumMg', label: 'Sódio (mg)' },
              { key: 'potassiumMg', label: 'Potássio (mg)' },
              { key: 'magnesiumMg', label: 'Magnésio (mg)' },
            ] as const
          ).map((f) => (
            <div key={f.key}>
              <label className="mb-1 block text-[11px] text-zinc-400">{f.label}</label>
              <input
                type="number"
                min={0}
                value={draft[f.key]}
                onChange={(e) =>
                  setDraft({ ...draft, [f.key]: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-bold tabular-nums text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          {!isBuiltIn && (
            <button
              type="button"
              onClick={() => {
                deleteDayType(draft.id);
                const next = data.dayTypes.find((d) => d.id !== draft.id) ?? data.dayTypes[0];
                if (next) handleSelect(next);
              }}
              className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Apagar
            </button>
          )}
          <button
            type="submit"
            className="ml-auto flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
          >
            <Check className="h-4 w-4" />
            {savedToast ? 'Metas guardadas!' : 'Guardar Metas'}
          </button>
        </div>
      </form>
    </div>
  );
}
