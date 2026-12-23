import type { ActiveWorkoutState, AppData, BaseFoodItem, DynamicRecipe, FoodItem } from '../types';
import { DEFAULT_DAY_TYPES, DEFAULT_PREFERENCES, DEFAULT_PROFILE } from '../data/defaultDayTypes';
import { DEFAULT_FOODS } from '../data/defaultFoods';
import { DEFAULT_BASE_FOODS } from '../data/defaultBaseFoods';
import { DEFAULT_RECIPES } from '../data/defaultRecipes';
import { DEFAULT_WORKOUT_MODELS } from '../data/defaultWorkouts';

const DATA_STORAGE_KEY = 'atletapro_app_data_v1';
const ACTIVE_WORKOUT_KEY = 'atletapro_active_workout_v1';

// Increment whenever default nutritional catalogs receive non-destructive upgrades.
export const APP_DATA_VERSION = 3;

// Epoch 0 guarantees an untouched brand-new device never looks "newer" than real cloud data.
export const INITIAL_EPOCH_ISO = '1970-01-01T00:00:00.000Z';

const UPDATED_V2_FOOD_IDS = new Set(['food-bolachas-milho', 'food-bolachas-milho-amendoim']);
const NEW_V2_FOOD_IDS = new Set([
  'food-bolachas-milho-meio-pacote',
  'food-bolachas-milho-pacote',
  'food-pao-trigo-padaria',
]);

const UPDATED_V2_BASE_FOOD_IDS = new Set([
  'base-peito-frango',
  'base-febras-porco',
  'base-atum-lata',
  'base-pao-forma',
  'base-leite',
]);
const NEW_V2_BASE_FOOD_IDS = new Set(['base-tortitas-milho', 'base-pao-padaria']);
const NEW_V3_BASE_FOOD_IDS = new Set([
  'base-perna-frango',
  'base-asa-frango',
  'base-salsicha-fresca',
  'base-carne-assada',
  'base-baguete',
  'base-queijo-fatia',
  'base-fiambre-fatia',
  'base-chourico',
  'base-manteiga',
]);
const NEW_V3_RECIPE_IDS = new Set(['recipe-sandes']);

export function createInitialAppData(): AppData {
  return {
    version: APP_DATA_VERSION,
    updatedAt: INITIAL_EPOCH_ISO,
    profile: { ...DEFAULT_PROFILE },
    preferences: { ...DEFAULT_PREFERENCES },
    dayTypes: DEFAULT_DAY_TYPES.map((d) => ({ ...d })),
    foods: DEFAULT_FOODS.map((f) => ({ ...f })),
    baseFoods: structuredClone(DEFAULT_BASE_FOODS),
    recipes: structuredClone(DEFAULT_RECIPES),
    workoutModels: structuredClone(DEFAULT_WORKOUT_MODELS),
    exerciseNotes: {},
    dailyLogs: {},
    workoutSessions: [],
    footballSessions: [],
  };
}

function migrateFoodsV2(existing: FoodItem[], incomingVersion: number): FoodItem[] {
  if (incomingVersion >= 2) return existing;

  const defaultById = new Map(DEFAULT_FOODS.map((f) => [f.id, f]));

  // 1. Update corrected built-in items while preserving all custom/imported items intact
  const migrated = existing.map((item) => {
    if (UPDATED_V2_FOOD_IDS.has(item.id)) {
      const updated = defaultById.get(item.id);
      if (updated) return { ...updated };
    }
    return item;
  });

  // 2. Insert any new built-in v2 items that do not exist yet
  const existingIds = new Set(migrated.map((f) => f.id));
  const missingNewFoods = DEFAULT_FOODS.filter(
    (f) => NEW_V2_FOOD_IDS.has(f.id) && !existingIds.has(f.id),
  ).map((f) => ({ ...f }));

  if (missingNewFoods.length === 0) return migrated;

  const anchorIdx = migrated.findIndex((f) => f.id === 'food-bolachas-milho-amendoim');
  if (anchorIdx >= 0) {
    const out = [...migrated];
    out.splice(anchorIdx + 1, 0, ...missingNewFoods);
    return out;
  }
  return [...migrated, ...missingNewFoods];
}

function migrateBaseFoods(existing: BaseFoodItem[], incomingVersion: number): BaseFoodItem[] {
  let result = existing;

  if (incomingVersion < 2) {
    const defaultById = new Map(DEFAULT_BASE_FOODS.map((b) => [b.id, b]));

    // 1. Upgrade corrected built-in base foods (toggles & clearer labels), keeping user custom base foods untouched
    result = result.map((item) => {
      if (UPDATED_V2_BASE_FOOD_IDS.has(item.id)) {
        const updated = defaultById.get(item.id);
        if (updated) return structuredClone(updated);
      }
      return item;
    });

    // 2. Insert new built-in v2 base foods if missing
    const existingIds = new Set(result.map((b) => b.id));
    const missingV2 = DEFAULT_BASE_FOODS.filter(
      (b) => NEW_V2_BASE_FOOD_IDS.has(b.id) && !existingIds.has(b.id),
    ).map((b) => structuredClone(b));

    if (missingV2.length > 0) {
      const anchorIdx = result.findIndex((b) => b.id === 'base-pao-forma');
      if (anchorIdx >= 0) {
        const copy = [...result];
        copy.splice(anchorIdx + 1, 0, ...missingV2);
        result = copy;
      } else {
        result = [...result, ...missingV2];
      }
    }
  }

  if (incomingVersion < 3) {
    const existingIds = new Set(result.map((b) => b.id));
    const missingV3 = DEFAULT_BASE_FOODS.filter(
      (b) => NEW_V3_BASE_FOOD_IDS.has(b.id) && !existingIds.has(b.id),
    ).map((b) => structuredClone(b));

    if (missingV3.length > 0) {
      result = [...result, ...missingV3];
    }
  }

  return result;
}

function migrateRecipes(existing: DynamicRecipe[], incomingVersion: number): DynamicRecipe[] {
  let result = existing;

  if (incomingVersion < 2) {
    result = result.map((recipe) => ({
      ...recipe,
      ingredients: recipe.ingredients.map((ing) =>
        ing.baseFoodId === 'base-leite' && ing.name === 'Leite / Bebida vegetal'
          ? { ...ing, name: 'Leite meio-gordo' }
          : ing,
      ),
    }));
  }

  if (incomingVersion < 3) {
    const existingIds = new Set(result.map((r) => r.id));
    const missingV3 = DEFAULT_RECIPES.filter(
      (r) => NEW_V3_RECIPE_IDS.has(r.id) && !existingIds.has(r.id),
    ).map((r) => structuredClone(r));

    if (missingV3.length > 0) {
      result = [...result, ...missingV3];
    }
  }

  return result;
}

export function loadLocalAppData(): AppData {
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY);
    if (!raw) return createInitialAppData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return normalizeAppData(parsed);
  } catch {
    return createInitialAppData();
  }
}

export function saveLocalAppData(data: AppData): void {
  try {
    localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadActiveWorkout(): ActiveWorkoutState | null {
  try {
    const raw = localStorage.getItem(ACTIVE_WORKOUT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveWorkoutState;
  } catch {
    return null;
  }
}

export function saveActiveWorkout(state: ActiveWorkoutState | null): void {
  try {
    if (!state) {
      localStorage.removeItem(ACTIVE_WORKOUT_KEY);
    } else {
      localStorage.setItem(ACTIVE_WORKOUT_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage errors
  }
}

export function normalizeAppData(raw: Partial<AppData>): AppData {
  const base = createInitialAppData();
  const incomingVersion = typeof raw.version === 'number' ? raw.version : 1;

  const foods =
    Array.isArray(raw.foods) && raw.foods.length > 0
      ? migrateFoodsV2(raw.foods, incomingVersion)
      : base.foods;

  const baseFoods =
    Array.isArray(raw.baseFoods) && raw.baseFoods.length > 0
      ? migrateBaseFoods(raw.baseFoods, incomingVersion)
      : base.baseFoods;

  const recipes =
    Array.isArray(raw.recipes) && raw.recipes.length > 0
      ? migrateRecipes(raw.recipes, incomingVersion)
      : base.recipes;

  return {
    version: Math.max(incomingVersion, APP_DATA_VERSION),
    updatedAt: raw.updatedAt ?? INITIAL_EPOCH_ISO,
    profile: { ...base.profile, ...(raw.profile ?? {}) },
    preferences: { ...base.preferences, ...(raw.preferences ?? {}) },
    dayTypes:
      Array.isArray(raw.dayTypes) && raw.dayTypes.length > 0 ? raw.dayTypes : base.dayTypes,
    foods,
    baseFoods,
    recipes,
    workoutModels:
      Array.isArray(raw.workoutModels) && raw.workoutModels.length > 0
        ? raw.workoutModels
        : base.workoutModels,
    exerciseNotes:
      raw.exerciseNotes && typeof raw.exerciseNotes === 'object' ? raw.exerciseNotes : {},
    dailyLogs: raw.dailyLogs && typeof raw.dailyLogs === 'object' ? raw.dailyLogs : {},
    workoutSessions: Array.isArray(raw.workoutSessions) ? raw.workoutSessions : [],
    footballSessions: Array.isArray(raw.footballSessions) ? raw.footballSessions : [],
  };
}

export function exportAppDataToJsonFile(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `atletapro-backup-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedJson(text: string): AppData {
  const parsed = JSON.parse(text) as Partial<AppData>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Ficheiro JSON inválido.');
  }
  return normalizeAppData({
    ...parsed,
    updatedAt: new Date().toISOString(),
  });
}
