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
  syncNow: () => Promise<void>;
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

  const skipNextCloudPushRef = useRef(false);

  // Persist locally on every data change
  useEffect(() => {
    saveLocalAppData(data);
  }, [data]);

  // Persist active workout immediately
  useEffect(() => {
    saveActiveWorkout(activeWorkout);
  }, [activeWorkout]);

  // Supabase Auth subscription
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!active) return;
      setUser(sessionData.session?.user ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Initial pull when user signs in
  useEffect(() => {
    if (!supabase || !user) return;

    let cancelled = false;

    const runPull = async () => {
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const cloudData = await pullAppDataFromSupabase(user);
        if (cancelled) return;
        if (cloudData) {
          const localTime = Date.parse(data.updatedAt) || 0;
          const cloudTime = Date.parse(cloudData.updatedAt) || 0;
          if (cloudTime >= localTime) {
            skipNextCloudPushRef.current = true;
            setData(cloudData);
          } else {
            await pushAppDataToSupabase(user, data).catch(() => undefined);
          }
        } else {
          await pushAppDataToSupabase(user, data).catch(() => undefined);
        }
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
      } catch (err: unknown) {
        if (cancelled) return;
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Erro ao sincronizar com a cloud.');
      }
    };

    void runPull();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Debounced auto-push when authenticated
  useEffect(() => {
    if (!supabase || !user) return;
    if (skipNextCloudPushRef.current) {
      skipNextCloudPushRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      setSyncStatus('syncing');
      pushAppDataToSupabase(user, data)
        .then(() => {
          setSyncStatus('synced');
          setSyncError(null);
          setLastSyncedAt(new Date().toISOString());
        })
        .catch((err: unknown) => {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : 'Falha na sincronização.');
        });
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [data, user]);

  const mutateData = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  }, []);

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
      // Adds/subtracts deltaKcal to 'normal' day type (and adjusts carbs ~ deltaKcal / 4)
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
  }, []);

  const clearAllData = useCallback(() => {
    setData(createInitialAppData());
    setSelectedDate(getTodayISO());
    setActiveWorkout(null);
  }, []);

  const importFullData = useCallback((incoming: AppData) => {
    setData(incoming);
  }, []);

  const syncNow = useCallback(async () => {
    if (!supabase || !user) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      await pushAppDataToSupabase(user, data);
      setSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
    } catch (err: unknown) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Erro ao sincronizar.');
    }
  }, [data, user]);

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
        saveWorkoutModels,
        loadDemoDataset,
        clearAllData,
        importFullData,
        isCloudAvailable: isSupabaseConfigured,
        user,
        syncStatus: !isSupabaseConfigured ? 'local' : !user ? 'idle' : syncStatus,
        syncError,
        lastSyncedAt,
        syncNow,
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
