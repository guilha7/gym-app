import type {
  BaseFoodGroup,
  BaseFoodItem,
  BaseFoodPreset,
  BaseFoodUnitMode,
  CookingState,
  DynamicRecipe,
  FoodCategory,
  FoodItem,
  MacroProfile,
  MealLogEntry,
  PlateCartItem,
  RecipeIngredient,
  RecipeIngredientSelection,
} from '../types';
import { uid } from './utils';

export function createZeroMacros(): MacroProfile {
  return {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    sodiumMg: 0,
    potassiumMg: 0,
    magnesiumMg: 0,
    waterMl: 0,
  };
}

/**
 * Scales a MacroProfile by amount according to unitMode:
 * - 'grams' / 'ml': perBase is per 100g / 100ml -> factor = amount / 100
 * - 'units': perBase is per 1 unit -> factor = amount
 */
export function scaleMacros(
  perBase: MacroProfile,
  unitMode: BaseFoodUnitMode,
  amount: number,
): MacroProfile {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const factor = unitMode === 'units' ? safeAmount : safeAmount / 100;
  return {
    calories: perBase.calories * factor,
    protein: perBase.protein * factor,
    carbs: perBase.carbs * factor,
    fat: perBase.fat * factor,
    fiber: perBase.fiber * factor,
    sodiumMg: perBase.sodiumMg * factor,
    potassiumMg: perBase.potassiumMg * factor,
    magnesiumMg: perBase.magnesiumMg * factor,
    waterMl: (perBase.waterMl ?? 0) * factor,
  };
}

export function roundMacros(m: MacroProfile): MacroProfile {
  return {
    calories: Math.round(m.calories),
    protein: Math.round(m.protein),
    carbs: Math.round(m.carbs),
    fat: Math.round(m.fat),
    fiber: Math.round(m.fiber),
    sodiumMg: Math.round(m.sodiumMg),
    potassiumMg: Math.round(m.potassiumMg),
    magnesiumMg: Math.round(m.magnesiumMg),
    waterMl: Math.round(m.waterMl ?? 0),
  };
}

export function sumMacros(list: MacroProfile[]): MacroProfile {
  const raw = list.reduce<MacroProfile>((acc, item) => {
    acc.calories += item.calories;
    acc.protein += item.protein;
    acc.carbs += item.carbs;
    acc.fat += item.fat;
    acc.fiber += item.fiber;
    acc.sodiumMg += item.sodiumMg;
    acc.potassiumMg += item.potassiumMg;
    acc.magnesiumMg += item.magnesiumMg;
    acc.waterMl = (acc.waterMl ?? 0) + (item.waterMl ?? 0);
    return acc;
  }, createZeroMacros());
  return roundMacros(raw);
}

/**
 * Resolves the active perBase macros and presets for a BaseFoodItem,
 * honoring any state/variant toggle (e.g. Cru/Cozido, Cozinhado/Cru, Ao natural/Em azeite).
 */
export function resolveBaseFoodVariant(
  food: BaseFoodItem,
  cookingState?: CookingState,
): {
  effectiveState?: CookingState;
  stateLabel?: string;
  perBase: MacroProfile;
  presets: BaseFoodPreset[];
} {
  if (food.states) {
    const keys = Object.keys(food.states);
    if (keys.length > 0) {
      const requestedKey = cookingState ?? food.defaultState ?? keys[0];
      const variant = food.states[requestedKey] ?? food.states[food.defaultState ?? keys[0]] ?? food.states[keys[0]];
      return {
        effectiveState: variant.stateKey,
        stateLabel: variant.label,
        perBase: variant.perBase,
        presets: variant.presets,
      };
    }
  }
  return {
    perBase: food.perBase,
    presets: food.presets,
  };
}

export function calculateBaseFoodMacros(
  food: BaseFoodItem,
  amount: number,
  cookingState?: CookingState,
): MacroProfile {
  const { perBase } = resolveBaseFoodVariant(food, cookingState);
  return scaleMacros(perBase, food.unitMode, amount);
}

export function formatAmountLabel(
  food: BaseFoodItem,
  amount: number,
  cookingState?: CookingState,
): string {
  const { stateLabel } = resolveBaseFoodVariant(food, cookingState);
  const amountStr = Number.isInteger(amount) ? String(amount) : String(amount).replace('.', ',');
  if (food.unitMode === 'grams' || food.unitMode === 'ml') {
    const base = `${amountStr}${food.unitLabel}`;
    return stateLabel ? `${base} ${stateLabel.toLowerCase()}` : base;
  }
  return `${amountStr} ${food.unitLabel}`;
}

export function createPlateCartItem(
  food: BaseFoodItem,
  amount: number,
  cookingState?: CookingState,
): PlateCartItem {
  const { effectiveState } = resolveBaseFoodVariant(food, cookingState);
  const macros = calculateBaseFoodMacros(food, amount, effectiveState);
  const qtyText = formatAmountLabel(food, amount, effectiveState);
  return {
    cartItemId: uid('cart'),
    food,
    amount,
    cookingState: effectiveState,
    displayLabel: `${food.name} (${qtyText})`,
    macros,
  };
}

export function calculatePlateCartTotals(items: PlateCartItem[]): {
  totals: MacroProfile;
  hasSoup: boolean;
} {
  return {
    totals: sumMacros(items.map((i) => i.macros)),
    hasSoup: items.some((i) => Boolean(i.food.isSoup)),
  };
}

export function buildMealEntryFromPlateCart(
  items: PlateCartItem[],
  customTitle?: string,
): { entry: MealLogEntry; hasSoup: boolean } | null {
  if (items.length === 0) return null;
  const { totals, hasSoup } = calculatePlateCartTotals(items);
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  const autoName = items.map((i) => i.displayLabel).join(' + ');
  const finalName = customTitle?.trim() ? customTitle.trim() : autoName;

  const entry: MealLogEntry = {
    id: uid('plate'),
    name: finalName,
    category: 'principais',
    multiplier: 1,
    portionSizeLabel: items.length === 1 ? formatAmountLabel(items[0].food, items[0].amount, items[0].cookingState) : `Prato (${items.length} itens)`,
    calories: totals.calories,
    protein: totals.protein,
    carbs: totals.carbs,
    fat: totals.fat,
    fiber: totals.fiber,
    sodiumMg: totals.sodiumMg,
    potassiumMg: totals.potassiumMg,
    magnesiumMg: totals.magnesiumMg,
    waterMl: totals.waterMl ?? 0,
    timestamp: `${hh}:${mm}`,
    isQuickAdd: true,
  };

  return { entry, hasSoup };
}

// ==========================================
// BATIDOS E RECEITAS DINÂMICAS
// ==========================================
export function createDefaultRecipeSelections(recipe: DynamicRecipe): RecipeIngredientSelection[] {
  return recipe.ingredients.map((ing) => ({
    ingredientId: ing.id,
    enabled: ing.defaultEnabled,
    amount: ing.defaultAmount,
  }));
}

export function calculateIngredientMacros(
  ingredient: RecipeIngredient,
  enabled: boolean,
  amount: number,
): MacroProfile {
  if (!enabled) return createZeroMacros();
  return scaleMacros(ingredient.perBase, ingredient.unitMode, amount);
}

export function calculateDynamicRecipeTotals(
  recipe: DynamicRecipe,
  selections: RecipeIngredientSelection[],
): {
  totals: MacroProfile;
  enabledCount: number;
  disabledNames: string[];
  breakdown: { ingredient: RecipeIngredient; enabled: boolean; amount: number; macros: MacroProfile }[];
} {
  const byId = new Map(selections.map((s) => [s.ingredientId, s]));
  const breakdown = recipe.ingredients.map((ingredient) => {
    const sel = byId.get(ingredient.id);
    const enabled = sel ? sel.enabled : ingredient.defaultEnabled;
    const amount = sel ? sel.amount : ingredient.defaultAmount;
    const macros = calculateIngredientMacros(ingredient, enabled, amount);
    return { ingredient, enabled, amount, macros };
  });

  const totals = sumMacros(breakdown.map((b) => b.macros));
  const enabledCount = breakdown.filter((b) => b.enabled && b.amount > 0).length;
  const disabledNames = breakdown
    .filter((b) => !b.enabled && b.ingredient.defaultEnabled)
    .map((b) => b.ingredient.name);

  return { totals, enabledCount, disabledNames, breakdown };
}

export function buildMealEntryFromDynamicRecipe(
  recipe: DynamicRecipe,
  selections: RecipeIngredientSelection[],
): MealLogEntry | null {
  const { totals, enabledCount, disabledNames, breakdown } = calculateDynamicRecipeTotals(
    recipe,
    selections,
  );
  if (enabledCount === 0) return null;

  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  let finalName: string;
  if (recipe.summarizeEnabledPrefix) {
    const activeNames = breakdown
      .filter((b) => b.enabled && b.amount > 0)
      .map((b) => b.ingredient.name);
    finalName = `${recipe.summarizeEnabledPrefix}: ${activeNames.join(' + ')}`;
  } else {
    const suffix =
      disabledNames.length > 0 && disabledNames.length <= 2
        ? ` (sem ${disabledNames.map((n) => n.toLowerCase()).join(' e ')})`
        : disabledNames.length > 2
          ? ' (personalizado)'
          : '';
    finalName = `${recipe.name}${suffix}`;
  }

  return {
    id: uid('recipe'),
    name: finalName,
    category: recipe.category,
    multiplier: 1,
    portionSizeLabel: 'Receita',
    calories: totals.calories,
    protein: totals.protein,
    carbs: totals.carbs,
    fat: totals.fat,
    fiber: totals.fiber,
    sodiumMg: totals.sodiumMg,
    potassiumMg: totals.potassiumMg,
    magnesiumMg: totals.magnesiumMg,
    waterMl: totals.waterMl ?? 0,
    timestamp: `${hh}:${mm}`,
    isQuickAdd: true,
  };
}

// ==========================================
// IMPORTAÇÃO RÁPIDA VIA JSON
// ==========================================
export interface JsonImportResult {
  foods: FoodItem[];
  baseFoods: BaseFoodItem[];
  errors: string[];
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function mapJsonCategory(rawCategory: unknown): FoodCategory {
  if (typeof rawCategory !== 'string') return 'principais';
  const norm = rawCategory
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (['lanche', 'lanches', 'snack', 'snacks', 'bebida', 'bebidas', 'batido', 'pequeno-almoco'].includes(norm)) {
    return 'lanches';
  }
  if (['pais', 'comida dos pais', 'fim de semana', 'fds'].includes(norm)) {
    return 'pais';
  }
  // 'prato', 'pratos', 'principal', 'principais', 'refeicao', etc.
  return 'principais';
}

function mapBaseFoodGroup(rawGroup: unknown): BaseFoodGroup {
  if (typeof rawGroup !== 'string') return 'outros';
  const norm = rawGroup
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (norm.startsWith('prot')) return 'proteinas';
  if (norm.startsWith('hidr') || norm.startsWith('carb')) return 'hidratos';
  return 'outros';
}

function mapUnitMode(rawUnit: unknown): { unitMode: BaseFoodUnitMode; unitLabel: string } {
  if (typeof rawUnit !== 'string') return { unitMode: 'grams', unitLabel: 'g' };
  const norm = rawUnit.trim().toLowerCase();
  if (norm === 'ml') return { unitMode: 'ml', unitLabel: 'ml' };
  if (['unit', 'units', 'unid', 'unid.', 'unidade', 'unidades', 'fatia', 'fatias'].includes(norm)) {
    return { unitMode: 'units', unitLabel: norm.startsWith('fatia') ? 'fatias' : 'unid.' };
  }
  return { unitMode: 'grams', unitLabel: 'g' };
}

function readNonNegativeNumber(
  obj: Record<string, unknown>,
  key: string,
  required: boolean,
  itemLabel: string,
  errors: string[],
): number {
  const val = obj[key];
  if (val === undefined || val === null || val === '') {
    if (required) {
      errors.push(`${itemLabel}: campo "${key}" em falta.`);
    }
    return 0;
  }
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num < 0) {
    errors.push(`${itemLabel}: campo "${key}" tem de ser um número >= 0.`);
    return 0;
  }
  return num;
}

function parsePresets(rawPresets: unknown, unitLabel: string): BaseFoodPreset[] {
  if (Array.isArray(rawPresets) && rawPresets.length > 0) {
    const out: BaseFoodPreset[] = [];
    for (const p of rawPresets) {
      if (typeof p === 'number' && Number.isFinite(p) && p > 0) {
        out.push({
          label: unitLabel === 'g' || unitLabel === 'ml' ? `${p}${unitLabel}` : `${p} ${unitLabel}`,
          amount: p,
        });
      } else if (p && typeof p === 'object') {
        const po = p as Record<string, unknown>;
        const amt = Number(po.amount);
        if (Number.isFinite(amt) && amt > 0) {
          out.push({
            label:
              typeof po.label === 'string' && po.label.trim()
                ? po.label.trim()
                : `${amt}${unitLabel}`,
            amount: amt,
          });
        }
      }
    }
    if (out.length > 0) return out;
  }

  if (unitLabel === 'ml') {
    return [
      { label: '200ml', amount: 200 },
      { label: '300ml', amount: 300 },
      { label: '400ml', amount: 400 },
    ];
  }
  if (unitLabel === 'g') {
    return [
      { label: '100g', amount: 100 },
      { label: '150g', amount: 150 },
      { label: '200g', amount: 200 },
    ];
  }
  return [
    { label: `1 ${unitLabel}`, amount: 1 },
    { label: `2 ${unitLabel}`, amount: 2 },
  ];
}

export function parseNutritionJsonImport(rawText: string): JsonImportResult {
  const cleaned = stripMarkdownFences(rawText);
  if (!cleaned) {
    return { foods: [], baseFoods: [], errors: ['Cola um bloco JSON antes de importar.'] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Sintaxe inválida';
    return {
      foods: [],
      baseFoods: [],
      errors: [`JSON inválido: ${msg}`],
    };
  }

  const list = Array.isArray(parsed) ? parsed : [parsed];
  if (list.length === 0) {
    return { foods: [], baseFoods: [], errors: ['O array JSON está vazio.'] };
  }

  const foods: FoodItem[] = [];
  const baseFoods: BaseFoodItem[] = [];
  const errors: string[] = [];

  list.forEach((rawItem, idx) => {
    const itemLabel = list.length > 1 ? `Item #${idx + 1}` : 'Registo';
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      errors.push(`${itemLabel}: tem de ser um objeto JSON { ... }.`);
      return;
    }

    const obj = rawItem as Record<string, unknown>;
    const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!rawName) {
      errors.push(`${itemLabel}: campo "name" é obrigatório.`);
      return;
    }

    const catStr = typeof obj.category === 'string' ? obj.category.trim().toLowerCase() : '';
    const isBaseFood =
      obj.type === 'base' ||
      catStr === 'base' ||
      catStr === 'alimento base' ||
      Boolean(obj.per100) ||
      Boolean(obj.perBase);

    const itemErrorsBefore = errors.length;

    if (isBaseFood) {
      const sourceObj =
        obj.per100 && typeof obj.per100 === 'object'
          ? (obj.per100 as Record<string, unknown>)
          : obj.perBase && typeof obj.perBase === 'object'
            ? (obj.perBase as Record<string, unknown>)
            : obj;

      const calories = readNonNegativeNumber(sourceObj, 'calories', true, itemLabel, errors);
      const protein = readNonNegativeNumber(sourceObj, 'protein', true, itemLabel, errors);
      const carbs = readNonNegativeNumber(sourceObj, 'carbs', false, itemLabel, errors);
      const fat = readNonNegativeNumber(sourceObj, 'fat', false, itemLabel, errors);
      const fiber = readNonNegativeNumber(sourceObj, 'fiber', false, itemLabel, errors);
      const sodiumMg = readNonNegativeNumber(sourceObj, 'sodiumMg', false, itemLabel, errors);
      const potassiumMg = readNonNegativeNumber(sourceObj, 'potassiumMg', false, itemLabel, errors);
      const magnesiumMg = readNonNegativeNumber(sourceObj, 'magnesiumMg', false, itemLabel, errors);
      const waterMl = readNonNegativeNumber(sourceObj, 'waterMl', false, itemLabel, errors);

      if (errors.length > itemErrorsBefore) return;

      const { unitMode, unitLabel } = mapUnitMode(obj.unitMode ?? obj.unit);
      const finalUnitLabel =
        typeof obj.unitLabel === 'string' && obj.unitLabel.trim()
          ? obj.unitLabel.trim()
          : unitLabel;

      baseFoods.push({
        id: uid('base'),
        name: rawName,
        group: mapBaseFoodGroup(obj.group),
        unitMode,
        unitLabel: finalUnitLabel,
        perBase: {
          calories,
          protein,
          carbs,
          fat,
          fiber,
          sodiumMg,
          potassiumMg,
          magnesiumMg,
          waterMl: waterMl > 0 ? waterMl : undefined,
        },
        presets: parsePresets(obj.presets, finalUnitLabel),
        notes: typeof obj.notes === 'string' ? obj.notes.trim() : undefined,
      });
      return;
    }

    // Standard ready-made dish / snack / parents food
    const calories = readNonNegativeNumber(obj, 'calories', true, itemLabel, errors);
    const protein = readNonNegativeNumber(obj, 'protein', true, itemLabel, errors);
    const carbs = readNonNegativeNumber(obj, 'carbs', false, itemLabel, errors);
    const fat = readNonNegativeNumber(obj, 'fat', false, itemLabel, errors);
    const fiber = readNonNegativeNumber(obj, 'fiber', false, itemLabel, errors);
    const sodiumMg = readNonNegativeNumber(obj, 'sodiumMg', false, itemLabel, errors);
    const potassiumMg = readNonNegativeNumber(obj, 'potassiumMg', false, itemLabel, errors);
    const magnesiumMg = readNonNegativeNumber(obj, 'magnesiumMg', false, itemLabel, errors);
    const waterMl = readNonNegativeNumber(obj, 'waterMl', false, itemLabel, errors);

    if (errors.length > itemErrorsBefore) return;

    const category = mapJsonCategory(obj.category);
    foods.push({
      id: uid('food'),
      name: rawName,
      category,
      portionLabel:
        typeof obj.portionLabel === 'string' && obj.portionLabel.trim()
          ? obj.portionLabel.trim()
          : category === 'pais'
            ? 'Prato Normal'
            : '1 porção',
      calories: Math.round(calories),
      protein: Math.round(protein),
      carbs: Math.round(carbs),
      fat: Math.round(fat),
      fiber: Math.round(fiber),
      sodiumMg: Math.round(sodiumMg),
      potassiumMg: Math.round(potassiumMg),
      magnesiumMg: Math.round(magnesiumMg),
      waterMl: waterMl > 0 ? Math.round(waterMl) : undefined,
      isCloseDayCandidate: category === 'lanches',
      notes: typeof obj.notes === 'string' ? obj.notes.trim() : undefined,
    });
  });

  return { foods, baseFoods, errors };
}
