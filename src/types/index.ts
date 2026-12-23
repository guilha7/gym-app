export type TabId = 'today' | 'food' | 'workout' | 'progress' | 'settings';

export type FoodCategory = 'principais' | 'lanches' | 'pais';

export type BaseFoodGroup = 'proteinas' | 'hidratos' | 'outros';
export type BaseFoodUnitMode = 'grams' | 'ml' | 'units';
export type CookingState = string;

export interface MacroProfile {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
  potassiumMg: number;
  magnesiumMg: number;
  waterMl?: number;
}

export interface BaseFoodPreset {
  label: string;
  amount: number;
}

export interface BaseFoodStateVariant {
  stateKey: CookingState;
  label: string;
  perBase: MacroProfile;
  presets: BaseFoodPreset[];
}

export interface BaseFoodItem {
  id: string;
  name: string;
  group: BaseFoodGroup;
  unitMode: BaseFoodUnitMode;
  unitLabel: string;
  perBase: MacroProfile;
  presets: BaseFoodPreset[];
  defaultState?: CookingState;
  states?: Record<string, BaseFoodStateVariant>;
  isSoup?: boolean;
  notes?: string;
}

export interface PlateCartItem {
  cartItemId: string;
  food: BaseFoodItem;
  amount: number;
  cookingState?: CookingState;
  displayLabel: string;
  macros: MacroProfile;
}

export interface RecipeIngredient {
  id: string;
  baseFoodId?: string;
  name: string;
  groupLabel?: string;
  unitMode: BaseFoodUnitMode;
  unitLabel: string;
  perBase: MacroProfile;
  defaultEnabled: boolean;
  defaultAmount: number;
  presets: BaseFoodPreset[];
}

export interface DynamicRecipe {
  id: string;
  name: string;
  description: string;
  category: FoodCategory;
  summarizeEnabledPrefix?: string;
  ingredients: RecipeIngredient[];
}

export interface RecipeIngredientSelection {
  ingredientId: string;
  enabled: boolean;
  amount: number;
}

export type SorenessTag =
  | 'Sem dores'
  | 'Adutor'
  | 'Posterior'
  | 'Joelho'
  | 'Gémeo'
  | 'Ombro'
  | 'Lombar';

export type FootballSessionType = 'Treino Terça' | 'Treino Sexta' | 'Jogo Domingo';
export type FootballIntensity = 'Baixa' | 'Média' | 'Altíssima';

export interface DayTypeConfig {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  waterMl: number;
  sodiumMg: number;
  potassiumMg: number;
  magnesiumMg: number;
}

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  portionLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
  potassiumMg: number;
  magnesiumMg: number;
  waterMl?: number;
  isSoup?: boolean;
  isValerianTea?: boolean;
  isCloseDayCandidate?: boolean;
  notes?: string;
}

export interface MealLogEntry {
  id: string;
  foodId?: string;
  name: string;
  category?: FoodCategory;
  multiplier: number;
  portionSizeLabel?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
  potassiumMg: number;
  magnesiumMg: number;
  waterMl?: number;
  timestamp: string;
  isQuickAdd?: boolean;
}

export interface PreGameChecklistState {
  carbLoadSatNight: boolean;
  avoidHeavyFiber3h: boolean;
  hydrationSodiumBoost: boolean;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  dayTypeId: string;
  meals: MealLogEntry[];
  waterMl: number;
  waterTargetBonusMl: number;
  sodiumTargetBonusMg: number;
  creatineDone: boolean;
  soupDone: boolean;
  electrolytesDone: boolean;
  extraSodiumMg: number;
  valerianTeaDone: boolean;
  sleepHours?: number;
  sleepQuality?: number; // 1-5
  legReadiness?: number; // 1-5
  sorenessTags: SorenessTag[];
  fastingWeightKg?: number;
  preGameChecklist: PreGameChecklistState;
  notes?: string;
}

export interface ExerciseTemplate {
  id: string;
  name: string;
  targetSets: number;
  repMin: number;
  repMax: number;
  rirTarget: string;
  restSeconds: number;
  supersetGroup?: string;
  perSide?: boolean;
  isTimed?: boolean;
  defaultNotes?: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  subtitle?: string;
  isOptional?: boolean;
  exercises: ExerciseTemplate[];
}

export interface WorkoutModel {
  id: string;
  name: string;
  description: string;
  workouts: WorkoutTemplate[];
}

export interface WorkoutSetLog {
  id: string;
  type: 'warmup' | 'working';
  weightKg: number;
  reps: number;
  completed: boolean;
  completedAt?: string;
}

export interface WorkoutExerciseLog {
  exerciseId: string;
  exerciseName: string;
  targetSets: number;
  repMin: number;
  repMax: number;
  rirTarget: string;
  restSeconds: number;
  supersetGroup?: string;
  perSide?: boolean;
  isTimed?: boolean;
  sets: WorkoutSetLog[];
}

export interface WorkoutPR {
  exerciseId: string;
  exerciseName: string;
  detail: string;
}

export interface WorkoutSession {
  id: string;
  date: string;
  startedAt: string;
  finishedAt: string;
  durationSeconds: number;
  modelId: string;
  workoutTemplateId: string;
  workoutName: string;
  exercises: WorkoutExerciseLog[];
  totalWorkingSets: number;
  totalVolumeKg: number;
  prs: WorkoutPR[];
  notes?: string;
}

export interface ActiveWorkoutState {
  sessionId: string;
  date: string;
  startedAt: string;
  modelId: string;
  workoutTemplateId: string;
  workoutName: string;
  activeExerciseId: string;
  exercises: WorkoutExerciseLog[];
}

export interface FootballSession {
  id: string;
  date: string;
  type: FootballSessionType;
  durationMin: number;
  intensity: FootballIntensity;
  weightBeforeKg?: number;
  weightAfterKg?: number;
  sweatLossL?: number;
  recommendedWaterMl?: number;
  recommendedSodiumMg?: number;
  appliedToDailyTarget?: boolean;
  notes?: string;
}

export interface AthleteProfile {
  name: string;
  age: number;
  heightCm: number;
  currentWeightKg: number;
  goalRateMinKgWeek: number;
  goalRateMaxKgWeek: number;
}

export interface AppPreferences {
  activeModelId: string;
  vibrateOnRestEnd: boolean;
  keepScreenAwakeDefault: boolean;
  defaultBarbellKg: number;
  warmupRestSeconds: number;
}

export interface AppData {
  version: number;
  updatedAt: string;
  profile: AthleteProfile;
  preferences: AppPreferences;
  dayTypes: DayTypeConfig[];
  foods: FoodItem[];
  baseFoods: BaseFoodItem[];
  recipes: DynamicRecipe[];
  workoutModels: WorkoutModel[];
  exerciseNotes: Record<string, string>;
  dailyLogs: Record<string, DailyLog>;
  workoutSessions: WorkoutSession[];
  footballSessions: FootballSession[];
}

export interface DailyTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
  potassiumMg: number;
  magnesiumMg: number;
  waterMl: number;
}

export interface CloseDaySuggestion {
  id: string;
  title: string;
  items: { food: FoodItem; multiplier: number }[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  fitNote: string;
}
