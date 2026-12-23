import { describe, expect, it } from 'vitest';
import { DEFAULT_BASE_FOODS } from '../../data/defaultBaseFoods';
import { DEFAULT_RECIPES } from '../../data/defaultRecipes';
import { DEFAULT_FOODS } from '../../data/defaultFoods';
import { DEFAULT_DAY_TYPES } from '../../data/defaultDayTypes';
import {
  buildMealEntryFromDynamicRecipe,
  buildMealEntryFromPlateCart,
  calculateBaseFoodMacros,
  calculateDynamicRecipeTotals,
  calculatePlateCartTotals,
  createDefaultRecipeSelections,
  createPlateCartItem,
  parseNutritionJsonImport,
  resolveBaseFoodVariant,
  roundMacros,
  scaleMacros,
} from '../nutrition';
import {
  buildCloseDaySuggestions,
  calculateBarbellPlates,
  calculateDailyTotals,
  calculateWeightAutoAdjust,
  createEmptyDailyLog,
  getTodayISO,
  shiftDateISO,
} from '../utils';
import type { DailyLog } from '../../types';

const getBase = (id: string) => {
  const found = DEFAULT_BASE_FOODS.find((f) => f.id === id);
  if (!found) throw new Error(`Base food not found: ${id}`);
  return found;
};

describe('1. Alimentos Modulares & Botões de Gramagem', () => {
  it('calcula corretamente proteínas em gramas (Peito de frango 200g e Febras 150g)', () => {
    const frango = getBase('base-peito-frango');
    const m200 = roundMacros(calculateBaseFoodMacros(frango, 200));
    expect(m200.calories).toBe(330); // 165 * 2
    expect(m200.protein).toBe(62); // 31 * 2
    expect(m200.carbs).toBe(0);
    expect(m200.fat).toBe(7); // 3.6 * 2 = 7.2 -> 7

    const febras = getBase('base-febras-porco');
    const m150 = roundMacros(calculateBaseFoodMacros(febras, 150));
    expect(m150.calories).toBe(258); // 172 * 1.5
    expect(m150.protein).toBe(42); // 28 * 1.5
  });

  it('calcula atum por lata escorrida (80g / 160g) e ovos inteiros por unidade (1 a 5)', () => {
    const atum = getBase('base-atum-lata');
    const lata1 = roundMacros(calculateBaseFoodMacros(atum, 80));
    const lata2 = roundMacros(calculateBaseFoodMacros(atum, 160));
    expect(lata1.protein).toBe(22); // 27.5 * 0.8
    expect(lata2.protein).toBe(44); // 27.5 * 1.6

    const ovos = getBase('base-ovos');
    const tresOvos = roundMacros(calculateBaseFoodMacros(ovos, 3));
    expect(tresOvos.calories).toBe(225); // 75 * 3
    expect(tresOvos.protein).toBe(20); // 6.5 * 3 = 19.5 -> 20
    expect(tresOvos.fat).toBe(16); // 5.2 * 3 = 15.6 -> 16
  });

  it('usa Cru por defeito em Arroz branco e Massa, e troca corretamente para Cozido', () => {
    const arroz = getBase('base-arroz-branco');
    const massa = getBase('base-massa');

    // Default state must be 'cru' with raw presets
    const arrozDefault = resolveBaseFoodVariant(arroz);
    expect(arrozDefault.effectiveState).toBe('cru');
    expect(arrozDefault.presets.map((p) => p.amount)).toEqual([75, 100, 125, 150]);

    const massaDefault = resolveBaseFoodVariant(massa);
    expect(massaDefault.effectiveState).toBe('cru');
    expect(massaDefault.presets.map((p) => p.amount)).toEqual([75, 100, 125, 150]);

    // Cooked variant switches presets & macros
    const arrozCozidoVar = resolveBaseFoodVariant(arroz, 'cozido');
    expect(arrozCozidoVar.effectiveState).toBe('cozido');
    expect(arrozCozidoVar.presets.map((p) => p.amount)).toEqual([150, 200, 250, 300, 350]);

    const arroz100Cru = roundMacros(calculateBaseFoodMacros(arroz, 100, 'cru'));
    const arroz100Cozido = roundMacros(calculateBaseFoodMacros(arroz, 100, 'cozido'));
    const arroz275Cozido = roundMacros(calculateBaseFoodMacros(arroz, 275, 'cozido'));

    expect(arroz100Cru.calories).toBe(356);
    expect(arroz100Cru.carbs).toBe(79);
    expect(arroz100Cozido.calories).toBe(130);
    expect(arroz100Cozido.carbs).toBe(28);
    // 275g cozido ≈ 100g cru (realistic water absorption equivalence)
    expect(Math.abs(arroz275Cozido.calories - arroz100Cru.calories)).toBeLessThanOrEqual(5);
    expect(Math.abs(arroz275Cozido.carbs - arroz100Cru.carbs)).toBeLessThanOrEqual(3);

    const massa100Cru = roundMacros(calculateBaseFoodMacros(massa, 100, 'cru'));
    const massa250Cozida = roundMacros(calculateBaseFoodMacros(massa, 250, 'cozido'));
    expect(massa100Cru.calories).toBe(355);
    expect(massa250Cozida.calories).toBe(388); // 155 * 2.5 = 387.5 -> 388
  });

  it('monta um prato com múltiplos alimentos no carrinho e soma macros, água e flag de sopa', () => {
    const frango = getBase('base-peito-frango');
    const massa = getBase('base-massa');
    const sopa = getBase('base-sopa-legumes');

    const cart = [
      createPlateCartItem(frango, 200),
      createPlateCartItem(massa, 100, 'cru'),
      createPlateCartItem(sopa, 1),
    ];

    const { totals, hasSoup } = calculatePlateCartTotals(cart);
    expect(hasSoup).toBe(true);
    // 330 + 355 + 165 = 850 kcal
    expect(totals.calories).toBe(850);
    // 62 + 12.5 + 5 = 79.5 -> 80g P
    expect(totals.protein).toBe(80);
    // 0 + 72 + 22 = 94g H
    expect(totals.carbs).toBe(94);
    // 0 + 3 + 7 = 10g Fibra
    expect(totals.fiber).toBe(10);
    expect(totals.waterMl).toBe(250);

    const built = buildMealEntryFromPlateCart(cart);
    expect(built).not.toBeNull();
    expect(built!.entry.name).toContain('Peito de frango (grelhado/cozinhado) (200g)');
    expect(built!.entry.name).toContain('Massa (100g cru)');
    expect(built!.entry.calories).toBe(850);
  });

  it('trata casos limite de quantidades 0, negativas, NaN e carrinho vazio', () => {
    const frango = getBase('base-peito-frango');
    expect(scaleMacros(frango.perBase, 'grams', 0).calories).toBe(0);
    expect(scaleMacros(frango.perBase, 'grams', -50).calories).toBe(0);
    expect(scaleMacros(frango.perBase, 'grams', Number.NaN).calories).toBe(0);
    expect(buildMealEntryFromPlateCart([])).toBeNull();
  });
});

describe('2. Batidos e Receitas Dinâmicas (Toggles ON/OFF & Imutabilidade)', () => {
  const batido = DEFAULT_RECIPES[0];

  it('calcula o Batido Hipercalórico completo com todos os ingredientes ativos', () => {
    const defaults = createDefaultRecipeSelections(batido);
    const res = calculateDynamicRecipeTotals(batido, defaults);

    expect(res.enabledCount).toBe(6);
    expect(res.disabledNames).toEqual([]);
    // Leite 300ml (141) + Aveia 60g (225) + Banana 1 (105) + Skyr 150g (94.5) + M.Amendoim 20g (120) + Clara 30g (110.1) = 795.6 -> 796 kcal
    expect(res.totals.calories).toBe(796);
    // 9.9 + 8.1 + 1.3 + 15 + 5 + 24 = 63.3 -> 63g P
    expect(res.totals.protein).toBe(63);
    // 0 + 6 + 3.1 + 0 + 1.7 + 0 = 10.8 -> 11g Fibra
    expect(res.totals.fiber).toBe(11);
  });

  it('recalcula em tempo real ao desligar Manteiga de Amendoim e Banana sem estragar a receita base', () => {
    const snapshotBefore = JSON.stringify(batido);
    const selections = createDefaultRecipeSelections(batido).map((s) => {
      if (s.ingredientId === 'ing-manteiga-amendoim' || s.ingredientId === 'ing-banana') {
        return { ...s, enabled: false };
      }
      return s;
    });

    const res = calculateDynamicRecipeTotals(batido, selections);
    expect(res.enabledCount).toBe(4);
    expect(res.disabledNames).toEqual(['Banana', 'Manteiga de amendoim']);
    // 795.6 - 105 (banana) - 120 (manteiga 20g) = 570.6 -> 571 kcal
    expect(res.totals.calories).toBe(571);
    // 63.3 - 1.3 - 5 = 57g P
    expect(res.totals.protein).toBe(57);
    // 10.8 - 3.1 - 1.7 = 6g Fibra
    expect(res.totals.fiber).toBe(6);

    const entry = buildMealEntryFromDynamicRecipe(batido, selections);
    expect(entry).not.toBeNull();
    expect(entry!.calories).toBe(571);
    expect(entry!.name).toContain('sem banana e manteiga de amendoim');

    // Original base recipe MUST remain 100% untouched for future days
    expect(JSON.stringify(batido)).toBe(snapshotBefore);
    const nextDayDefaults = createDefaultRecipeSelections(batido);
    expect(calculateDynamicRecipeTotals(batido, nextDayDefaults).totals.calories).toBe(796);
  });

  it('recalcula corretamente ao mudar quantidades via botões (ex.: Aveia 100g e Clara 45g)', () => {
    const selections = createDefaultRecipeSelections(batido).map((s) => {
      if (s.ingredientId === 'ing-aveia') return { ...s, amount: 100 }; // +40g (+150 kcal, +5.4g P)
      if (s.ingredientId === 'ing-clara-po') return { ...s, amount: 45 }; // +15g (+55.05 kcal, +12g P)
      return s;
    });

    const res = calculateDynamicRecipeTotals(batido, selections);
    // 795.6 + 150 + 55.05 = 1000.65 -> 1001 kcal
    expect(res.totals.calories).toBe(1001);
    // 63.3 + 5.4 + 12 = 80.7 -> 81g P
    expect(res.totals.protein).toBe(81);
  });

  it('bloqueia registo vazio quando todos os ingredientes estão desligados', () => {
    const allOff = createDefaultRecipeSelections(batido).map((s) => ({ ...s, enabled: false }));
    const res = calculateDynamicRecipeTotals(batido, allOff);
    expect(res.enabledCount).toBe(0);
    expect(res.totals.calories).toBe(0);
    expect(buildMealEntryFromDynamicRecipe(batido, allOff)).toBeNull();
  });
});

describe('3. Importação Rápida via JSON', () => {
  it('importa objeto único no formato exato de prato pronto', () => {
    const json = `{
      "name": "Febras de porco (3 unid.) + Arroz branco",
      "category": "prato",
      "calories": 780,
      "protein": 55,
      "carbs": 82,
      "fat": 22,
      "fiber": 2
    }`;
    const res = parseNutritionJsonImport(json);
    expect(res.errors).toEqual([]);
    expect(res.foods).toHaveLength(1);
    expect(res.baseFoods).toHaveLength(0);
    expect(res.foods[0]).toMatchObject({
      name: 'Febras de porco (3 unid.) + Arroz branco',
      category: 'principais',
      calories: 780,
      protein: 55,
      carbs: 82,
      fat: 22,
      fiber: 2,
    });
  });

  it('importa array com múltiplos pratos, lanches, comida dos pais e alimentos base', () => {
    const json = JSON.stringify([
      {
        name: 'Tosta mista em pão saloio',
        category: 'lanche',
        calories: 390,
        protein: 22,
        carbs: 42,
        fat: 14,
      },
      {
        name: 'Bacalhau à Brás da mãe',
        category: 'pais',
        calories: 820,
        protein: 45,
        carbs: 65,
        fat: 40,
      },
      {
        name: 'Salmão grelhado',
        type: 'base',
        group: 'proteinas',
        unitMode: 'grams',
        calories: 208,
        protein: 20,
        carbs: 0,
        fat: 13,
        presets: [100, 150, 200],
      },
    ]);

    const res = parseNutritionJsonImport(json);
    expect(res.errors).toEqual([]);
    expect(res.foods).toHaveLength(2);
    expect(res.baseFoods).toHaveLength(1);
    expect(res.foods[0].category).toBe('lanches');
    expect(res.foods[0].isCloseDayCandidate).toBe(true);
    expect(res.foods[1].category).toBe('pais');
    expect(res.foods[1].portionLabel).toBe('Prato Normal');
    expect(res.baseFoods[0].group).toBe('proteinas');
    expect(res.baseFoods[0].presets.map((p) => p.amount)).toEqual([100, 150, 200]);
  });

  it('limpa blocos markdown ```json ... ``` colados acidentalmente', () => {
    const fenced = '```json\n{"name":"Iogurte grego","category":"lanche","calories":180,"protein":15}\n```';
    const res = parseNutritionJsonImport(fenced);
    expect(res.errors).toEqual([]);
    expect(res.foods).toHaveLength(1);
    expect(res.foods[0].calories).toBe(180);
  });

  it('rejeita JSON vazio, inválido, array vazio, sem nome ou com valores negativos', () => {
    expect(parseNutritionJsonImport('').errors.length).toBeGreaterThan(0);
    expect(parseNutritionJsonImport('{ invalid json').errors[0]).toContain('JSON inválido');
    expect(parseNutritionJsonImport('[]').errors[0]).toContain('vazio');
    expect(parseNutritionJsonImport('{"calories":500,"protein":30}').errors[0]).toContain('"name"');
    expect(
      parseNutritionJsonImport('{"name":"Teste","calories":-100,"protein":20}').errors[0],
    ).toContain('>= 0');
    expect(parseNutritionJsonImport('{"name":"Teste"}').errors.length).toBe(2); // missing calories + protein
  });
});

describe('4. Regressão — Cálculos Core Existentes', () => {
  it('mantém cálculo de totais diários, Fecha o Dia, discos e auto-ajuste 14 dias intactos', () => {
    const today = getTodayISO();
    const log = createEmptyDailyLog(today, DEFAULT_DAY_TYPES);
    const built = buildMealEntryFromPlateCart([
      createPlateCartItem(getBase('base-peito-frango'), 200),
      createPlateCartItem(getBase('base-arroz-branco'), 100, 'cru'),
    ])!;
    log.meals.push(built.entry);
    log.extraSodiumMg = 500;
    log.waterMl = 1500;

    const totals = calculateDailyTotals(log);
    expect(totals.calories).toBe(686); // 330 + 356
    expect(totals.protein).toBe(69); // 62 + 7
    expect(totals.waterMl).toBe(1500);
    expect(totals.sodiumMg).toBeGreaterThanOrEqual(500);

    // Close the day
    const closeSug = buildCloseDaySuggestions(650, 40, DEFAULT_FOODS);
    expect(closeSug.length).toBeGreaterThanOrEqual(2);

    // Plates
    const plates = calculateBarbellPlates(82.5, 20);
    expect(plates.platesPerSide).toEqual([25, 5, 1.25]);
    expect(plates.achievableWeight).toBe(82.5);

    // Auto-adjust 14 days
    const slowLogs: Record<string, DailyLog> = {};
    for (let i = 0; i < 14; i++) {
      const d = shiftDateISO(today, -(13 - i));
      slowLogs[d] = {
        ...createEmptyDailyLog(d, DEFAULT_DAY_TYPES),
        fastingWeightKg: i < 7 ? 85.0 : 85.08,
      };
    }
    expect(calculateWeightAutoAdjust(slowLogs).suggestedDeltaKcal).toBe(150);
  });
});
