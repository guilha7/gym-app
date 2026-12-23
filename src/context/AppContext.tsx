import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  ActiveWorkoutState,
  AppData,
  AppPreferences,
  AthleteProfile,
  BaseFoodItem,
  DailyLog,
  DayTypeConfig,
  FoodItem,
  FootballSession,
  MealLogEntry,
  SorenessTag,
  TabId,
  WorkoutModel,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import {
  createInitialAppData,
  loadActiveWorkout,
  loadLocalAppData,
  saveActiveWorkout,
  saveLocalAppData,
} from '../lib/storage';
import {
  formatSupabaseError,
  isSupabaseConfigured,
  pullAppDataFromSupabase,
  pushAppDataToSupabase,
  supabase,
} from '../lib/supabase';
import {
  computeSessionPRs,
  createEmptyDailyLog,
  createMealEntryFromFood,
  getLastExercisePerformance,
  getTodayISO,
  shiftDateISO,
  uid,
} from '../lib/utils';
import { generateDemoData } from '../data/demoData';

export type SyncStatus = 'local' | 'idle' | 'syncing' | 'synced' | 'error';

interface AppContextValue {
  data: AppData;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  selectedDate: string;
  setSelectedDate: (dateISO: string) => void;
  currentDayLog: DailyLog;
  getDailyLog: (dateISO: string) => DailyLog;

  // Daily log & nutrition actions
  updateDailyLog: (dateISO: string, updater: (log: DailyLog) => DailyLog) => void;
  setDayType: (dateISO: string, dayTypeId: string) => void;
  addWater: (dateISO: string, deltaMl: number) => void;
  toggleValerianTea: (dateISO: string) => void;
  toggleSorenessTag: (dateISO: string, tag: SorenessTag) => void;
  addFoodToDay: (
    dateISO: string,
    food: FoodItem,
    multiplier?: number,
    portionSizeLabel?: string,
  ) => void;
  addQuickMeal: (
    dateISO: string,
    entry: { name: string; calories: number; protein: number; carbs?: number; fat?: number },
  ) => void;
  addMealEntry: (dateISO: string, entry: MealLogEntry, options?: { markSoup?: boolean }) => void;
  removeMealFromDay: (dateISO: string, mealId: string) => void;
  updateMealMultiplier: (dateISO: string, mealId: string, newMultiplier: number) => void;
  copyMealsFromYesterday: (dateISO: string) => number;

  // Workout active & sessions
  activeWorkout: ActiveWorkoutState | null;
  lastCompletedSession: WorkoutSession | null;
  clearLastCompletedSession: () => void;
  startWorkout: (modelId: string, template: WorkoutTemplate) => void;
  updateActiveWorkout: (updater: (prev: ActiveWorkoutState) => ActiveWorkoutState) => void;
  finishActiveWorkout: () => WorkoutSession | null;
  discardActiveWorkout: () => void;
  deleteWorkoutSession: (sessionId: string) => void;
  setExerciseNote: (exerciseId: string, note: string) => void;

  // Football
  addFootballSession: (session: Omit<FootballSession, 'id'>, applySweatToDay?: boolean) => void;
  deleteFootballSession: (sessionId: string) => void;

  // Settings & Config CRUD
  updateProfile: (profile: AthleteProfile) => void;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  saveDayType: (dayType: DayTypeConfig) => void;
  deleteDayType: (dayTypeId: string) => void;
  applyWeekdayCalorieAdjustment: (deltaKcal: number) => void;
  saveFoodItem: (food: FoodItem) => void;
  deleteFoodItem: (foodId: string) => void;
  saveBaseFoodItem: (item: BaseFoodItem) => void;
  deleteBaseFoodItem: (itemId: string) => void;
  importNutritionItems: (
    imported: { foods: FoodItem[]; baseFoods: BaseFoodItem[] },
    alsoAddToDateISO?: string,
  ) => void;
  saveWorkoutModels: (models: WorkoutModel[]) => void;

  // Demo, Import, Reset
  loadDemoDataset: () => void;
  clearAllData: () => void;
  importFullData: (incoming: AppData) => void;

  // Cloud Sync (Supabase)
  isCloudAvailable: boolean;
  user: User | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  initialPullDone: boolean;
  syncNow: () => Promise<void>;
  pullFromCloudNow: () => Promise<{ found: boolean }>;
  pushToCloudNow: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadLocalAppData());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());
  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkoutState | null>(() =>
    loadActiveWorkout(),
  );
  const [lastCompletedSession, setLastCompletedSession] = useState<WorkoutSession | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseConfigured ? 'idle' : 'local',
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [initialPullUserId, setInitialPullUserId] = useState<string | null>(null);
  const initialPullDone = Boolean(user && initialPullUserId === user.id);

  // Sync coordination refs (prevent race conditions & accidental cloud wipes)
  const dataRef = useRef<AppData>(data);
  const initialPullDoneRef = useRef(false);
  const localMutationVersionRef = useRef(0);
  const lastPushedVersionRef = useRef(0);
  const isPushInFlightRef = useRef(false);
  const lastSilentPullAtRef = useRef(0);
  const [localDirtyTick, setLocalDirtyTick] = useState(0);

  // Keep latest data ref & persist locally on every change
  useEffect(() => {
    dataRef.current = data;
    saveLocalAppData(data);
  }, [data]);

  // Persist active workout immediately
  useEffect(() => {
    saveActiveWorkout(activeWorkout);
  }, [activeWorkout]);

  // Supabase persistent session subscription
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data: sessionData, error }) => {
        if (!active) return;
        if (error) {
          setSyncStatus('error');
          setSyncError(formatSupabaseError(error));
          return;
        }
        setUser(sessionData.session?.user ?? null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setSyncStatus('error');
        setSyncError(formatSupabaseError(err));
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // ============================================================================
  // PULL-FIRST INITIAL SYNC (CRITICAL: NEVER OVERWRITE EXISTING CLOUD DATA)
  // ============================================================================
  useEffect(() => {
    if (!supabase || !user) {
      initialPullDoneRef.current = false;
      return;
    }

    let cancelled = false;
    initialPullDoneRef.current = false;

    const runPullFirst = async () => {
      setInitialPullUserId(null);
      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const cloudData = await pullAppDataFromSupabase(user);
        if (cancelled) return;

        if (cloudData) {
          // Cloud already has records for this account -> ALWAYS adopt cloud data first!
          // Never overwrite existing cloud data with a new/empty device state.
          lastPushedVersionRef.current = localMutationVersionRef.current;
          dataRef.current = cloudData;
          setData(cloudData);
        } else {
          // Brand-new account (cloud has zero records) -> upload current local state once
          const serverUpdatedAt = await pushAppDataToSupabase(user, dataRef.current);
          if (cancelled) return;
          lastPushedVersionRef.current = localMutationVersionRef.current;
          setData((prev) => ({ ...prev, updatedAt: serverUpdatedAt }));
        }

        initialPullDoneRef.current = true;
        setInitialPullUserId(user.id);
        lastSilentPullAtRef.current = Date.now();
        setSyncStatus('synced');
        setSyncError(null);
        setLastSyncedAt(new Date().toISOString());
      } catch (err: unknown) {
        if (cancelled) return;
        // Keep initialPullDone = false so auto-push stays safely locked until Pull succeeds
        initialPullDoneRef.current = false;
        setInitialPullUserId(null);
        setSyncStatus('error');
        setSyncError(formatSupabaseError(err));
      }
    };

    void runPullFirst();

    return () => {
      cancelled = true;
    };
  }, [user]);

  // ============================================================================
  // AUTO-PUSH ON LOCAL EDITS (800 ms debounce — ONLY AFTER PULL-FIRST SUCCEEDS)
  // ============================================================================
  useEffect(() => {
    if (!supabase || !user) return;
    if (!initialPullDoneRef.current) return;
    if (localMutationVersionRef.current <= lastPushedVersionRef.current) return;

    const targetVersion = localMutationVersionRef.current;

    const timer = window.setTimeout(() => {
      if (!supabase || !user || !initialPullDoneRef.current) return;

      isPushInFlightRef.current = true;
      setSyncStatus('syncing');

      pushAppDataToSupabase(user, dataRef.current)
        .then((serverUpdatedAt) => {
          lastPushedVersionRef.current = Math.max(lastPushedVersionRef.current, targetVersion);
          setData((prev) => {
            // Only align timestamp if no newer local mutation happened during upload
            if (localMutationVersionRef.current === targetVersion) {
              return { ...prev, updatedAt: serverUpdatedAt };
            }
            return prev;
          });
          setSyncStatus('synced');
          setSyncError(null);
          setLastSyncedAt(new Date().toISOString());
        })
        .catch((err: unknown) => {
          setSyncStatus('error');
          setSyncError(formatSupabaseError(err));
        })
        .finally(() => {
          isPushInFlightRef.current = false;
        });
    }, 800);

    return () => window.clearTimeout(timer);
  }, [localDirtyTick, user, initialPullDone]);

  // ============================================================================
  // SILENT PULL ON DEVICE SWITCH (visibilitychange + window.focus)
  // ============================================================================
  useEffect(() => {
    if (!supabase || !user) return;

    const handleResumePull = async () => {
      if (!supabase || !user) return;
      if (document.visibilityState === 'hidden') return;
      if (!initialPullDoneRef.current) return;
      // Don't overwrite local edits that haven't been pushed yet
      if (isPushInFlightRef.current || localMutationVersionRef.current > lastPushedVersionRef.current) {
        return;
      }
      // Throttle silent pulls to max once every 2.5 seconds
      const now = Date.now();
      if (now - lastSilentPullAtRef.current < 2500) return;
      lastSilentPullAtRef.current = now;

      try {
        const cloudData = await pullAppDataFromSupabase(user);
        if (!cloudData) return;

        // Re-check after await in case user edited locally while request was in flight
        if (
          isPushInFlightRef.current ||
          localMutationVersionRef.current > lastPushedVersionRef.current
        ) {
          return;
        }

        const cloudMs = Date.parse(cloudData.updatedAt) || 0;
        const localMs = Date.parse(dataRef.current.updatedAt) || 0;

        if (cloudMs > localMs) {
          lastPushedVersionRef.current = localMutationVersionRef.current;
          dataRef.current = cloudData;
          setData(cloudData);
        }
        setSyncStatus('synced');
        setSyncError(null);
        setLastSyncedAt(new Date().toISOString());
      } catch (err: unknown) {
        setSyncStatus('error');
        setSyncError(formatSupabaseError(err));
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void handleResumePull();
      }
    };
    const onFocus = () => {
      void handleResumePull();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, [user]);

  const markLocalDirty = useCallback(() => {
    localMutationVersionRef.current += 1;
    setLocalDirtyTick((t) => t + 1);
  }, []);

  const mutateData = useCallback(
    (updater: (prev: AppData) => AppData) => {
      setData((prev) => ({
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      }));
      markLocalDirty();
    },
    [markLocalDirty],
  );

  const getDailyLog = useCallback(
    (dateISO: string): DailyLog => {
      return data.dailyLogs[dateISO] ?? createEmptyDailyLog(dateISO, data.dayTypes);
    },
    [data.dailyLogs, data.dayTypes],
  );

  const currentDayLog = getDailyLog(selectedDate);

  const updateDailyLog = useCallback(
    (dateISO: string, updater: (log: DailyLog) => DailyLog) => {
      mutateData((prev) => {
        const existing = prev.dailyLogs[dateISO] ?? createEmptyDailyLog(dateISO, prev.dayTypes);
        const updated = updater(existing);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateISO]: updated,
          },
        };
      });
    },
    [mutateData],
  );

  const setDayType = useCallback(
    (dateISO: string, dayTypeId: string) => {
      updateDailyLog(dateISO, (log) => ({ ...log, dayTypeId }));
    },
    [updateDailyLog],
  );

  const addWater = useCallback(
    (dateISO: string, deltaMl: number) => {
      updateDailyLog(dateISO, (log) => ({
        ...log,
        waterMl: Math.max(0, (log.waterMl || 0) + deltaMl),
      }));
    },
    [updateDailyLog],
  );

  const toggleValerianTea = useCallback(
    (dateISO: string) => {
      updateDailyLog(dateISO, (log) => {
        const nextVal = !log.valerianTeaDone;
        return {
          ...log,
          valerianTeaDone: nextVal,
          waterMl: Math.max(0, (log.waterMl || 0) + (nextVal ? 250 : -250)),
        };
      });
    },
    [updateDailyLog],
  );

  const toggleSorenessTag = useCallback(
    (dateISO: string, tag: SorenessTag) => {
      updateDailyLog(dateISO, (log) => {
        if (tag === 'Sem dores') {
          return { ...log, sorenessTags: ['Sem dores'] };
        }
        const withoutNone = log.sorenessTags.filter((t) => t !== 'Sem dores');
        const exists = withoutNone.includes(tag);
        const next = exists ? withoutNone.filter((t) => t !== tag) : [...withoutNone, tag];
        return {
          ...log,
          sorenessTags: next.length === 0 ? ['Sem dores'] : next,
        };
      });
    },
    [updateDailyLog],
  );

  const addFoodToDay = useCallback(
    (dateISO: string, food: FoodItem, multiplier = 1, portionSizeLabel?: string) => {
      const meal = createMealEntryFromFood(food, multiplier, portionSizeLabel);
      updateDailyLog(dateISO, (log) => {
        const extraWater = food.isValerianTea
          ? !log.valerianTeaDone
            ? 250
            : 0
          : meal.waterMl ?? 0;

        return {
          ...log,
          meals: [...log.meals, meal],
          waterMl: (log.waterMl || 0) + extraWater,
          soupDone: food.isSoup ? true : log.soupDone,
          valerianTeaDone: food.isValerianTea ? true : log.valerianTeaDone,
        };
      });
    },
    [updateDailyLog],
  );

  const addQuickMeal = useCallback(
    (
      dateISO: string,
      entry: { name: string; calories: number; protein: number; carbs?: number; fat?: number },
    ) => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const meal: MealLogEntry = {
        id: uid('quick'),
        name: entry.name.trim() || 'Registo rápido',
        multiplier: 1,
        portionSizeLabel: 'Rápido',
        calories: Math.max(0, Math.round(entry.calories)),
        protein: Math.max(0, Math.round(entry.protein)),
        carbs: Math.max(0, Math.round(entry.carbs ?? 0)),
        fat: Math.max(0, Math.round(entry.fat ?? 0)),
        fiber: 0,
        sodiumMg: 0,
        potassiumMg: 0,
        magnesiumMg: 0,
        timestamp: `${hh}:${mm}`,
        isQuickAdd: true,
      };
      updateDailyLog(dateISO, (log) => ({
        ...log,
        meals: [...log.meals, meal],
      }));
    },
    [updateDailyLog],
  );

  const addMealEntry = useCallback(
    (dateISO: string, entry: MealLogEntry, options?: { markSoup?: boolean }) => {
      updateDailyLog(dateISO, (log) => ({
        ...log,
        meals: [...log.meals, entry],
        waterMl: (log.waterMl || 0) + (entry.waterMl ?? 0),
        soupDone: options?.markSoup ? true : log.soupDone,
      }));
    },
    [updateDailyLog],
  );

  const removeMealFromDay = useCallback(
    (dateISO: string, mealId: string) => {
      updateDailyLog(dateISO, (log) => {
        const target = log.meals.find((m) => m.id === mealId);
        const remaining = log.meals.filter((m) => m.id !== mealId);
        const waterRemove = target?.waterMl ? target.waterMl : 0;
        return {
          ...log,
          meals: remaining,
          waterMl: Math.max(0, (log.waterMl || 0) - waterRemove),
        };
      });
    },
    [updateDailyLog],
  );

  const updateMealMultiplier = useCallback(
    (dateISO: string, mealId: string, newMultiplier: number) => {
      updateDailyLog(dateISO, (log) => {
        const meals = log.meals.map((meal) => {
          if (meal.id !== mealId) return meal;
          const baseFood = meal.foodId ? data.foods.find((f) => f.id === meal.foodId) : undefined;
          if (baseFood) {
            return {
              ...meal,
              multiplier: newMultiplier,
              portionSizeLabel: `${newMultiplier}x`,
              calories: Math.round(baseFood.calories * newMultiplier),
              protein: Math.round(baseFood.protein * newMultiplier),
              carbs: Math.round(baseFood.carbs * newMultiplier),
              fat: Math.round(baseFood.fat * newMultiplier),
              fiber: Math.round(baseFood.fiber * newMultiplier),
              sodiumMg: Math.round(baseFood.sodiumMg * newMultiplier),
              potassiumMg: Math.round(baseFood.potassiumMg * newMultiplier),
              magnesiumMg: Math.round(baseFood.magnesiumMg * newMultiplier),
              waterMl: baseFood.waterMl ? Math.round(baseFood.waterMl * newMultiplier) : 0,
            };
          }
          const ratio = meal.multiplier > 0 ? newMultiplier / meal.multiplier : 1;
          return {
            ...meal,
            multiplier: newMultiplier,
            portionSizeLabel: `${newMultiplier}x`,
            calories: Math.round(meal.calories * ratio),
            protein: Math.round(meal.protein * ratio),
            carbs: Math.round(meal.carbs * ratio),
            fat: Math.round(meal.fat * ratio),
            fiber: Math.round(meal.fiber * ratio),
            sodiumMg: Math.round(meal.sodiumMg * ratio),
            potassiumMg: Math.round(meal.potassiumMg * ratio),
            magnesiumMg: Math.round(meal.magnesiumMg * ratio),
          };
        });
        return { ...log, meals };
      });
    },
    [data.foods, updateDailyLog],
  );

  const copyMealsFromYesterday = useCallback(
    (dateISO: string): number => {
      const yesterdayISO = shiftDateISO(dateISO, -1);
      const yLog = data.dailyLogs[yesterdayISO];
      if (!yLog || yLog.meals.length === 0) return 0;

      const clonedMeals = yLog.meals.map((m) => ({
        ...m,
        id: uid('meal'),
      }));

      updateDailyLog(dateISO, (log) => ({
        ...log,
        meals: [...log.meals, ...clonedMeals],
      }));
      return clonedMeals.length;
    },
    [data.dailyLogs, updateDailyLog],
  );

  // ==========================================
  // WORKOUTS
  // ==========================================
  const startWorkout = useCallback(
    (modelId: string, template: WorkoutTemplate) => {
      const exercises = template.exercises.map((ex) => {
        const last = getLastExercisePerformance(
          ex.id,
          ex.name,
          ex.repMax,
          data.workoutSessions,
        );
        const defaultWeight = last?.suggestedWeightKg ?? 0;
        const defaultReps = ex.repMin;

        const workingSets = Array.from({ length: ex.targetSets }).map((_, idx) => ({
          id: uid('set'),
          type: 'working' as const,
          weightKg: last?.workingSets[idx]?.weightKg ?? defaultWeight,
          reps: last?.readyToIncreaseLoad
            ? ex.repMin
            : last?.workingSets[idx]?.reps ?? defaultReps,
          completed: false,
        }));

        return {
          exerciseId: ex.id,
          exerciseName: ex.name,
          targetSets: ex.targetSets,
          repMin: ex.repMin,
          repMax: ex.repMax,
          rirTarget: ex.rirTarget,
          restSeconds: ex.restSeconds,
          supersetGroup: ex.supersetGroup,
          perSide: ex.perSide,
          isTimed: ex.isTimed,
          sets: workingSets,
        };
      });

      const state: ActiveWorkoutState = {
        sessionId: uid('ws'),
        date: selectedDate,
        startedAt: new Date().toISOString(),
        modelId,
        workoutTemplateId: template.id,
        workoutName: template.name,
        activeExerciseId: exercises[0]?.exerciseId ?? '',
        exercises,
      };
      setActiveWorkout(state);
    },
    [data.workoutSessions, selectedDate],
  );

  const updateActiveWorkout = useCallback(
    (updater: (prev: ActiveWorkoutState) => ActiveWorkoutState) => {
      setActiveWorkout((prev) => (prev ? updater(prev) : null));
    },
    [],
  );

  const finishActiveWorkout = useCallback((): WorkoutSession | null => {
    if (!activeWorkout) return null;
    const finishedAt = new Date().toISOString();
    const durationSeconds = Math.max(
      60,
      Math.round((Date.parse(finishedAt) - Date.parse(activeWorkout.startedAt)) / 1000),
    );

    let totalWorkingSets = 0;
    let totalVolumeKg = 0;

    for (const ex of activeWorkout.exercises) {
      for (const s of ex.sets) {
        if (s.type === 'working' && s.completed) {
          totalWorkingSets++;
          totalVolumeKg += s.weightKg * s.reps;
        }
      }
    }

    const prs = computeSessionPRs(activeWorkout.exercises, data.workoutSessions);

    const completed: WorkoutSession = {
      id: activeWorkout.sessionId,
      date: activeWorkout.date,
      startedAt: activeWorkout.startedAt,
      finishedAt,
      durationSeconds,
      modelId: activeWorkout.modelId,
      workoutTemplateId: activeWorkout.workoutTemplateId,
      workoutName: activeWorkout.workoutName,
      exercises: activeWorkout.exercises,
      totalWorkingSets,
      totalVolumeKg: Math.round(totalVolumeKg),
      prs,
    };

    mutateData((prev) => ({
      ...prev,
      workoutSessions: [completed, ...prev.workoutSessions],
    }));
    setActiveWorkout(null);
    setLastCompletedSession(completed);
    return completed;
  }, [activeWorkout, data.workoutSessions, mutateData]);

  const discardActiveWorkout = useCallback(() => {
    setActiveWorkout(null);
  }, []);

  const clearLastCompletedSession = useCallback(() => {
    setLastCompletedSession(null);
  }, []);

  const deleteWorkoutSession = useCallback(
    (sessionId: string) => {
      mutateData((prev) => ({
        ...prev,
        workoutSessions: prev.workoutSessions.filter((w) => w.id !== sessionId),
      }));
    },
    [mutateData],
  );

  const setExerciseNote = useCallback(
    (exerciseId: string, note: string) => {
      mutateData((prev) => ({
        ...prev,
        exerciseNotes: {
          ...prev.exerciseNotes,
          [exerciseId]: note,
        },
      }));
    },
    [mutateData],
  );

  // ==========================================
  // FOOTBALL
  // ==========================================
  const addFootballSession = useCallback(
    (session: Omit<FootballSession, 'id'>, applySweatToDay = false) => {
      const created: FootballSession = {
        ...session,
        id: uid('fb'),
        appliedToDailyTarget: applySweatToDay,
      };
      mutateData((prev) => {
        const nextDailyLogs = { ...prev.dailyLogs };
        if (applySweatToDay && created.recommendedWaterMl) {
          const existing =
            nextDailyLogs[created.date] ?? createEmptyDailyLog(created.date, prev.dayTypes);
          nextDailyLogs[created.date] = {
            ...existing,
            waterTargetBonusMl: (existing.waterTargetBonusMl || 0) + created.recommendedWaterMl,
            sodiumTargetBonusMg:
              (existing.sodiumTargetBonusMg || 0) + (created.recommendedSodiumMg ?? 0),
          };
        }
        return {
          ...prev,
          dailyLogs: nextDailyLogs,
          footballSessions: [created, ...prev.footballSessions],
        };
      });
    },
    [mutateData],
  );

  const deleteFootballSession = useCallback(
    (sessionId: string) => {
      mutateData((prev) => ({
        ...prev,
        footballSessions: prev.footballSessions.filter((f) => f.id !== sessionId),
      }));
    },
    [mutateData],
  );

  // ==========================================
  // SETTINGS & CONFIG
  // ==========================================
  const updateProfile = useCallback(
    (profile: AthleteProfile) => {
      mutateData((prev) => ({ ...prev, profile }));
    },
    [mutateData],
  );

  const updatePreferences = useCallback(
    (patch: Partial<AppPreferences>) => {
      mutateData((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
    },
    [mutateData],
  );

  const saveDayType = useCallback(
    (dayType: DayTypeConfig) => {
      mutateData((prev) => {
        const exists = prev.dayTypes.some((d) => d.id === dayType.id);
        return {
          ...prev,
          dayTypes: exists
            ? prev.dayTypes.map((d) => (d.id === dayType.id ? dayType : d))
            : [...prev.dayTypes, dayType],
        };
      });
    },
    [mutateData],
  );

  const deleteDayType = useCallback(
    (dayTypeId: string) => {
      mutateData((prev) => {
        if (prev.dayTypes.length <= 1) return prev;
        return {
          ...prev,
          dayTypes: prev.dayTypes.filter((d) => d.id !== dayTypeId),
        };
      });
    },
    [mutateData],
  );

  const applyWeekdayCalorieAdjustment = useCallback(
    (deltaKcal: number) => {
      const deltaCarbs = Math.round(deltaKcal / 4);
      mutateData((prev) => ({
        ...prev,
        dayTypes: prev.dayTypes.map((dt) => {
          if (dt.id !== 'normal') return dt;
          return {
            ...dt,
            calories: Math.max(1800, dt.calories + deltaKcal),
            carbs: Math.max(150, dt.carbs + deltaCarbs),
          };
        }),
      }));
    },
    [mutateData],
  );

  const saveFoodItem = useCallback(
    (food: FoodItem) => {
      mutateData((prev) => {
        const exists = prev.foods.some((f) => f.id === food.id);
        return {
          ...prev,
          foods: exists
            ? prev.foods.map((f) => (f.id === food.id ? food : f))
            : [food, ...prev.foods],
        };
      });
    },
    [mutateData],
  );

  const deleteFoodItem = useCallback(
    (foodId: string) => {
      mutateData((prev) => ({
        ...prev,
        foods: prev.foods.filter((f) => f.id !== foodId),
      }));
    },
    [mutateData],
  );

  const saveBaseFoodItem = useCallback(
    (item: BaseFoodItem) => {
      mutateData((prev) => {
        const exists = prev.baseFoods.some((b) => b.id === item.id);
        return {
          ...prev,
          baseFoods: exists
            ? prev.baseFoods.map((b) => (b.id === item.id ? item : b))
            : [item, ...prev.baseFoods],
        };
      });
    },
    [mutateData],
  );

  const deleteBaseFoodItem = useCallback(
    (itemId: string) => {
      mutateData((prev) => ({
        ...prev,
        baseFoods: prev.baseFoods.filter((b) => b.id !== itemId),
      }));
    },
    [mutateData],
  );

  const importNutritionItems = useCallback(
    (imported: { foods: FoodItem[]; baseFoods: BaseFoodItem[] }, alsoAddToDateISO?: string) => {
      mutateData((prev) => {
        const nextFoods = [...imported.foods, ...prev.foods];
        const nextBaseFoods = [...imported.baseFoods, ...prev.baseFoods];
        const nextDailyLogs = { ...prev.dailyLogs };

        if (alsoAddToDateISO && imported.foods.length > 0) {
          const existing =
            nextDailyLogs[alsoAddToDateISO] ?? createEmptyDailyLog(alsoAddToDateISO, prev.dayTypes);
          const addedMeals = imported.foods.map((f) => createMealEntryFromFood(f, 1));
          const extraWater = addedMeals.reduce((s, m) => s + (m.waterMl ?? 0), 0);
          nextDailyLogs[alsoAddToDateISO] = {
            ...existing,
            meals: [...existing.meals, ...addedMeals],
            waterMl: (existing.waterMl || 0) + extraWater,
          };
        }

        return {
          ...prev,
          foods: nextFoods,
          baseFoods: nextBaseFoods,
          dailyLogs: nextDailyLogs,
        };
      });
    },
    [mutateData],
  );

  const saveWorkoutModels = useCallback(
    (models: WorkoutModel[]) => {
      mutateData((prev) => ({
        ...prev,
        workoutModels: models,
      }));
    },
    [mutateData],
  );

  const loadDemoDataset = useCallback(() => {
    const demo = generateDemoData();
    setData(demo);
    setSelectedDate(getTodayISO());
    setActiveWorkout(null);
    markLocalDirty();
  }, [markLocalDirty]);

  const clearAllData = useCallback(() => {
    const clean = {
      ...createInitialAppData(),
      updatedAt: new Date().toISOString(),
    };
    setData(clean);
    setSelectedDate(getTodayISO());
    setActiveWorkout(null);
    markLocalDirty();
  }, [markLocalDirty]);

  const importFullData = useCallback(
    (incoming: AppData) => {
      setData({ ...incoming, updatedAt: new Date().toISOString() });
      markLocalDirty();
    },
    [markLocalDirty],
  );

  // ==========================================
  // EXPLICIT MANUAL SYNC CONTROLS
  // ==========================================
  const pullFromCloudNow = useCallback(async (): Promise<{ found: boolean }> => {
    if (!supabase || !user) return { found: false };
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const cloudData = await pullAppDataFromSupabase(user);
      initialPullDoneRef.current = true;
      setInitialPullUserId(user.id);
      lastSilentPullAtRef.current = Date.now();

      if (cloudData) {
        lastPushedVersionRef.current = localMutationVersionRef.current;
        dataRef.current = cloudData;
        setData(cloudData);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
        return { found: true };
      }

      setSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
      return { found: false };
    } catch (err: unknown) {
      setSyncStatus('error');
      setSyncError(formatSupabaseError(err));
      throw err;
    }
  }, [user]);

  const pushToCloudNow = useCallback(async (): Promise<void> => {
    if (!supabase || !user) return;
    isPushInFlightRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const serverUpdatedAt = await pushAppDataToSupabase(user, dataRef.current);
      initialPullDoneRef.current = true;
      setInitialPullUserId(user.id);
      lastPushedVersionRef.current = localMutationVersionRef.current;
      setData((prev) => ({ ...prev, updatedAt: serverUpdatedAt }));
      setSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
    } catch (err: unknown) {
      setSyncStatus('error');
      setSyncError(formatSupabaseError(err));
      throw err;
    } finally {
      isPushInFlightRef.current = false;
    }
  }, [user]);

  const syncNow = useCallback(async () => {
    if (!supabase || !user) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      // If local edits are pending (and initial pull was already done), push first
      if (
        initialPullDoneRef.current &&
        localMutationVersionRef.current > lastPushedVersionRef.current
      ) {
        await pushToCloudNow();
        return;
      }

      // Otherwise pull first (safe Pull-First), and if cloud is newer adopt it; if cloud is empty, push local
      const cloudData = await pullAppDataFromSupabase(user);
      initialPullDoneRef.current = true;
      setInitialPullUserId(user.id);
      lastSilentPullAtRef.current = Date.now();

      if (!cloudData) {
        await pushToCloudNow();
        return;
      }

      const cloudMs = Date.parse(cloudData.updatedAt) || 0;
      const localMs = Date.parse(dataRef.current.updatedAt) || 0;

      if (cloudMs >= localMs) {
        lastPushedVersionRef.current = localMutationVersionRef.current;
        dataRef.current = cloudData;
        setData(cloudData);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
      } else {
        await pushToCloudNow();
      }
    } catch (err: unknown) {
      setSyncStatus('error');
      setSyncError(formatSupabaseError(err));
    }
  }, [user, pushToCloudNow]);

  const effectiveSyncStatus: SyncStatus = !isSupabaseConfigured
    ? 'local'
    : !user
      ? syncStatus === 'error'
        ? 'error'
        : 'local'
      : syncStatus;

  return (
    <AppContext.Provider
      value={{
        data,
        activeTab,
        setActiveTab,
        selectedDate,
        setSelectedDate,
        currentDayLog,
        getDailyLog,
        updateDailyLog,
        setDayType,
        addWater,
        toggleValerianTea,
        toggleSorenessTag,
        addFoodToDay,
        addQuickMeal,
        addMealEntry,
        removeMealFromDay,
        updateMealMultiplier,
        copyMealsFromYesterday,
        activeWorkout,
        lastCompletedSession,
        clearLastCompletedSession,
        startWorkout,
        updateActiveWorkout,
        finishActiveWorkout,
        discardActiveWorkout,
        deleteWorkoutSession,
        setExerciseNote,
        addFootballSession,
        deleteFootballSession,
        updateProfile,
        updatePreferences,
        saveDayType,
        deleteDayType,
        applyWeekdayCalorieAdjustment,
        saveFoodItem,
        deleteFoodItem,
        saveBaseFoodItem,
        deleteBaseFoodItem,
        importNutritionItems,
        saveWorkoutModels,
        loadDemoDataset,
        clearAllData,
        importFullData,
        isCloudAvailable: isSupabaseConfigured,
        user,
        syncStatus: effectiveSyncStatus,
        syncError,
        lastSyncedAt,
        initialPullDone,
        syncNow,
        pullFromCloudNow,
        pushToCloudNow,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider');
  return ctx;
}
