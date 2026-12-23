import { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import type { DynamicRecipe, MealLogEntry, RecipeIngredientSelection } from '../../types';
import {
  buildMealEntryFromDynamicRecipe,
  calculateDynamicRecipeTotals,
  createDefaultRecipeSelections,
  roundMacros,
} from '../../lib/nutrition';
import { formatNumberPT } from '../../lib/utils';
import { Modal } from '../ui/Modal';

interface DynamicRecipeModalProps {
  recipe: DynamicRecipe | null;
  onClose: () => void;
  onConfirmMeal: (entry: MealLogEntry) => void;
}

function DynamicRecipeBody({
  recipe,
  onClose,
  onConfirmMeal,
}: {
  recipe: DynamicRecipe;
  onClose: () => void;
  onConfirmMeal: (entry: MealLogEntry) => void;
}) {
  const [selections, setSelections] = useState<RecipeIngredientSelection[]>(() =>
    createDefaultRecipeSelections(recipe),
  );

  const { totals, enabledCount, disabledNames, breakdown } = calculateDynamicRecipeTotals(
    recipe,
    selections,
  );

  const toggleIngredient = (ingredientId: string) => {
    setSelections((prev) =>
      prev.map((s) => (s.ingredientId === ingredientId ? { ...s, enabled: !s.enabled } : s)),
    );
  };

  const setIngredientAmount = (ingredientId: string, amount: number) => {
    setSelections((prev) =>
      prev.map((s) =>
        s.ingredientId === ingredientId
          ? { ...s, enabled: true, amount: Math.max(0, amount) }
          : s,
      ),
    );
  };

  const resetDefaults = () => {
    setSelections(createDefaultRecipeSelections(recipe));
  };

  const handleConfirm = () => {
    const entry = buildMealEntryFromDynamicRecipe(recipe, selections);
    if (!entry) return;
    onConfirmMeal(entry);
    onClose();
  };

  const activeSummary = recipe.summarizeEnabledPrefix
    ? breakdown
        .filter((b) => b.enabled && b.amount > 0)
        .map((b) => b.ingredient.name)
        .join(' + ')
    : '';

  return (
    <div className="space-y-4">
      {/* Ingredients List (with optional group headers like Pães / Recheios) */}
      <div className="space-y-2.5">
        {breakdown.map(({ ingredient, enabled, amount, macros }, idx) => {
          const rounded = roundMacros(macros);
          const prevGroup = idx > 0 ? breakdown[idx - 1].ingredient.groupLabel : undefined;
          const showGroupHeader = Boolean(
            ingredient.groupLabel && ingredient.groupLabel !== prevGroup,
          );
          return (
            <div key={ingredient.id} className="space-y-2">
              {showGroupHeader && (
                <div className="pt-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                  {ingredient.groupLabel}
                </div>
              )}
              <div
                className={`rounded-2xl border p-3 transition ${
                  enabled
                    ? 'border-zinc-700/90 bg-zinc-950/90'
                    : 'border-zinc-800/60 bg-zinc-950/40 opacity-60'
                }`}
              >
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => toggleIngredient(ingredient.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                      enabled
                        ? 'border-emerald-400 bg-emerald-500 text-zinc-950'
                        : 'border-zinc-700 bg-zinc-900 text-transparent'
                    }`}
                  >
                    <Check className="h-4 w-4 stroke-[3]" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-white">{ingredient.name}</div>
                    <div className="text-[11px] tabular-nums text-zinc-400">
                      {enabled ? (
                        <>
                          <span className="font-semibold text-emerald-400">
                            {rounded.calories} kcal
                          </span>{' '}
                          · <span className="text-sky-300">{rounded.protein}g P</span> ·{' '}
                          {rounded.carbs}g H · {rounded.fat}g G
                          {rounded.fiber > 0 ? ` · ${rounded.fiber}g F` : ''}
                        </>
                      ) : (
                        'Desligado neste registo'
                      )}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => toggleIngredient(ingredient.id)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                    enabled
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-zinc-800 text-zinc-500'
                  }`}
                >
                  {enabled ? 'ON' : 'OFF'}
                </button>
              </div>

              {enabled && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-8">
                  {ingredient.presets.map((p) => {
                    const isActive = Math.abs(amount - p.amount) < 0.001;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setIngredientAmount(ingredient.id, p.amount)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold tabular-nums transition active:scale-95 ${
                          isActive
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}

                  <div className="ml-auto flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      step={ingredient.unitMode === 'units' ? '0.5' : '5'}
                      aria-label={`Quantidade de ${ingredient.name}`}
                      value={amount}
                      onChange={(e) =>
                        setIngredientAmount(ingredient.id, Math.max(0, Number(e.target.value) || 0))
                      }
                      className="h-8 w-16 rounded-lg border border-zinc-800 bg-zinc-900 px-2 text-center text-xs font-bold tabular-nums text-white focus:border-emerald-500 focus:outline-none"
                    />
                    <span className="text-[11px] text-zinc-500">{ingredient.unitLabel}</span>
                  </div>
                </div>
              )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Totals Bar */}
      <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/30 p-3.5">
        {recipe.summarizeEnabledPrefix && activeSummary && (
          <p className="mb-2 truncate text-center text-xs font-semibold text-emerald-200">
            {recipe.summarizeEnabledPrefix}: {activeSummary}
          </p>
        )}
        <div className="grid grid-cols-5 gap-1.5 text-center tabular-nums">
          <div>
            <div className="text-[10px] text-zinc-400">Kcal</div>
            <div className="text-base font-extrabold text-emerald-400">
              {formatNumberPT(totals.calories)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-zinc-400">Prot</div>
            <div className="text-base font-extrabold text-sky-300">{totals.protein}g</div>
          </div>
          <div>
            <div className="text-[10px] text-zinc-400">Hidr</div>
            <div className="text-base font-extrabold text-emerald-300">{totals.carbs}g</div>
          </div>
          <div>
            <div className="text-[10px] text-zinc-400">Gord</div>
            <div className="text-base font-extrabold text-amber-300">{totals.fat}g</div>
          </div>
          <div>
            <div className="text-[10px] text-zinc-400">Fibra</div>
            <div className="text-base font-extrabold text-violet-300">{totals.fiber}g</div>
          </div>
        </div>

        {disabledNames.length > 0 && (
          <p className="mt-2 text-center text-[11px] text-zinc-400">
            Sem: {disabledNames.join(', ')} (a receita base mantém-se intacta para amanhã)
          </p>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={resetDefaults}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-zinc-800 px-3.5 py-3 text-xs font-bold text-zinc-300 hover:bg-zinc-700"
          title="Repor receita base"
        >
          <RotateCcw className="h-4 w-4" />
          Repor
        </button>
        <button
          type="button"
          disabled={enabledCount === 0}
          onClick={handleConfirm}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40"
        >
          <Check className="h-4 w-4 stroke-[2.8]" />
          Registar no Dia (+{formatNumberPT(totals.calories)} kcal)
        </button>
      </div>
    </div>
  );
}

export function DynamicRecipeModal({ recipe, onClose, onConfirmMeal }: DynamicRecipeModalProps) {
  return (
    <Modal
      open={Boolean(recipe)}
      onClose={onClose}
      title={recipe?.name ?? 'Receita Dinâmica'}
      subtitle={recipe?.description}
      maxWidthClass="max-w-xl"
    >
      {recipe && (
        <DynamicRecipeBody
          key={recipe.id}
          recipe={recipe}
          onClose={onClose}
          onConfirmMeal={onConfirmMeal}
        />
      )}
    </Modal>
  );
}
