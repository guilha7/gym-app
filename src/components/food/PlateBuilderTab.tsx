import { useState } from 'react';
import { Check, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { BaseFoodGroup, BaseFoodItem, CookingState, PlateCartItem } from '../../types';
import {
  buildMealEntryFromPlateCart,
  calculateBaseFoodMacros,
  calculatePlateCartTotals,
  createPlateCartItem,
  resolveBaseFoodVariant,
  roundMacros,
} from '../../lib/nutrition';
import { formatNumberPT } from '../../lib/utils';

interface PlateBuilderTabProps {
  baseFoods: BaseFoodItem[];
  onAddPlateToDay: (
    entry: NonNullable<ReturnType<typeof buildMealEntryFromPlateCart>>['entry'],
    hasSoup: boolean,
  ) => void;
}

const GROUP_FILTERS: { id: 'all' | BaseFoodGroup; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'proteinas', label: 'Proteínas' },
  { id: 'hidratos', label: 'Hidratos' },
  { id: 'outros', label: 'Outros base' },
];

export function PlateBuilderTab({ baseFoods, onAddPlateToDay }: PlateBuilderTabProps) {
  const [groupFilter, setGroupFilter] = useState<'all' | BaseFoodGroup>('all');
  const [cart, setCart] = useState<PlateCartItem[]>([]);
  const [customPlateName, setCustomPlateName] = useState('');
  const [cookingStates, setCookingStates] = useState<Record<string, CookingState>>({});
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});

  const filteredFoods =
    groupFilter === 'all' ? baseFoods : baseFoods.filter((f) => f.group === groupFilter);

  const { totals: cartTotals, hasSoup } = calculatePlateCartTotals(cart);

  const getFoodCookingState = (food: BaseFoodItem): CookingState | undefined => {
    if (!food.states) return undefined;
    const keys = Object.keys(food.states);
    if (keys.length === 0) return undefined;
    const chosen = cookingStates[food.id];
    if (chosen && food.states[chosen]) return chosen;
    return food.defaultState && food.states[food.defaultState] ? food.defaultState : keys[0];
  };

  const setFoodCookingState = (foodId: string, nextState: CookingState) => {
    setCookingStates((prev) => ({ ...prev, [foodId]: nextState }));
  };

  const addToCart = (food: BaseFoodItem, amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const state = getFoodCookingState(food);
    const item = createPlateCartItem(food, amount, state);
    setCart((prev) => [...prev, item]);
  };

  const removeFromCart = (cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const handleConfirmPlate = () => {
    const built = buildMealEntryFromPlateCart(cart, customPlateName);
    if (!built) return;
    onAddPlateToDay(built.entry, built.hasSoup);
    setCart([]);
    setCustomPlateName('');
  };

  return (
    <div className="space-y-4">
      {/* Carrinho / Prato Atual em Tempo Real */}
      <div
        className={`rounded-2xl border p-3.5 transition ${
          cart.length > 0
            ? 'border-emerald-500/50 bg-emerald-950/25 shadow-lg shadow-emerald-950/30'
            : 'border-dashed border-zinc-800 bg-zinc-950/60'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingBag
              className={`h-4 w-4 ${cart.length > 0 ? 'text-emerald-400' : 'text-zinc-500'}`}
            />
            <span className="text-xs font-bold text-white">
              {cart.length > 0
                ? `Prato Atual (${cart.length} ${cart.length === 1 ? 'item' : 'itens'})`
                : 'Prato Atual — toca nos botões abaixo para montar'}
            </span>
          </div>

          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setCart([])}
              className="flex items-center gap-1 rounded-lg bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-zinc-400 hover:text-rose-300"
            >
              <Trash2 className="h-3 w-3" />
              Limpar
            </button>
          )}
        </div>

        {cart.length > 0 && (
          <div className="mt-3 space-y-3">
            {/* Selected items chips */}
            <div className="flex flex-wrap gap-1.5">
              {cart.map((item) => {
                const rounded = roundMacros(item.macros);
                return (
                  <span
                    key={item.cartItemId}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-zinc-950/90 py-1.5 pl-2.5 pr-1.5 text-xs text-zinc-100"
                  >
                    <span className="font-semibold">{item.displayLabel}</span>
                    <span className="tabular-nums text-[11px] text-emerald-400">
                      {rounded.calories} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.cartItemId)}
                      aria-label={`Remover ${item.displayLabel}`}
                      className="flex h-5 w-5 items-center justify-center rounded-md bg-zinc-800 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>

            {/* Live totals */}
            <div className="grid grid-cols-5 gap-1.5 rounded-xl bg-zinc-950/80 p-2.5 text-center tabular-nums">
              <div>
                <div className="text-[10px] text-zinc-500">Kcal</div>
                <div className="text-sm font-extrabold text-emerald-400">
                  {formatNumberPT(cartTotals.calories)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-zinc-500">Prot</div>
                <div className="text-sm font-extrabold text-sky-300">{cartTotals.protein}g</div>
              </div>
              <div>
                <div className="text-[10px] text-zinc-500">Hidr</div>
                <div className="text-sm font-extrabold text-emerald-300">{cartTotals.carbs}g</div>
              </div>
              <div>
                <div className="text-[10px] text-zinc-500">Gord</div>
                <div className="text-sm font-extrabold text-amber-300">{cartTotals.fat}g</div>
              </div>
              <div>
                <div className="text-[10px] text-zinc-500">Fibra</div>
                <div className="text-sm font-extrabold text-violet-300">{cartTotals.fiber}g</div>
              </div>
            </div>

            {/* Optional custom name + 1-click submit */}
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                placeholder="Nome opcional (ex.: Almoço pós-treino)..."
                value={customPlateName}
                onChange={(e) => setCustomPlateName(e.target.value)}
                className="h-10 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleConfirmPlate}
                className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-zinc-950 transition hover:bg-emerald-400 active:scale-95"
              >
                <Check className="h-4 w-4 stroke-[2.6]" />
                <span>
                  Adicionar Prato ao Dia{hasSoup ? ' (+Sopa)' : ''}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Group filter pills */}
      <div className="flex flex-wrap gap-1.5">
        {GROUP_FILTERS.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setGroupFilter(g.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              groupFilter === g.id
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-inset ring-emerald-500/40'
                : 'bg-zinc-950 text-zinc-400 ring-1 ring-inset ring-zinc-800 hover:text-zinc-200'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      {/* Modular Base Foods List */}
      <div className="space-y-2.5">
        {filteredFoods.map((food) => {
          const activeState = getFoodCookingState(food);
          const { perBase, presets } = resolveBaseFoodVariant(food, activeState);
          const baseRefLabel =
            food.unitMode === 'units'
              ? `por 1 ${food.unitLabel}`
              : `por 100${food.unitLabel}`;
          const customVal = customAmounts[food.id] ?? '';

          return (
            <div
              key={food.id}
              className="rounded-xl border border-zinc-800/90 bg-zinc-950/75 p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-zinc-100">{food.name}</span>
                    {food.isSoup && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        +250ml · Sopa
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] tabular-nums text-zinc-400">
                    {Math.round(perBase.calories)} kcal · {perBase.protein}g P · {perBase.carbs}g H
                    · {perBase.fat}g G <span className="text-zinc-500">({baseRefLabel})</span>
                  </div>
                </div>

                {/* Dynamic State / Variant Toggle (Cru/Cozido, Cozinhado/Cru, Ao natural/Em azeite) */}
                {food.states && Object.keys(food.states).length > 1 && (
                  <div
                    className="inline-flex flex-wrap gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1"
                    role="group"
                    aria-label={`Variante de ${food.name}`}
                  >
                    {Object.values(food.states).map((variant) => {
                      const isSelected = activeState === variant.stateKey;
                      return (
                        <button
                          key={variant.stateKey}
                          type="button"
                          onClick={() => setFoodCookingState(food.id, variant.stateKey)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            isSelected
                              ? 'bg-emerald-500 text-zinc-950'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {variant.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Preset quantity buttons (zero typing) */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {presets.map((preset) => {
                  const m = roundMacros(calculateBaseFoodMacros(food, preset.amount, activeState));
                  return (
                    <button
                      key={`${food.id}-${activeState ?? 'std'}-${preset.label}`}
                      type="button"
                      onClick={() => addToCart(food, preset.amount)}
                      className="flex min-h-[42px] flex-col items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-center transition hover:border-emerald-500/60 hover:bg-emerald-500/15 active:scale-95"
                    >
                      <span className="text-xs font-extrabold text-white">{preset.label}</span>
                      <span className="text-[10px] tabular-nums text-zinc-400">
                        {m.calories} kcal · {m.protein}g P
                      </span>
                    </button>
                  );
                })}

                {/* Optional custom amount input */}
                <div className="ml-auto flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    step={food.unitMode === 'units' ? '0.5' : '5'}
                    placeholder={`Outro (${food.unitLabel})`}
                    value={customVal}
                    onChange={(e) =>
                      setCustomAmounts((prev) => ({ ...prev, [food.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const num = Number(customVal);
                        if (num > 0) {
                          addToCart(food, num);
                          setCustomAmounts((prev) => ({ ...prev, [food.id]: '' }));
                        }
                      }
                    }}
                    className="h-10 w-24 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 text-xs tabular-nums text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={`Adicionar quantidade personalizada de ${food.name}`}
                    onClick={() => {
                      const num = Number(customVal);
                      if (num > 0) {
                        addToCart(food, num);
                        setCustomAmounts((prev) => ({ ...prev, [food.id]: '' }));
                      }
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950 active:scale-95"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
