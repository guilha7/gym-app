import type {
  CloseDaySuggestion,
  DailyLog,
  DailyTotals,
  DayTypeConfig,
  FoodItem,
  MealLogEntry,
  WorkoutExerciseLog,
  WorkoutSession,
} from '../types';

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateISO(dateISO: string, deltaDays: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function getDayOfWeek(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, m - 1, d).getDay(); // 0 = Dom, 6 = Sáb
}

export function getSuggestedDayTypeId(dateISO: string): string {
  const dow = getDayOfWeek(dateISO);
  if (dow === 6) return 'pre_jogo';
  if (dow === 0) return 'dia_jogo';
  return 'normal';
}

export function isWeekendDate(dateISO: string): boolean {
  const dow = getDayOfWeek(dateISO);
  return dow === 0 || dow === 6;
}

export function formatDatePT(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('pt-PT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(dt);
}

export function formatShortDatePT(dateISO: string): string {
  const [, m, d] = dateISO.split('-').map(Number);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

export function formatNumberPT(value: number, decimals = 0): string {
  return new Intl.NumberFormat('pt-PT', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatSecondsClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationReadable(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${h}h ${String(rem).padStart(2, '0')}m`;
}

export function createEmptyDailyLog(dateISO: string, dayTypes: DayTypeConfig[]): DailyLog {
  const suggested = getSuggestedDayTypeId(dateISO);
  const validId = dayTypes.some((d) => d.id === suggested) ? suggested : dayTypes[0]?.id ?? 'normal';
  return {
    date: dateISO,
    dayTypeId: validId,
    meals: [],
    waterMl: 0,
    waterTargetBonusMl: 0,
    sodiumTargetBonusMg: 0,
    creatineDone: false,
    soupDone: false,
    electrolytesDone: false,
    extraSodiumMg: 0,
    valerianTeaDone: false,
    sorenessTags: ['Sem dores'],
    preGameChecklist: {
      carbLoadSatNight: false,
      avoidHeavyFiber3h: false,
      hydrationSodiumBoost: false,
    },
  };
}

export function createMealEntryFromFood(
  food: FoodItem,
  multiplier = 1,
  portionSizeLabel?: string,
): MealLogEntry {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return {
    id: uid('meal'),
    foodId: food.id,
    name: food.name,
    category: food.category,
    multiplier,
    portionSizeLabel: portionSizeLabel ?? `${multiplier}x`,
    calories: Math.round(food.calories * multiplier),
    protein: Math.round(food.protein * multiplier),
    carbs: Math.round(food.carbs * multiplier),
    fat: Math.round(food.fat * multiplier),
    fiber: Math.round(food.fiber * multiplier),
    sodiumMg: Math.round(food.sodiumMg * multiplier),
    potassiumMg: Math.round(food.potassiumMg * multiplier),
    magnesiumMg: Math.round(food.magnesiumMg * multiplier),
    waterMl: food.waterMl ? Math.round(food.waterMl * multiplier) : 0,
    timestamp: `${hh}:${mm}`,
  };
}

export function calculateDailyTotals(log: DailyLog): DailyTotals {
  const base = log.meals.reduce(
    (acc, meal) => {
      acc.calories += meal.calories;
      acc.protein += meal.protein;
      acc.carbs += meal.carbs;
      acc.fat += meal.fat;
      acc.fiber += meal.fiber;
      acc.sodiumMg += meal.sodiumMg;
      acc.potassiumMg += meal.potassiumMg;
      acc.magnesiumMg += meal.magnesiumMg;
      return acc;
    },
    {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      sodiumMg: 0,
      potassiumMg: 0,
      magnesiumMg: 0,
      waterMl: 0,
    },
  );

  base.sodiumMg += log.extraSodiumMg || 0;
  base.waterMl = log.waterMl || 0;
  return base;
}

export function getDayTarget(dayTypes: DayTypeConfig[], dayTypeId: string): DayTypeConfig {
  return dayTypes.find((d) => d.id === dayTypeId) ?? dayTypes[0];
}

// ==========================================
// SUGESTOR "FECHA O DIA"
// ==========================================
export function buildCloseDaySuggestions(
  remainingKcal: number,
  remainingProtein: number,
  foods: FoodItem[],
): CloseDaySuggestion[] {
  if (remainingKcal <= 80 && remainingProtein <= 8) return [];

  const candidates = foods.filter(
    (f) => f.category === 'lanches' && f.calories > 0 && !f.isValerianTea,
  );
  if (candidates.length === 0) return [];

  const byId = (id: string) => candidates.find((c) => c.id === id);
  const batido = byId('food-batido-hiper');
  const paoQueijo = byId('food-pao-queijo-chourico');
  const bolachasAmendoim = byId('food-bolachas-milho-amendoim');
  const bolachasSimples = byId('food-bolachas-milho');
  const maca = byId('food-maca');
  const banana = byId('food-banana');
  const frutosSecos = byId('food-frutos-secos');
  const cheerios = byId('food-leite-cheerios');
  const barra = byId('food-barra-continente');

  const rawCombos: { title: string; items: { food: FoodItem; multiplier: number }[] }[] = [];

  // Curated smart combos from the user's real snack library
  if (batido) {
    rawCombos.push({ title: 'Batido hipercalórico (1x)', items: [{ food: batido, multiplier: 1 }] });
    rawCombos.push({
      title: 'Meio batido hipercalórico',
      items: [{ food: batido, multiplier: 0.5 }],
    });
    if (maca) {
      rawCombos.push({
        title: 'Batido hipercalórico + Maçã',
        items: [
          { food: batido, multiplier: 1 },
          { food: maca, multiplier: 1 },
        ],
      });
    }
    if (paoQueijo) {
      rawCombos.push({
        title: 'Batido + Sandes queijo e chouriço',
        items: [
          { food: batido, multiplier: 1 },
          { food: paoQueijo, multiplier: 1 },
        ],
      });
    }
  }

  if (paoQueijo && bolachasAmendoim) {
    rawCombos.push({
      title: 'Sandes queijo/chouriço + Bolachas c/ m. amendoim',
      items: [
        { food: paoQueijo, multiplier: 1 },
        { food: bolachasAmendoim, multiplier: 1 },
      ],
    });
  }
  if (paoQueijo && maca) {
    rawCombos.push({
      title: 'Sandes queijo/chouriço + Maçã',
      items: [
        { food: paoQueijo, multiplier: 1 },
        { food: maca, multiplier: 1 },
      ],
    });
  }
  if (paoQueijo) {
    rawCombos.push({
      title: 'Sandes de queijo e chouriço',
      items: [{ food: paoQueijo, multiplier: 1 }],
    });
  }
  if (cheerios && banana) {
    rawCombos.push({
      title: 'Leite + Cheerios + Banana',
      items: [
        { food: cheerios, multiplier: 1 },
        { food: banana, multiplier: 1 },
      ],
    });
  }
  if (bolachasAmendoim && banana) {
    rawCombos.push({
      title: 'Bolachas milho c/ m. amendoim + Banana',
      items: [
        { food: bolachasAmendoim, multiplier: 1 },
        { food: banana, multiplier: 1 },
      ],
    });
  }
  if (bolachasAmendoim) {
    rawCombos.push({
      title: 'Bolachas de milho com m. amendoim',
      items: [{ food: bolachasAmendoim, multiplier: 1 }],
    });
  }
  if (bolachasSimples && frutosSecos) {
    rawCombos.push({
      title: 'Bolachas de milho + Frutos secos',
      items: [
        { food: bolachasSimples, multiplier: 1 },
        { food: frutosSecos, multiplier: 1 },
      ],
    });
  }
  if (frutosSecos && maca) {
    rawCombos.push({
      title: 'Frutos secos + Maçã',
      items: [
        { food: frutosSecos, multiplier: 1 },
        { food: maca, multiplier: 1 },
      ],
    });
  }
  if (barra && banana) {
    rawCombos.push({
      title: 'Barra Continente + Banana',
      items: [
        { food: barra, multiplier: 1 },
        { food: banana, multiplier: 1 },
      ],
    });
  }
  if (banana) {
    rawCombos.push({ title: 'Banana rápida', items: [{ food: banana, multiplier: 1 }] });
  }
  if (maca) {
    rawCombos.push({ title: 'Maçã ligeira', items: [{ food: maca, multiplier: 1 }] });
  }

  // Also include any user-created custom snacks automatically
  const defaultIds = new Set([
    'food-batido-hiper',
    'food-pao-queijo-chourico',
    'food-bolachas-milho-amendoim',
    'food-bolachas-milho',
    'food-maca',
    'food-banana',
    'food-frutos-secos',
    'food-leite-cheerios',
    'food-barra-continente',
  ]);
  for (const custom of candidates) {
    if (!defaultIds.has(custom.id)) {
      rawCombos.push({
        title: custom.name,
        items: [{ food: custom, multiplier: 1 }],
      });
    }
  }

  const scored = rawCombos.map((combo, idx) => {
    const totalCalories = combo.items.reduce(
      (s, i) => s + Math.round(i.food.calories * i.multiplier),
      0,
    );
    const totalProtein = combo.items.reduce(
      (s, i) => s + Math.round(i.food.protein * i.multiplier),
      0,
    );
    const totalCarbs = combo.items.reduce((s, i) => s + Math.round(i.food.carbs * i.multiplier), 0);
    const totalFat = combo.items.reduce((s, i) => s + Math.round(i.food.fat * i.multiplier), 0);

    const targetKcal = Math.max(100, remainingKcal);
    const targetProt = Math.max(0, remainingProtein);

    const kcalDiff = Math.abs(totalCalories - targetKcal);
    const protPenalty = targetProt > 12 ? Math.abs(totalProtein - targetProt) * 6 : 0;
    const overshootPenalty = totalCalories > targetKcal + 220 ? (totalCalories - targetKcal) * 1.4 : 0;
    const score = kcalDiff + protPenalty + overshootPenalty;

    let fitNote = 'Equilíbrio prático para fechar a meta.';
    if (remainingProtein >= 30 && totalProtein >= 25) {
      fitNote = 'Forte contributo proteico + calorias limpas.';
    } else if (totalCalories <= remainingKcal + 80 && totalCalories >= remainingKcal - 120) {
      fitNote = 'Encaixa quase na perfeição nas calorias em falta.';
    } else if (totalCarbs >= 40) {
      fitNote = 'Bom reforço de hidratos para recuperação muscular.';
    }

    return {
      suggestion: {
        id: `sug-${idx}`,
        title: combo.title,
        items: combo.items,
        totalCalories,
        totalProtein,
        totalCarbs,
        totalFat,
        fitNote,
      },
      score,
    };
  });

  scored.sort((a, b) => a.score - b.score);

  const unique: CloseDaySuggestion[] = [];
  const seen = new Set<string>();
  for (const item of scored) {
    if (!seen.has(item.suggestion.title)) {
      seen.add(item.suggestion.title);
      unique.push(item.suggestion);
    }
    if (unique.length === 3) break;
  }
  return unique;
}

// ==========================================
// MÉDIA MÓVEL 7 DIAS & AUTO-AJUSTE 14 DIAS
// ==========================================
export interface SevenDayStats {
  avgCalories: number;
  avgTargetCalories: number;
  avgProtein: number;
  avgTargetProtein: number;
  avgSleepHours: number | null;
  creatineAdherencePct: number;
  soupDays: number;
  daysTracked: number;
  gymSessionsCount: number;
  footballSessionsCount: number;
  avgFastingWeight: number | null;
}

export function calculateSevenDayStats(
  dailyLogs: Record<string, DailyLog>,
  dayTypes: DayTypeConfig[],
  workoutSessions: WorkoutSession[],
  footballCountDates: string[],
  anchorDateISO: string,
): SevenDayStats {
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    dates.push(shiftDateISO(anchorDateISO, -i));
  }
  const dateSet = new Set(dates);

  let kcalSum = 0;
  let targetKcalSum = 0;
  let protSum = 0;
  let targetProtSum = 0;
  let nutritionDays = 0;

  let sleepSum = 0;
  let sleepDays = 0;
  let creatineDays = 0;
  let soupDays = 0;
  let weightSum = 0;
  let weightDays = 0;

  for (const d of dates) {
    const log = dailyLogs[d];
    if (!log) continue;
    const totals = calculateDailyTotals(log);
    const target = getDayTarget(dayTypes, log.dayTypeId);

    if (log.meals.length > 0) {
      kcalSum += totals.calories;
      protSum += totals.protein;
      targetKcalSum += target.calories;
      targetProtSum += target.protein;
      nutritionDays++;
    }
    if (typeof log.sleepHours === 'number' && log.sleepHours > 0) {
      sleepSum += log.sleepHours;
      sleepDays++;
    }
    if (log.creatineDone) creatineDays++;
    if (log.soupDone) soupDays++;
    if (typeof log.fastingWeightKg === 'number' && log.fastingWeightKg > 0) {
      weightSum += log.fastingWeightKg;
      weightDays++;
    }
  }

  const gymSessionsCount = workoutSessions.filter((s) => dateSet.has(s.date)).length;
  const footballSessionsCount = footballCountDates.filter((d) => dateSet.has(d)).length;

  return {
    avgCalories: nutritionDays > 0 ? Math.round(kcalSum / nutritionDays) : 0,
    avgTargetCalories: nutritionDays > 0 ? Math.round(targetKcalSum / nutritionDays) : 3250,
    avgProtein: nutritionDays > 0 ? Math.round(protSum / nutritionDays) : 0,
    avgTargetProtein: nutritionDays > 0 ? Math.round(targetProtSum / nutritionDays) : 170,
    avgSleepHours: sleepDays > 0 ? Number((sleepSum / sleepDays).toFixed(1)) : null,
    creatineAdherencePct: Math.round((creatineDays / 7) * 100),
    soupDays,
    daysTracked: nutritionDays,
    gymSessionsCount,
    footballSessionsCount,
    avgFastingWeight: weightDays > 0 ? Number((weightSum / weightDays).toFixed(2)) : null,
  };
}

export interface WeightAutoAdjustResult {
  hasEnoughData: boolean;
  daysWithWeight: number;
  weeklyRateKg: number | null;
  prevWeekAvg: number | null;
  lastWeekAvg: number | null;
  status: 'insufficient' | 'increase' | 'ideal' | 'decrease' | 'monitor_low' | 'monitor_high';
  suggestedDeltaKcal: number; // +150, 0, -150
  headline: string;
  explanation: string;
}

export function calculateWeightAutoAdjust(
  dailyLogs: Record<string, DailyLog>,
): WeightAutoAdjustResult {
  const entries = Object.values(dailyLogs)
    .filter((l) => typeof l.fastingWeightKg === 'number' && (l.fastingWeightKg ?? 0) > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const daysWithWeight = entries.length;
  if (daysWithWeight < 14) {
    return {
      hasEnoughData: false,
      daysWithWeight,
      weeklyRateKg: null,
      prevWeekAvg: null,
      lastWeekAvg: null,
      status: 'insufficient',
      suggestedDeltaKcal: 0,
      headline: `A recolher tendência (${daysWithWeight}/14 dias com peso)`,
      explanation:
        'Regista o peso em jejum durante pelo menos 14 dias para ativar o cálculo automático da taxa semanal e o ajuste inteligente de calorias.',
    };
  }

  const last14 = entries.slice(-14);
  const firstWeek = last14.slice(0, 7);
  const secondWeek = last14.slice(7, 14);

  const prevWeekAvg =
    firstWeek.reduce((s, e) => s + (e.fastingWeightKg ?? 0), 0) / firstWeek.length;
  const lastWeekAvg =
    secondWeek.reduce((s, e) => s + (e.fastingWeightKg ?? 0), 0) / secondWeek.length;

  const weeklyRateKg = Number((lastWeekAvg - prevWeekAvg).toFixed(2));

  if (weeklyRateKg < 0.15) {
    return {
      hasEnoughData: true,
      daysWithWeight,
      weeklyRateKg,
      prevWeekAvg: Number(prevWeekAvg.toFixed(2)),
      lastWeekAvg: Number(lastWeekAvg.toFixed(2)),
      status: 'increase',
      suggestedDeltaKcal: 150,
      headline: 'Ganho abaixo do alvo — sugerido +150 kcal/dia',
      explanation: `A média semanal subiu ${formatNumberPT(weeklyRateKg, 2)} kg/sem (abaixo de 0,15 kg/sem). Recomenda-se adicionar +150 kcal nos dias de semana (sobretudo hidratos).`,
    };
  }

  if (weeklyRateKg >= 0.2 && weeklyRateKg <= 0.4) {
    return {
      hasEnoughData: true,
      daysWithWeight,
      weeklyRateKg,
      prevWeekAvg: Number(prevWeekAvg.toFixed(2)),
      lastWeekAvg: Number(lastWeekAvg.toFixed(2)),
      status: 'ideal',
      suggestedDeltaKcal: 0,
      headline: 'Ritmo ideal de ganho limpo',
      explanation: `Média a evoluir +${formatNumberPT(weeklyRateKg, 2)} kg/sem — perfeitamente alinhado com o objetivo de massa muscular limpa (+0,25 a +0,35 kg/sem). Mantém as calorias atuais.`,
    };
  }

  if (weeklyRateKg > 0.5) {
    return {
      hasEnoughData: true,
      daysWithWeight,
      weeklyRateKg,
      prevWeekAvg: Number(prevWeekAvg.toFixed(2)),
      lastWeekAvg: Number(lastWeekAvg.toFixed(2)),
      status: 'decrease',
      suggestedDeltaKcal: -150,
      headline: 'Ganho demasiado rápido — sugerido -150 kcal/dia',
      explanation: `A média semanal subiu +${formatNumberPT(weeklyRateKg, 2)} kg/sem (acima de 0,50 kg/sem). Recomenda-se reduzir 150 kcal nos dias de semana para manter o ganho limpo.`,
    };
  }

  if (weeklyRateKg >= 0.15 && weeklyRateKg < 0.2) {
    return {
      hasEnoughData: true,
      daysWithWeight,
      weeklyRateKg,
      prevWeekAvg: Number(prevWeekAvg.toFixed(2)),
      lastWeekAvg: Number(lastWeekAvg.toFixed(2)),
      status: 'monitor_low',
      suggestedDeltaKcal: 0,
      headline: 'Ritmo controlado (zona limite inferior)',
      explanation: `Evolução de +${formatNumberPT(weeklyRateKg, 2)} kg/sem. Mantém mais alguns dias antes de mexer nas calorias.`,
    };
  }

  return {
    hasEnoughData: true,
    daysWithWeight,
    weeklyRateKg,
    prevWeekAvg: Number(prevWeekAvg.toFixed(2)),
    lastWeekAvg: Number(lastWeekAvg.toFixed(2)),
    status: 'monitor_high',
    suggestedDeltaKcal: 0,
    headline: 'Ritmo ligeiramente acima do ideal',
    explanation: `Evolução de +${formatNumberPT(weeklyRateKg, 2)} kg/sem. Observa a próxima semana (pode ser retenção de glicogénio/sódio pós-jogo).`,
  };
}

// ==========================================
// PROGRESSÃO DUPLA & HISTÓRICO DE EXERCÍCIO
// ==========================================
export interface LastExercisePerformance {
  date: string;
  workoutName: string;
  workingSets: { weightKg: number; reps: number }[];
  readyToIncreaseLoad: boolean;
  suggestedWeightKg: number | null;
}

export function getLastExercisePerformance(
  exerciseId: string,
  exerciseName: string,
  repMax: number,
  workoutSessions: WorkoutSession[],
): LastExercisePerformance | null {
  const sorted = [...workoutSessions].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));

  for (const session of sorted) {
    const match = session.exercises.find(
      (ex) =>
        ex.exerciseId === exerciseId ||
        ex.exerciseName.toLowerCase() === exerciseName.toLowerCase(),
    );
    if (!match) continue;
    const workingSets = match.sets
      .filter((s) => s.type === 'working' && s.completed)
      .map((s) => ({ weightKg: s.weightKg, reps: s.reps }));

    if (workingSets.length === 0) continue;

    // Double progression rule: if EVERY working set hit the top of the rep range
    const allHitTop = workingSets.every((s) => s.reps >= repMax);
    const maxWeight = Math.max(...workingSets.map((s) => s.weightKg));
    return {
      date: session.date,
      workoutName: session.workoutName,
      workingSets,
      readyToIncreaseLoad: allHitTop,
      suggestedWeightKg: allHitTop ? Number((maxWeight + 2.5).toFixed(1)) : maxWeight,
    };
  }
  return null;
}

export function estimateE1RM(weightKg: number, reps: number): number {
  if (reps <= 1) return weightKg;
  return Number((weightKg * (1 + reps / 30)).toFixed(1));
}

export function computeSessionPRs(
  exercises: WorkoutExerciseLog[],
  previousSessions: WorkoutSession[],
): { exerciseId: string; exerciseName: string; detail: string }[] {
  const prs: { exerciseId: string; exerciseName: string; detail: string }[] = [];

  for (const ex of exercises) {
    const working = ex.sets.filter((s) => s.type === 'working' && s.completed && s.reps > 0);
    if (working.length === 0) continue;

    const currentMaxWeight = Math.max(...working.map((s) => s.weightKg));
    const currentBestE1RM = Math.max(...working.map((s) => estimateE1RM(s.weightKg, s.reps)));
    const bestSet = working.reduce((best, s) =>
      estimateE1RM(s.weightKg, s.reps) > estimateE1RM(best.weightKg, best.reps) ? s : best,
    );

    let prevMaxWeight = 0;
    let prevBestE1RM = 0;
    let hadHistory = false;

    for (const prev of previousSessions) {
      const match = prev.exercises.find(
        (pe) =>
          pe.exerciseId === ex.exerciseId ||
          pe.exerciseName.toLowerCase() === ex.exerciseName.toLowerCase(),
      );
      if (!match) continue;
      const prevWorking = match.sets.filter((s) => s.type === 'working' && s.completed);
      if (prevWorking.length === 0) continue;
      hadHistory = true;
      for (const ps of prevWorking) {
        if (ps.weightKg > prevMaxWeight) prevMaxWeight = ps.weightKg;
        const e1rm = estimateE1RM(ps.weightKg, ps.reps);
        if (e1rm > prevBestE1RM) prevBestE1RM = e1rm;
      }
    }

    if (!hadHistory) continue;

    if (currentMaxWeight > prevMaxWeight) {
      prs.push({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        detail: `Nova carga máxima: ${formatNumberPT(currentMaxWeight, 1)} kg (${bestSet.reps} reps)`,
      });
    } else if (currentBestE1RM > prevBestE1RM + 0.4) {
      prs.push({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        detail: `Novo 1RM est.: ${formatNumberPT(currentBestE1RM, 1)} kg (${formatNumberPT(bestSet.weightKg, 1)} kg × ${bestSet.reps})`,
      });
    }
  }

  return prs;
}

// ==========================================
// CALCULADORA DE DISCOS NA BARRA
// ==========================================
export const AVAILABLE_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

export interface PlateCalculationResult {
  barWeight: number;
  targetWeight: number;
  achievableWeight: number;
  platesPerSide: number[];
  remainderPerSide: number;
}

export function calculateBarbellPlates(
  targetWeight: number,
  barWeight = 20,
): PlateCalculationResult {
  if (targetWeight <= barWeight) {
    return {
      barWeight,
      targetWeight,
      achievableWeight: barWeight,
      platesPerSide: [],
      remainderPerSide: 0,
    };
  }

  let remainingPerSide = (targetWeight - barWeight) / 2;
  const platesPerSide: number[] = [];

  for (const plate of AVAILABLE_PLATES) {
    while (remainingPerSide >= plate - 0.001) {
      platesPerSide.push(plate);
      remainingPerSide = Number((remainingPerSide - plate).toFixed(3));
    }
  }

  const sideSum = platesPerSide.reduce((s, p) => s + p, 0);
  const achievableWeight = Number((barWeight + sideSum * 2).toFixed(2));

  return {
    barWeight,
    targetWeight,
    achievableWeight,
    platesPerSide,
    remainderPerSide: Math.max(0, Number(remainingPerSide.toFixed(2))),
  };
}
