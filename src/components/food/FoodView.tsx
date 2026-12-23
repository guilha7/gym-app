import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  CupSoda,
  FileJson,
  Pencil,
  Plus,
  PlusCircle,
  Sandwich,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import type {
  CloseDaySuggestion,
  DynamicRecipe,
  FoodCategory,
  FoodItem,
  MealLogEntry,
} from '../../types';
import { useApp } from '../../context/AppContext';
import { PARENTS_PORTION_SIZES, STANDARD_MULTIPLIERS } from '../../data/defaultFoods';
import {
  buildCloseDaySuggestions,
  calculateDailyTotals,
  formatNumberPT,
  getDayTarget,
  isWeekendDate,
  uid,
} from '../../lib/utils';
import { calculateDynamicRecipeTotals, createDefaultRecipeSelections } from '../../lib/nutrition';
import { ProgressBar } from '../ui/ProgressBar';
import { Modal } from '../ui/Modal';
import { CloseTheDayCard } from './CloseTheDayCard';
import { PlateBuilderTab } from './PlateBuilderTab';
import { DynamicRecipeModal } from './DynamicRecipeModal';
import { ImportFoodJsonModal } from './ImportFoodJsonModal';

type FoodLibraryTab = 'montar' | FoodCategory;

export function FoodView() {
  const {
    data,
    selectedDate,
    currentDayLog,
    addFoodToDay,
    addQuickMeal,
    addMealEntry,
    removeMealFromDay,
    updateMealMultiplier,
    copyMealsFromYesterday,
    saveFoodItem,
    importNutritionItems,
    updateDailyLog,
  } = useApp();

  const [libraryTab, setLibraryTab] = useState<FoodLibraryTab>(() =>
    isWeekendDate(selectedDate) ? 'pais' : 'montar',
  );
  const [selectedMultiplier, setSelectedMultiplier] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Quick Add modal (Kcal + Protein)
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickKcal, setQuickKcal] = useState('');
  const [quickProt, setQuickProt] = useState('');
  const [quickCarbs, setQuickCarbs] = useState('');
  const [quickFat, setQuickFat] = useState('');

  // Dynamic Recipe Modal (Batidos & Receitas)
  const [activeRecipe, setActiveRecipe] = useState<DynamicRecipe | null>(null);

  // JSON Quick Import Modal
  const [importJsonOpen, setImportJsonOpen] = useState(false);

  // Create / Edit food item modal
  const [editingFood, setEditingFood] = useState<FoodItem | null>(null);
  const [foodModalOpen, setFoodModalOpen] = useState(false);

  const target = getDayTarget(data.dayTypes, currentDayLog.dayTypeId);
  const totals = calculateDailyTotals(currentDayLog);
  const remainingKcal = target.calories - totals.calories;
  const remainingProtein = target.protein - totals.protein;

  const suggestions = useMemo(
    () => buildCloseDaySuggestions(remainingKcal, remainingProtein, data.foods),
    [remainingKcal, remainingProtein, data.foods],
  );

  const filteredFoods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.foods.filter((f) => {
      if (q) {
        return f.name.toLowerCase().includes(q) || f.notes?.toLowerCase().includes(q);
      }
      if (libraryTab === 'montar') return false;
      return f.category === libraryTab;
    });
  }, [data.foods, libraryTab, searchQuery]);

  const showWeekendBanner =
    isWeekendDate(selectedDate) ||
    currentDayLog.dayTypeId === 'pre_jogo' ||
    currentDayLog.dayTypeId === 'dia_jogo';

  const batidoRecipe = data.recipes.find((r) => r.id === 'recipe-batido-hiper') ?? data.recipes[0] ?? null;
  const sandesRecipe = data.recipes.find((r) => r.id === 'recipe-sandes') ?? null;

  const flash = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(null), 2800);
  };

  const handleCopyYesterday = () => {
    const count = copyMealsFromYesterday(selectedDate);
    if (count === 0) {
      flash('Ontem não tinha refeições registadas.');
    } else {
      flash(`Copiadas ${count} refeições de ontem!`);
    }
  };

  const handleApplySuggestion = (sug: CloseDaySuggestion) => {
    for (const item of sug.items) {
      addFoodToDay(selectedDate, item.food, item.multiplier);
    }
    flash(`Adicionado: ${sug.title}`);
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const kcal = Number(quickKcal) || 0;
    const prot = Number(quickProt) || 0;
    if (kcal <= 0 && prot <= 0) return;
    addQuickMeal(selectedDate, {
      name: quickName || 'Adição rápida',
      calories: kcal,
      protein: prot,
      carbs: Number(quickCarbs) || 0,
      fat: Number(quickFat) || 0,
    });
    setQuickName('');
    setQuickKcal('');
    setQuickProt('');
    setQuickCarbs('');
    setQuickFat('');
    setQuickOpen(false);
    flash('Adição rápida registada!');
  };

  const openNewFoodModal = () => {
    const defaultCat: FoodCategory = libraryTab === 'montar' ? 'principais' : libraryTab;
    setEditingFood({
      id: uid('food'),
      name: '',
      category: defaultCat,
      portionLabel: '1 porção',
      calories: 300,
      protein: 20,
      carbs: 35,
      fat: 8,
      fiber: 3,
      sodiumMg: 250,
      potassiumMg: 300,
      magnesiumMg: 40,
      isCloseDayCandidate: defaultCat === 'lanches',
    });
    setFoodModalOpen(true);
  };

  const openEditFoodModal = (item: FoodItem) => {
    setEditingFood({ ...item });
    setFoodModalOpen(true);
  };

  const handleSaveFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFood || !editingFood.name.trim()) return;
    saveFoodItem(editingFood);
    setFoodModalOpen(false);
    setEditingFood(null);
    flash('Alimento guardado na biblioteca!');
  };

  const handleConfirmPlate = (entry: MealLogEntry, hasSoup: boolean) => {
    addMealEntry(selectedDate, entry, { markSoup: hasSoup });
    flash(`Adicionado: ${entry.name}`);
  };

  const handleConfirmRecipe = (entry: MealLogEntry) => {
    addMealEntry(selectedDate, entry);
    flash(`Registado: ${entry.name}`);
  };

  return (
    <div className="space-y-5">
      {/* Feedback Toast */}
      {feedbackMsg && (
        <div className="fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full border border-emerald-500/40 bg-emerald-950/95 px-4 py-2 text-xs font-semibold text-emerald-200 shadow-lg backdrop-blur">
          {feedbackMsg}
        </div>
      )}

      {/* Compact Daily Nutrition Header (Mobile-friendly 2x2 macro grid) */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {target.name}
            </span>
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="text-2xl font-extrabold tabular-nums text-white">
                {formatNumberPT(totals.calories)}
              </span>
              <span className="text-xs font-medium tabular-nums text-zinc-400">
                / {formatNumberPT(target.calories)} kcal
              </span>
            </div>
          </div>

          <span className="rounded-lg bg-zinc-950/90 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-emerald-300">
            {remainingKcal > 50
              ? `Faltam ~${formatNumberPT(remainingKcal)} kcal`
              : 'Na zona alvo'}
          </span>
        </div>

        <div className="mt-2.5">
          <ProgressBar value={totals.calories} max={target.calories} heightClass="h-2" />
        </div>

        {/* Clean 2x2 Grid on Mobile, 4 Columns on Desktop */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            {
              label: 'Proteína',
              val: totals.protein,
              max: target.protein,
              color: 'bg-sky-400',
              text: 'text-sky-300',
            },
            {
              label: 'Hidratos',
              val: totals.carbs,
              max: target.carbs,
              color: 'bg-emerald-400',
              text: 'text-emerald-300',
            },
            {
              label: 'Gordura',
              val: totals.fat,
              max: target.fat,
              color: 'bg-amber-400',
              text: 'text-amber-300',
            },
            {
              label: 'Fibra',
              val: totals.fiber,
              max: target.fiber,
              color: 'bg-violet-400',
              text: 'text-violet-300',
            },
          ].map((m) => (
            <div
              key={m.label}
              className="min-w-0 rounded-xl border border-zinc-800/70 bg-zinc-950/70 px-2.5 py-2"
            >
              <div className="flex items-baseline justify-between gap-1">
                <span className="truncate text-[11px] text-zinc-400">{m.label}</span>
                <span className={`shrink-0 text-xs font-bold tabular-nums ${m.text}`}>
                  {m.val}/{m.max}g
                </span>
              </div>
              <div className="mt-1.5">
                <ProgressBar value={m.val} max={m.max} colorClass={m.color} heightClass="h-1" />
              </div>
            </div>
          ))}
        </div>

        {/* Quick Action Row */}
        <div className="mt-3 flex flex-wrap gap-2">
          {batidoRecipe && (
            <button
              type="button"
              onClick={() => setActiveRecipe(batidoRecipe)}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-200 ring-1 ring-inset ring-emerald-500/40 hover:bg-emerald-500/30 active:scale-95"
            >
              <CupSoda className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>Batido (Modular)</span>
            </button>
          )}
          {sandesRecipe && (
            <button
              type="button"
              onClick={() => setActiveRecipe(sandesRecipe)}
              className="flex items-center gap-1.5 rounded-xl bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 ring-1 ring-inset ring-amber-500/35 hover:bg-amber-500/25 active:scale-95"
            >
              <Sandwich className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>Montar Sandes</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setImportJsonOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 ring-1 ring-inset ring-sky-500/35 hover:bg-sky-500/25 active:scale-95"
          >
            <FileJson className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span>Importar JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700 active:scale-95"
          >
            <Zap className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>Rápido (Kcal + Prot)</span>
          </button>
          <button
            type="button"
            onClick={handleCopyYesterday}
            className="flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700 active:scale-95"
          >
            <Copy className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span>Copiar de ontem</span>
          </button>
          <button
            type="button"
            onClick={openNewFoodModal}
            className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 active:scale-95"
          >
            <PlusCircle className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>Novo alimento</span>
          </button>
        </div>
      </section>

      {/* Contextual Weekend Pre-Game Checklist */}
      {showWeekendBanner && (
        <section className="rounded-2xl border border-sky-500/30 bg-sky-950/20 p-3.5">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold text-sky-200">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" />
            Lembrete Pré-Jogo / Fim de Semana
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
            {[
              { key: 'carbLoadSatNight' as const, text: 'Reforçar hidratos sábado à noite' },
              {
                key: 'avoidHeavyFiber3h' as const,
                text: 'Sem fibra alta / rojões / panados nas 3h pré-jogo',
              },
              { key: 'hydrationSodiumBoost' as const, text: 'Reforçar água + sódio' },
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
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-medium transition ${
                    checked
                      ? 'border-sky-500/40 bg-sky-500/15 text-sky-100'
                      : 'border-zinc-800 bg-zinc-950/60 text-zinc-300'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      checked ? 'border-sky-400 bg-sky-400 text-zinc-950' : 'border-zinc-600'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span>{item.text}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Sugestor "Fecha o Dia" (recolhido por defeito) */}
      <CloseTheDayCard
        remainingKcal={remainingKcal}
        remainingProtein={remainingProtein}
        consumedPct={target.calories > 0 ? Math.round((totals.calories / target.calories) * 100) : 0}
        suggestions={suggestions}
        onApplySuggestion={handleApplySuggestion}
      />

      {/* Biblioteca de 1 Clique + Montar Prato */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">Adicionar em 1 Clique</h2>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Procurar prato ou lanche..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-full rounded-xl border border-zinc-800 bg-zinc-950 pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* 4 Category Tabs */}
        {!searchQuery && (
          <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-950 p-1 sm:grid-cols-4">
            {(
              [
                { id: 'montar', label: 'Montar Prato' },
                { id: 'principais', label: 'Principais' },
                { id: 'lanches', label: 'Lanches & Batido' },
                { id: 'pais', label: 'Comida dos Pais' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLibraryTab(tab.id)}
                className={`rounded-lg px-2 py-2 text-xs font-bold transition ${
                  libraryTab === tab.id
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* TAB: MONTAR PRATO / ALIMENTOS BASE */}
        {!searchQuery && libraryTab === 'montar' ? (
          <PlateBuilderTab baseFoods={data.baseFoods} onAddPlateToDay={handleConfirmPlate} />
        ) : (
          <>
            {/* Receitas Dinâmicas (Batidos modulares com toggles) dentro de Lanches & Batido */}
            {!searchQuery && libraryTab === 'lanches' && data.recipes.length > 0 && (
              <div className="mb-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Batidos & Receitas Dinâmicas (ligar/desligar ingredientes)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {data.recipes.map((rec) => {
                    const base = calculateDynamicRecipeTotals(
                      rec,
                      createDefaultRecipeSelections(rec),
                    ).totals;
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => setActiveRecipe(rec)}
                        className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/35 to-zinc-950/90 p-3 text-left transition hover:border-emerald-400/60 active:scale-[0.99]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <CupSoda className="h-4 w-4 shrink-0 text-emerald-400" />
                            <span className="truncate text-sm font-bold text-white">
                              {rec.name}
                            </span>
                          </div>
                          <div className="mt-1 text-xs tabular-nums text-zinc-400">
                            <span className="font-semibold text-emerald-400">
                              {formatNumberPT(base.calories)} kcal
                            </span>{' '}
                            · <span className="text-sky-300">{base.protein}g P</span> · {base.carbs}
                            g H · {base.fat}g G
                          </div>
                          <div className="mt-0.5 text-[10px] text-emerald-300/80">
                            Toca para personalizar ingredientes ON/OFF e quantidades →
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Multiplier bar (for Principais & Lanches) */}
            {(libraryTab !== 'pais' || searchQuery) && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-950/70 px-3 py-2">
                <span className="text-[11px] font-medium text-zinc-400">
                  Porção / Multiplicador:
                </span>
                <div className="flex flex-wrap gap-1">
                  {STANDARD_MULTIPLIERS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMultiplier(m)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums transition ${
                        selectedMultiplier === m
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                      }`}
                    >
                      {m}x
                    </button>
                  ))}
                </div>
              </div>
            )}

            {libraryTab === 'pais' && !searchQuery && (
              <div className="mb-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Modo sem balança (Fim de semana): escolhe o prato e toca diretamente em{' '}
                <strong>Normal</strong>, <strong>Cheio</strong> ou <strong>Repetir</strong>.
              </div>
            )}

            {/* Food Cards */}
            <div className="space-y-2">
              {filteredFoods.map((food) => {
                const isParentsDish = food.category === 'pais';

                if (isParentsDish) {
                  return (
                    <div
                      key={food.id}
                      className="rounded-xl border border-zinc-800 bg-zinc-950/75 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-white">{food.name}</div>
                          {food.notes && (
                            <p className="mt-0.5 text-[11px] text-zinc-400">{food.notes}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditFoodModal(food)}
                          aria-label={`Editar ${food.name}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {PARENTS_PORTION_SIZES.map((sz) => (
                          <button
                            key={sz.label}
                            type="button"
                            onClick={() => {
                              addFoodToDay(selectedDate, food, sz.multiplier, sz.label);
                              flash(`Adicionado: ${food.name} (${sz.label})`);
                            }}
                            className="flex flex-col items-center rounded-xl border border-zinc-800 bg-zinc-900 px-2 py-2.5 text-center transition hover:border-emerald-500/50 hover:bg-emerald-500/10 active:scale-95"
                          >
                            <span className="text-xs font-bold text-white">{sz.label}</span>
                            <span className="mt-0.5 text-[11px] font-semibold tabular-nums text-emerald-400">
                              {formatNumberPT(Math.round(food.calories * sz.multiplier))} kcal
                            </span>
                            <span className="text-[10px] tabular-nums text-sky-300">
                              {Math.round(food.protein * sz.multiplier)}g prot
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                }

                const scaledKcal = Math.round(food.calories * selectedMultiplier);
                const scaledProt = Math.round(food.protein * selectedMultiplier);
                const scaledCarbs = Math.round(food.carbs * selectedMultiplier);
                const scaledFat = Math.round(food.fat * selectedMultiplier);
                const linkedRecipe =
                  food.id === 'food-batido-hiper' ? data.recipes[0] ?? null : null;

                return (
                  <div
                    key={food.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/90 bg-zinc-950/70 p-3 transition hover:border-zinc-700"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-zinc-100">{food.name}</span>
                        {food.isValerianTea && (
                          <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-300">
                            +250 ml água
                          </span>
                        )}
                        {food.isSoup && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            Marca sopa
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs tabular-nums text-zinc-400">
                        <span className="font-bold text-emerald-400">
                          {formatNumberPT(scaledKcal)} kcal
                        </span>
                        <span className="text-sky-300">{scaledProt}g P</span>
                        <span>{scaledCarbs}g H</span>
                        <span>{scaledFat}g G</span>
                        {food.fiber > 0 && (
                          <span className="text-violet-300">
                            {Math.round(food.fiber * selectedMultiplier)}g F
                          </span>
                        )}
                      </div>
                      {food.notes && (
                        <p className="mt-0.5 text-[11px] text-zinc-500">{food.notes}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {linkedRecipe && (
                        <button
                          type="button"
                          onClick={() => setActiveRecipe(linkedRecipe)}
                          title="Personalizar ingredientes ON/OFF"
                          className="flex h-10 items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25 active:scale-95"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Modular</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditFoodModal(food)}
                        aria-label={`Editar ${food.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          addFoodToDay(selectedDate, food, selectedMultiplier);
                          flash(
                            `Adicionado: ${food.name}${selectedMultiplier !== 1 ? ` (${selectedMultiplier}x)` : ''}`,
                          );
                        }}
                        aria-label={`Adicionar ${food.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-zinc-950 transition hover:bg-emerald-400 active:scale-90"
                      >
                        <Plus className="h-5 w-5 stroke-[2.6]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Registos de Hoje */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">
              Diário de Hoje ({currentDayLog.meals.length})
            </h2>
          </div>
          <span className="text-xs font-semibold tabular-nums text-zinc-400">
            {formatNumberPT(totals.calories)} kcal · {totals.protein}g prot
          </span>
        </div>

        {currentDayLog.meals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 py-8 text-center text-xs text-zinc-500">
            Ainda não registaste refeições hoje. Monta o prato ou usa os atalhos de 1 clique acima!
          </div>
        ) : (
          <div className="space-y-2">
            {currentDayLog.meals.map((meal) => (
              <div
                key={meal.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/75 p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] tabular-nums text-zinc-500">{meal.timestamp}</span>
                    <span className="truncate text-sm font-semibold text-zinc-100">
                      {meal.name}
                    </span>
                    {meal.portionSizeLabel && (
                      <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                        {meal.portionSizeLabel}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2.5 text-xs tabular-nums text-zinc-400">
                    <span className="font-semibold text-emerald-400">
                      {formatNumberPT(meal.calories)} kcal
                    </span>
                    <span className="text-sky-300">{meal.protein}g P</span>
                    <span>{meal.carbs}g H</span>
                    <span>{meal.fat}g G</span>
                    {meal.fiber > 0 && <span className="text-violet-300">{meal.fiber}g F</span>}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5">
                  {!meal.isQuickAdd && (
                    <select
                      aria-label="Alterar multiplicador"
                      value={meal.multiplier}
                      onChange={(e) =>
                        updateMealMultiplier(selectedDate, meal.id, Number(e.target.value))
                      }
                      className="h-9 rounded-lg border border-zinc-800 bg-zinc-900 px-2 text-xs font-semibold tabular-nums text-zinc-200 focus:border-emerald-500 focus:outline-none"
                    >
                      {[0.5, 0.75, 1, 1.25, 1.35, 1.5, 1.75, 2].map((m) => (
                        <option key={m} value={m}>
                          {m}x
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => removeMealFromDay(selectedDate, meal.id)}
                    aria-label="Remover refeição"
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modal: Batido / Receita Dinâmica */}
      <DynamicRecipeModal
        recipe={activeRecipe}
        onClose={() => setActiveRecipe(null)}
        onConfirmMeal={handleConfirmRecipe}
      />

      {/* Modal: Importar JSON */}
      <ImportFoodJsonModal
        open={importJsonOpen}
        onClose={() => setImportJsonOpen(false)}
        onImport={(imported, alsoAdd) => {
          importNutritionItems(imported, alsoAdd ? selectedDate : undefined);
          const count = imported.foods.length + imported.baseFoods.length;
          flash(
            alsoAdd
              ? `Importados ${count} itens e adicionados a hoje!`
              : `Importados ${count} itens para a biblioteca!`,
          );
        }}
      />

      {/* Modal: Adicionar Rápido (Kcal + Proteína) */}
      <Modal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        title="Adicionar Rápido"
        subtitle="Ideal para dias corridos — basta Kcal e Proteína"
      >
        <form onSubmit={handleQuickSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Descrição (opcional)
            </label>
            <input
              type="text"
              placeholder="Ex.: Jantar fora, gelado, lanche rápido"
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-300">
                Calorias (kcal) *
              </label>
              <input
                type="number"
                required
                min={0}
                placeholder="450"
                value={quickKcal}
                onChange={(e) => setQuickKcal(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-base font-bold tabular-nums text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-sky-300">Proteína (g) *</label>
              <input
                type="number"
                required
                min={0}
                placeholder="30"
                value={quickProt}
                onChange={(e) => setQuickProt(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-base font-bold tabular-nums text-white focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Hidratos (g, opcional)
              </label>
              <input
                type="number"
                min={0}
                placeholder="0"
                value={quickCarbs}
                onChange={(e) => setQuickCarbs(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm tabular-nums text-white focus:border-zinc-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Gordura (g, opcional)
              </label>
              <input
                type="number"
                min={0}
                placeholder="0"
                value={quickFat}
                onChange={(e) => setQuickFat(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm tabular-nums text-white focus:border-zinc-600 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
          >
            Guardar no Diário
          </button>
        </form>
      </Modal>

      {/* Modal: Criar / Editar Alimento na Biblioteca */}
      <Modal
        open={foodModalOpen}
        onClose={() => setFoodModalOpen(false)}
        title={
          editingFood && data.foods.some((f) => f.id === editingFood.id)
            ? 'Editar Alimento'
            : 'Novo Alimento'
        }
        subtitle="100% editável — os valores guardados ficam disponíveis em 1 clique"
      >
        {editingFood && (
          <form onSubmit={handleSaveFood} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Nome</label>
              <input
                type="text"
                required
                value={editingFood.name}
                onChange={(e) => setEditingFood({ ...editingFood, name: e.target.value })}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Categoria</label>
                <select
                  value={editingFood.category}
                  onChange={(e) =>
                    setEditingFood({ ...editingFood, category: e.target.value as FoodCategory })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="principais">Principais (Seg–Sex)</option>
                  <option value="lanches">Peq.-almoço & Lanches</option>
                  <option value="pais">Comida dos Pais</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Porção base</label>
                <input
                  type="text"
                  value={editingFood.portionLabel}
                  onChange={(e) => setEditingFood({ ...editingFood, portionLabel: e.target.value })}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(
                [
                  { key: 'calories', label: 'Kcal' },
                  { key: 'protein', label: 'Prot (g)' },
                  { key: 'carbs', label: 'Hidr (g)' },
                  { key: 'fat', label: 'Gord (g)' },
                  { key: 'fiber', label: 'Fibra (g)' },
                  { key: 'sodiumMg', label: 'Sódio (mg)' },
                  { key: 'potassiumMg', label: 'Potássio (mg)' },
                  { key: 'magnesiumMg', label: 'Magnésio (mg)' },
                ] as const
              ).map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                    {field.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingFood[field.key]}
                    onChange={(e) =>
                      setEditingFood({
                        ...editingFood,
                        [field.key]: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-sm font-semibold tabular-nums text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Notas (opcional)
              </label>
              <input
                type="text"
                value={editingFood.notes ?? ''}
                onChange={(e) => setEditingFood({ ...editingFood, notes: e.target.value })}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
            >
              Guardar Alimento
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
