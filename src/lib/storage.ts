import type { ActiveWorkoutState, AppData } from '../types';
import { DEFAULT_DAY_TYPES, DEFAULT_PREFERENCES, DEFAULT_PROFILE } from '../data/defaultDayTypes';
import { DEFAULT_FOODS } from '../data/defaultFoods';
import { DEFAULT_BASE_FOODS } from '../data/defaultBaseFoods';
import { DEFAULT_RECIPES } from '../data/defaultRecipes';
import { DEFAULT_WORKOUT_MODELS } from '../data/defaultWorkouts';

const DATA_STORAGE_KEY = 'atletapro_app_data_v1';
const ACTIVE_WORKOUT_KEY = 'atletapro_active_workout_v1';

// Epoch 0 guarantees an untouched brand-new device never looks "newer" than real cloud data.
export const INITIAL_EPOCH_ISO = '1970-01-01T00:00:00.000Z';

export function createInitialAppData(): AppData {
  return {
    version: 1,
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
  return {
    version: raw.version ?? base.version,
    updatedAt: raw.updatedAt ?? INITIAL_EPOCH_ISO,
    profile: { ...base.profile, ...(raw.profile ?? {}) },
    preferences: { ...base.preferences, ...(raw.preferences ?? {}) },
    dayTypes:
      Array.isArray(raw.dayTypes) && raw.dayTypes.length > 0 ? raw.dayTypes : base.dayTypes,
    foods: Array.isArray(raw.foods) && raw.foods.length > 0 ? raw.foods : base.foods,
    baseFoods:
      Array.isArray(raw.baseFoods) && raw.baseFoods.length > 0 ? raw.baseFoods : base.baseFoods,
    recipes: Array.isArray(raw.recipes) && raw.recipes.length > 0 ? raw.recipes : base.recipes,
    workoutModels:
      Array.isArray(raw.workoutModels) && raw.workoutModels.length > 0
        ? raw.workoutModels
        : base.workoutModels,
    exerciseNotes: raw.exerciseNotes && typeof raw.exerciseNotes === 'object' ? raw.exerciseNotes : {},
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
