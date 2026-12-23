import type { AppData, DailyLog, FootballSession, SorenessTag, WorkoutSession } from '../types';
import { DEFAULT_DAY_TYPES, DEFAULT_PREFERENCES, DEFAULT_PROFILE } from './defaultDayTypes';
import { DEFAULT_FOODS } from './defaultFoods';
import { DEFAULT_BASE_FOODS } from './defaultBaseFoods';
import { DEFAULT_RECIPES } from './defaultRecipes';
import { DEFAULT_WORKOUT_MODELS } from './defaultWorkouts';
import {
  createMealEntryFromFood,
  getDayOfWeek,
  getTodayISO,
  shiftDateISO,
  uid,
} from '../lib/utils';

export function generateDemoData(): AppData {
  const today = getTodayISO();
  const foodById = (id: string) => DEFAULT_FOODS.find((f) => f.id === id)!;

  const dailyLogs: Record<string, DailyLog> = {};
  const footballSessions: FootballSession[] = [];
  const workoutSessions: WorkoutSession[] = [];

  // 14 days ending today: realistic fasting weight progression (+0.29 kg/week clean bulk)
  const weightSeries = [
    84.6, 84.7, 84.5, 84.8, 84.9, 84.7, 85.0, // Week 1 avg ≈ 84.74 kg
    84.9, 85.0, 84.9, 85.1, 85.2, 85.0, 85.2, // Week 2 avg ≈ 85.04 kg (+0.30 kg/sem — ritmo ideal!)
  ];

  const sleepHoursSeries = [7.5, 8.0, 7.0, 8.2, 7.5, 8.5, 7.8, 7.2, 8.0, 8.3, 7.5, 7.0, 8.5, 8.0];
  const valerianSeries = [true, true, false, true, false, true, true, false, true, true, false, false, true, true];
  const sleepQualitySeries = [4, 5, 3, 5, 4, 5, 4, 3, 4, 5, 3, 3, 5, 5];
  const readinessSeries = [4, 4, 3, 4, 4, 5, 3, 3, 4, 4, 3, 4, 5, 4];

  for (let i = 13; i >= 0; i--) {
    const idx = 13 - i;
    const date = shiftDateISO(today, -i);
    const dow = getDayOfWeek(date);
    const isSat = dow === 6;
    const isSun = dow === 0;
    const dayTypeId = isSun ? 'dia_jogo' : isSat ? 'pre_jogo' : 'normal';

    const meals = [];
    if (isSun) {
      meals.push(
        createMealEntryFromFood(foodById('food-leite-cheerios'), 1.25),
        createMealEntryFromFood(foodById('food-banana'), 1),
        createMealEntryFromFood(foodById('food-pais-frango-churrasco'), 1.35, 'Cheio'),
        createMealEntryFromFood(foodById('food-batido-hiper'), 1),
        createMealEntryFromFood(foodById('food-pais-massa-carne-picada'), 1.35, 'Cheio'),
        createMealEntryFromFood(foodById('food-bolachas-milho-amendoim'), 1),
      );
    } else if (isSat) {
      meals.push(
        createMealEntryFromFood(foodById('food-leite-cheerios'), 1),
        createMealEntryFromFood(foodById('food-pais-massa-carne-picada'), 1.35, 'Cheio'),
        createMealEntryFromFood(foodById('food-batido-hiper'), 1),
        createMealEntryFromFood(foodById('food-pais-frango-churrasco'), 1, 'Normal'),
        createMealEntryFromFood(foodById('food-pao-queijo-chourico'), 1),
        createMealEntryFromFood(foodById('food-maca'), 1),
      );
    } else if (i === 0) {
      // Today: leave space so "Fecha o Dia" has a meaningful, helpful suggestion right away!
      meals.push(
        createMealEntryFromFood(foodById('food-leite-cheerios'), 1),
        createMealEntryFromFood(foodById('food-frango-massa-1ovo'), 1),
        createMealEntryFromFood(foodById('food-sopa-legumes'), 1),
        createMealEntryFromFood(foodById('food-atum-ovos-massa'), 1),
        createMealEntryFromFood(foodById('food-banana'), 1),
      );
    } else {
      const mainLunch = idx % 2 === 0 ? 'food-frango-massa-1ovo' : 'food-frango-assado-arroz';
      const mainDinner = idx % 3 === 0 ? 'food-atum-ovos-massa' : 'food-frango-massa-2ovos';
      meals.push(
        createMealEntryFromFood(foodById('food-leite-cheerios'), 1),
        createMealEntryFromFood(foodById(mainLunch), 1),
        createMealEntryFromFood(foodById('food-sopa-legumes'), 1),
        createMealEntryFromFood(foodById('food-batido-hiper'), 1),
        createMealEntryFromFood(foodById(mainDinner), 1),
        createMealEntryFromFood(
          foodById(idx % 2 === 0 ? 'food-bolachas-milho-amendoim' : 'food-pao-queijo-chourico'),
          1,
        ),
      );
    }

    const valerian = i === 0 ? false : valerianSeries[idx];
    const soreness: SorenessTag[] =
      isSun ? ['Posterior', 'Gémeo'] : dow === 1 ? ['Adutor'] : ['Sem dores'];

    dailyLogs[date] = {
      date,
      dayTypeId,
      meals,
      waterMl: i === 0 ? 2250 : isSun ? 5200 : isSat ? 3900 : 3500,
      waterTargetBonusMl: isSun ? 1350 : 0,
      sodiumTargetBonusMg: isSun ? 900 : 0,
      creatineDone: idx !== 4 && idx !== 10,
      soupDone: !isSun && idx !== 6,
      electrolytesDone: isSun || dow === 2 || dow === 5,
      extraSodiumMg: isSun ? 1200 : dow === 2 || dow === 5 ? 600 : 0,
      valerianTeaDone: valerian,
      sleepHours: sleepHoursSeries[idx],
      sleepQuality: sleepQualitySeries[idx],
      legReadiness: readinessSeries[idx],
      sorenessTags: soreness,
      fastingWeightKg: weightSeries[idx],
      preGameChecklist: {
        carbLoadSatNight: isSat || isSun,
        avoidHeavyFiber3h: isSun,
        hydrationSodiumBoost: isSat || isSun,
      },
    };

    // Football sessions on Tue (2), Fri (5), Sun (0)
    if (dow === 2 && i > 0) {
      footballSessions.push({
        id: uid('fb'),
        date,
        type: 'Treino Terça',
        durationMin: 80,
        intensity: 'Média',
        notes: 'Posse de bola + finalização',
      });
    } else if (dow === 5 && i > 0) {
      footballSessions.push({
        id: uid('fb'),
        date,
        type: 'Treino Sexta',
        durationMin: 65,
        intensity: 'Baixa',
        notes: 'Bolas paradas e ativação pré-jogo',
      });
    } else if (dow === 0 && i > 0) {
      footballSessions.push({
        id: uid('fb'),
        date,
        type: 'Jogo Domingo',
        durationMin: 90,
        intensity: 'Altíssima',
        weightBeforeKg: 85.4,
        weightAfterKg: 84.4,
        sweatLossL: 1.0,
        recommendedWaterMl: 1350,
        recommendedSodiumMg: 900,
        appliedToDailyTarget: true,
        notes: '90 minutos completos, ritmo alto',
      });
    }
  }

  // Generate 6 gym sessions over the last 14 days showing real load progression + double progression ready!
  const gymDays = [
    { offset: 12, template: 'm1-upper-a', factor: 0 },
    { offset: 10, template: 'm1-lower', factor: 0 },
    { offset: 8, template: 'm1-upper-b', factor: 0 },
    { offset: 5, template: 'm1-upper-a', factor: 1 },
    { offset: 3, template: 'm1-lower', factor: 1 },
    { offset: 1, template: 'm1-upper-b', factor: 1 },
  ];

  const baseWeights: Record<string, number> = {
    'ex-supino-plano': 75,
    'ex-remada-curvada': 70,
    'ex-desenvolvimento-ombros': 45,
    'ex-puxada-alta': 65,
    'ex-elevacao-lateral': 12,
    'ex-extensao-triceps': 30,
    'ex-rosca-direta': 32.5,
    'ex-agachamento': 95,
    'ex-rdl': 90,
    'ex-bulgarian-quad': 40,
    'ex-nordic-hamstring': 50,
    'ex-adutores': 55,
    'ex-gemeos': 70,
    'ex-supino-inclinado': 65,
    'ex-puxada-remada-larga': 60,
    'ex-crucifixo': 55,
    'ex-face-pull': 27.5,
    'ex-elevacao-lateral-b': 12,
    'ex-biceps-b': 14,
    'ex-triceps-b': 27.5,
  };

  const model1 = DEFAULT_WORKOUT_MODELS[0];

  for (const gd of gymDays) {
    const date = shiftDateISO(today, -gd.offset);
    const tpl = model1.workouts.find((w) => w.id === gd.template)!;
    const started = `${date}T17:15:00.000Z`;
    const finished = `${date}T18:10:00.000Z`;

    const exercises = tpl.exercises.map((ex) => {
      const startW = baseWeights[ex.id] ?? 40;
      const weight = gd.factor === 1 ? startW + 2.5 : startW;
      // On second rotation, hit top reps on compounds so user sees the green "Subir +2,5 kg" double-progression badge!
      const reps =
        gd.factor === 1 && (ex.id === 'ex-supino-plano' || ex.id === 'ex-agachamento' || ex.id === 'ex-supino-inclinado')
          ? ex.repMax
          : Math.max(ex.repMin, ex.repMax - 1);

      const sets = [
        {
          id: uid('set'),
          type: 'warmup' as const,
          weightKg: Math.round((weight * 0.55) / 2.5) * 2.5,
          reps: 8,
          completed: true,
        },
        ...Array.from({ length: ex.targetSets }).map(() => ({
          id: uid('set'),
          type: 'working' as const,
          weightKg: weight,
          reps,
          completed: true,
        })),
      ];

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
        sets,
      };
    });

    let totalWorkingSets = 0;
    let totalVolumeKg = 0;
    for (const ex of exercises) {
      for (const s of ex.sets) {
        if (s.type === 'working' && s.completed) {
          totalWorkingSets++;
          totalVolumeKg += s.weightKg * s.reps;
        }
      }
    }

    workoutSessions.push({
      id: uid('ws'),
      date,
      startedAt: started,
      finishedAt: finished,
      durationSeconds: 3300,
      modelId: model1.id,
      workoutTemplateId: tpl.id,
      workoutName: tpl.name,
      exercises,
      totalWorkingSets,
      totalVolumeKg: Math.round(totalVolumeKg),
      prs:
        gd.factor === 1
          ? [
              {
                exerciseId: tpl.exercises[0].id,
                exerciseName: tpl.exercises[0].name,
                detail: `Nova carga máxima: ${baseWeights[tpl.exercises[0].id] + 2.5} kg`,
              },
            ]
          : [],
    });
  }

  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    profile: { ...DEFAULT_PROFILE, currentWeightKg: 85.2 },
    preferences: { ...DEFAULT_PREFERENCES },
    dayTypes: DEFAULT_DAY_TYPES.map((d) => ({ ...d })),
    foods: DEFAULT_FOODS.map((f) => ({ ...f })),
    baseFoods: structuredClone(DEFAULT_BASE_FOODS),
    recipes: structuredClone(DEFAULT_RECIPES),
    workoutModels: structuredClone(DEFAULT_WORKOUT_MODELS),
    exerciseNotes: {
      'ex-supino-plano': 'Banco furo 4, pegada ligeiramente mais larga que os ombros',
      'ex-puxada-alta': 'Polia alta, barra larga, pausa 1s no peito',
      'ex-agachamento': 'Barra alta, pés à largura dos ombros, sapatilha estável',
      'ex-crucifixo': 'Pec deck assento furo 3, braços 4',
    },
    dailyLogs,
    workoutSessions,
    footballSessions,
  };
}
