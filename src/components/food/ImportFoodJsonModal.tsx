import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, FileJson, Plus, Sparkles } from 'lucide-react';
import type { BaseFoodItem, FoodItem } from '../../types';
import { parseNutritionJsonImport } from '../../lib/nutrition';
import { Modal } from '../ui/Modal';

interface ImportFoodJsonModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (
    imported: { foods: FoodItem[]; baseFoods: BaseFoodItem[] },
    alsoAddToToday: boolean,
  ) => void;
  allowAddToToday?: boolean;
}

const EXAMPLE_PRATO_JSON = `{
  "name": "Febras de porco (3 unid.) + Arroz branco",
  "category": "prato",
  "calories": 780,
  "protein": 55,
  "carbs": 82,
  "fat": 22,
  "fiber": 2
}`;

const EXAMPLE_BASE_JSON = `{
  "name": "Salmão grelhado",
  "type": "base",
  "group": "proteinas",
  "unitMode": "grams",
  "calories": 208,
  "protein": 20,
  "carbs": 0,
  "fat": 13,
  "fiber": 0,
  "presets": [100, 150, 200]
}`;

export function ImportFoodJsonModal({
  open,
  onClose,
  onImport,
  allowAddToToday = true,
}: ImportFoodJsonModalProps) {
  const [rawJson, setRawJson] = useState('');

  const parsed = useMemo(() => {
    if (!rawJson.trim()) return null;
    return parseNutritionJsonImport(rawJson);
  }, [rawJson]);

  const totalValid = (parsed?.foods.length ?? 0) + (parsed?.baseFoods.length ?? 0);
  const canImport = Boolean(parsed && parsed.errors.length === 0 && totalValid > 0);

  const handleConfirm = (alsoAddToToday: boolean) => {
    if (!parsed || !canImport) return;
    onImport({ foods: parsed.foods, baseFoods: parsed.baseFoods }, alsoAddToToday);
    setRawJson('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Importar JSON"
      subtitle="Cola um objeto { ... } ou array [ ... ] para adicionar pratos ou alimentos base"
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRawJson(EXAMPLE_PRATO_JSON)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-zinc-700"
          >
            <FileJson className="h-3.5 w-3.5" />
            Exemplo Prato
          </button>
          <button
            type="button"
            onClick={() => setRawJson(EXAMPLE_BASE_JSON)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-zinc-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Exemplo Alimento Base (100g)
          </button>
        </div>

        <textarea
          rows={9}
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          placeholder={EXAMPLE_PRATO_JSON}
          className="w-full rounded-2xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
        />

        {/* Validation & Live Preview */}
        {parsed && parsed.errors.length > 0 && (
          <div className="space-y-1 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Corrige antes de importar:
            </div>
            <ul className="list-disc space-y-0.5 pl-5">
              {parsed.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {canImport && parsed && (
          <div className="space-y-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Pronto a importar ({totalValid} {totalValid === 1 ? 'item' : 'itens'}):
            </div>
            <div className="max-h-40 space-y-1.5 overflow-y-auto">
              {parsed.foods.map((f) => (
                <div
                  key={f.id}
                  className="rounded-lg bg-zinc-950/80 px-2.5 py-2 text-xs text-zinc-200"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{f.name}</span>
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                      {f.category}
                    </span>
                  </div>
                  <div className="mt-0.5 tabular-nums text-[11px] text-zinc-400">
                    {f.calories} kcal · {f.protein}g P · {f.carbs}g H · {f.fat}g G · {f.fiber}g F
                  </div>
                </div>
              ))}
              {parsed.baseFoods.map((b) => (
                <div
                  key={b.id}
                  className="rounded-lg bg-zinc-950/80 px-2.5 py-2 text-xs text-zinc-200"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{b.name}</span>
                    <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-sky-300">
                      Base ({b.group})
                    </span>
                  </div>
                  <div className="mt-0.5 tabular-nums text-[11px] text-zinc-400">
                    {b.perBase.calories} kcal · {b.perBase.protein}g P /{' '}
                    {b.unitMode === 'units' ? `1 ${b.unitLabel}` : `100${b.unitLabel}`}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={!canImport}
            onClick={() => handleConfirm(false)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-800 py-3 text-xs font-bold text-white transition hover:bg-zinc-700 disabled:opacity-40"
          >
            Guardar na Biblioteca
          </button>

          {allowAddToToday && (parsed?.foods.length ?? 0) > 0 && (
            <button
              type="button"
              disabled={!canImport}
              onClick={() => handleConfirm(true)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-3 text-xs font-extrabold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Guardar e Adicionar a Hoje
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
