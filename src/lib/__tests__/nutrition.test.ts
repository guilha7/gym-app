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
import { APP_DATA_VERSION, normalizeAppData } from '../storage';
import {
  buildCloseDaySuggestions,
  calculateBarbellPlates,
  calculateDailyTotals,
  calculateWeightAutoAdjust,
  createEmptyDailyLog,
  getTodayISO,
  shiftDateISO,
} from '../utils';
import type { DailyLog, FoodItem } from '../../types';

const getBase = (id: string) => {
  const found = DEFAULT_BASE_FOODS.find((f) => f.id === id);
  if (!found) throw new Error(`Base food not found: ${id}`);
  return found;
};

describe('1. Alimentos Modulares, Variantes e Revisão Nutricional', () => {
  it('calcula Tortitas de milho (base-tortitas-milho) em 35g, 100g e 130g (pacote inteiro)', () => {
    const tortitas = getBase('base-tortitas-milho');
    expect(tortitas.presets.map((p) => p.amount)).toEqual([35, 65, 100, 130]);

    const m35 = roundMacros(calculateBaseFoodMacros(tortitas, 35));
    expect(m35.calories).toBe(132); // 378 * 0.35 = 132.3
    expect(m35.protein).toBe(3); // 7.2 * 0.35 = 2.52 -> 3
    expect(m35.carbs).toBe(29); // 84 * 0.35 = 29.4 -> 29

    const m100 = roundMacros(calculateBaseFoodMacros(tortitas, 100));
    expect(m100.calories).toBe(378);
    expect(m100.protein).toBe(7); // 7.2 -> 7
    expect(m100.carbs).toBe(84);
    expect(m100.fat).toBe(1); // 0.9 -> 1
    expect(m100.fiber).toBe(3); // 2.7 -> 3

    const m130 = roundMacros(calculateBaseFoodMacros(tortitas, 130));
    expect(m130.calories).toBe(491); // 378 * 1.3 = 491.4 -> 491
    expect(m130.carbs).toBe(109); // 84 * 1.3 = 109.2 -> 109
    expect(m130.protein).toBe(9); // 7.2 * 1.3 = 9.36 -> 9
    expect(m130.fat).toBe(1); // 0.9 * 1.3 = 1.17 -> 1
    expect(m130.fiber).toBe(4); // 2.7 * 1.3 = 3.51 -> 4
  });

  it('suporta toggle Cozinhado (defeito) vs. Cru em Peito de frango e Febras de porco', () => {
    const frango = getBase('base-peito-frango');
    const febras = getBase('base-febras-porco');

    // Defaults must be 'cozinhado'
    const frangoDef = resolveBaseFoodVariant(frango);
    expect(frangoDef.effectiveState).toBe('cozinhado');
    expect(frangoDef.stateLabel).toBe('Cozinhado');
    expect(frangoDef.presets.map((p) => p.amount)).toEqual([100, 150, 200, 250, 300]);

    const frangoCruVar = resolveBaseFoodVariant(frango, 'cru');
    expect(frangoCruVar.effectiveState).toBe('cru');
    expect(frangoCruVar.stateLabel).toBe('Cru');
    expect(frangoCruVar.presets.map((p) => p.amount)).toEqual([120, 160, 200, 250, 300]);

    // 200g cozinhado vs 200g cru
    const frango200Coz = roundMacros(calculateBaseFoodMacros(frango, 200, 'cozinhado'));
    expect(frango200Coz.calories).toBe(330);
    expect(frango200Coz.protein).toBe(62);
    expect(frango200Coz.fat).toBe(7);

    const frango200Cru = roundMacros(calculateBaseFoodMacros(frango, 200, 'cru'));
    expect(frango200Cru.calories).toBe(224); // 112 * 2
    expect(frango200Cru.protein).toBe(45); // 22.5 * 2
    expect(frango200Cru.fat).toBe(4); // 2.0 * 2

    // Febras de porco
    expect(resolveBaseFoodVariant(febras).effectiveState).toBe('cozinhado');
    const febras200Coz = roundMacros(calculateBaseFoodMacros(febras, 200, 'cozinhado'));
    expect(febras200Coz.calories).toBe(344); // 172 * 2
    expect(febras200Coz.protein).toBe(56); // 28 * 2

    const febras200Cru = roundMacros(calculateBaseFoodMacros(febras, 200, 'cru'));
    expect(febras200Cru.calories).toBe(260); // 130 * 2
    expect(febras200Cru.protein).toBe(43); // 21.5 * 2
    expect(febras200Cru.fat).toBe(9); // 4.5 * 2
  });

  it('suporta toggle Ao natural (defeito) vs. Em azeite/óleo em Atum (80g e 160g)', () => {
    const atum = getBase('base-atum-lata');

    const defVar = resolveBaseFoodVariant(atum);
    expect(defVar.effectiveState).toBe('natural');
    expect(defVar.stateLabel).toBe('Ao natural');
    expect(defVar.presets.map((p) => p.amount)).toEqual([80, 160]);

    const azeiteVar = resolveBaseFoodVariant(atum, 'azeite');
    expect(azeiteVar.effectiveState).toBe('azeite');
    expect(azeiteVar.stateLabel).toBe('Em azeite/óleo');

    // Ao natural: 108 kcal, 25g P, 0.8g G / 100g
    const nat1 = roundMacros(calculateBaseFoodMacros(atum, 80, 'natural'));
    expect(nat1.calories).toBe(86); // 108 * 0.8 = 86.4
    expect(nat1.protein).toBe(20); // 25 * 0.8 = 20
    expect(nat1.fat).toBe(1); // 0.8 * 0.8 = 0.64 -> 1

    const nat2 = roundMacros(calculateBaseFoodMacros(atum, 160, 'natural'));
    expect(nat2.calories).toBe(173); // 108 * 1.6 = 172.8
    expect(nat2.protein).toBe(40); // 25 * 1.6 = 40

    // Em azeite/óleo: 195 kcal, 24.5g P, 10.5g G / 100g
    const az1 = roundMacros(calculateBaseFoodMacros(atum, 80, 'azeite'));
    expect(az1.calories).toBe(156); // 195 * 0.8 = 156
    expect(az1.protein).toBe(20); // 24.5 * 0.8 = 19.6 -> 20
    expect(az1.fat).toBe(8); // 10.5 * 0.8 = 8.4 -> 8

    const az2 = roundMacros(calculateBaseFoodMacros(atum, 160, 'azeite'));
    expect(az2.calories).toBe(312); // 195 * 1.6 = 312
    expect(az2.protein).toBe(39); // 24.5 * 1.6 = 39.2 -> 39
    expect(az2.fat).toBe(17); // 10.5 * 1.6 = 16.8 -> 17
  });

  it('inclui os novos itens corrigidos em defaultFoods e defaultBaseFoods (pacote tortitas, pão padaria, leite)', () => {
    const meioPacote = DEFAULT_FOODS.find((f) => f.id === 'food-bolachas-milho-meio-pacote');
    expect(meioPacote).toMatchObject({
      name: 'Meio pacote de tortitas de milho (65 g)',
      calories: 246,
      protein: 5,
      carbs: 55,
      fat: 1,
      fiber: 2,
      isCloseDayCandidate: true,
    });

    const pacote = DEFAULT_FOODS.find((f) => f.id === 'food-bolachas-milho-pacote');
    expect(pacote).toMatchObject({
      name: 'Pacote inteiro de tortitas de milho (130 g)',
      calories: 491,
      protein: 9,
      carbs: 109,
      fat: 1,
      fiber: 4,
      isCloseDayCandidate: true,
    });

    const paoPadariaFood = DEFAULT_FOODS.find((f) => f.id === 'food-pao-trigo-padaria');
    expect(paoPadariaFood).toMatchObject({
      calories: 160,
      protein: 5,
      carbs: 32,
      fat: 1,
      fiber: 2,
    });

    const paoPadariaBase = getBase('base-pao-padaria');
    expect(roundMacros(calculateBaseFoodMacros(paoPadariaBase, 2)).calories).toBe(320);

    expect(getBase('base-leite').name).toBe('Leite meio-gordo');
    expect(getBase('base-pao-forma').name).toBe('Pão de forma (fatia normal ~26 g)');
  });

  it('calcula ovos inteiros por unidade (1 a 5) e mantém Cru por defeito em Arroz branco e Massa', () => {
    const ovos = getBase('base-ovos');
    const tresOvos = roundMacros(calculateBaseFoodMacros(ovos, 3));
    expect(tresOvos.calories).toBe(225);
    expect(tresOvos.protein).toBe(20);
    expect(tresOvos.fat).toBe(16);

    const arroz = getBase('base-arroz-branco');
    const massa = getBase('base-massa');

    expect(resolveBaseFoodVariant(arroz).effectiveState).toBe('cru');
    expect(resolveBaseFoodVariant(massa).effectiveState).toBe('cru');
    expect(resolveBaseFoodVariant(arroz, 'cozido').presets.map((p) => p.amount)).toEqual([
      150, 200, 250, 300, 350,
    ]);

    const arroz100Cru = roundMacros(calculateBaseFoodMacros(arroz, 100, 'cru'));
    const arroz275Cozido = roundMacros(calculateBaseFoodMacros(arroz, 275, 'cozido'));
    expect(Math.abs(arroz275Cozido.calories - arroz100Cru.calories)).toBeLessThanOrEqual(5);
  });

  it('monta um prato com múltiplos alimentos no carrinho e soma macros, água e flag de sopa', () => {
    const frango = getBase('base-peito-frango');
    const massa = getBase('base-massa');
    const sopa = getBase('base-sopa-legumes');

    const cart = [
      createPlateCartItem(frango, 200, 'cozinhado'),
      createPlateCartItem(massa, 100, 'cru'),
      createPlateCartItem(sopa, 1),
    ];

    const { totals, hasSoup } = calculatePlateCartTotals(cart);
    expect(hasSoup).toBe(true);
    expect(totals.calories).toBe(850);
    expect(totals.protein).toBe(80);
    expect(totals.carbs).toBe(94);
    expect(totals.fiber).toBe(10);
    expect(totals.waterMl).toBe(250);

    const built = buildMealEntryFromPlateCart(cart);
    expect(built).not.toBeNull();
    expect(built!.entry.name).toContain('Peito de frango (200g cozinhado)');
    expect(built!.entry.name).toContain('Massa (100g cru)');
    expect(built!.entry.calories).toBe(850);
  });

  it('monta prato peça a peça (1 perna + 2 asas + 1 salsicha fresca + 300g arroz cozido) e extras', () => {
    const perna = getBase('base-perna-frango');
    const asa = getBase('base-asa-frango');
    const salsicha = getBase('base-salsicha-fresca');
    const arroz = getBase('base-arroz-branco');

    const cart = [
      createPlateCartItem(perna, 1),
      createPlateCartItem(asa, 2),
      createPlateCartItem(salsicha, 1),
      createPlateCartItem(arroz, 300, 'cozido'),
    ];

    const { totals } = calculatePlateCartTotals(cart);
    // 165 + (85*2) + 150 + (130*3) = 875 kcal
    expect(totals.calories).toBe(875);
    // 21 + 18 + 8.5 + 8.1 = 55.6 -> 56g P
    expect(totals.protein).toBe(56);
    // 0 + 0 + 1 + 84.6 = 85.6 -> 86g H
    expect(totals.carbs).toBe(86);
    // 9 + 11 + 12 + 0.9 = 32.9 -> 33g G
    expect(totals.fat).toBe(33);

    // Quick checks on carne assada, baguete e recheios individuais
    const carne75 = roundMacros(calculateBaseFoodMacros(getBase('base-carne-assada'), 75));
    expect(carne75.calories).toBe(139); // 185 * 0.75 = 138.75
    expect(carne75.protein).toBe(21); // 28 * 0.75 = 21

    const baguete1 = roundMacros(calculateBaseFoodMacros(getBase('base-baguete'), 1));
    expect(baguete1.calories).toBe(145);
    expect(baguete1.carbs).toBe(29);

    const fiambre2 = roundMacros(calculateBaseFoodMacros(getBase('base-fiambre-fatia'), 2));
    expect(fiambre2.calories).toBe(44);
    expect(fiambre2.protein).toBe(8); // 7.6 -> 8

    const manteiga1 = roundMacros(calculateBaseFoodMacros(getBase('base-manteiga'), 1));
    expect(manteiga1.calories).toBe(74);
    expect(manteiga1.fat).toBe(8); // 8.2 -> 8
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

  it('calcula o Batido Hipercalórico completo com todos os ingredientes ativos (incluindo Leite meio-gordo)', () => {
    expect(batido.ingredients[0].name).toBe('Leite meio-gordo');
    const defaults = createDefaultRecipeSelections(batido);
    const res = calculateDynamicRecipeTotals(batido, defaults);

    expect(res.enabledCount).toBe(6);
    expect(res.disabledNames).toEqual([]);
    expect(res.totals.calories).toBe(796);
    expect(res.totals.protein).toBe(63);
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
    expect(res.totals.calories).toBe(571);
    expect(res.totals.protein).toBe(57);
    expect(res.totals.fiber).toBe(6);

    const entry = buildMealEntryFromDynamicRecipe(batido, selections);
    expect(entry).not.toBeNull();
    expect(entry!.calories).toBe(571);
    expect(entry!.name).toContain('sem banana e manteiga de amendoim');

    expect(JSON.stringify(batido)).toBe(snapshotBefore);
    const nextDayDefaults = createDefaultRecipeSelections(batido);
    expect(calculateDynamicRecipeTotals(batido, nextDayDefaults).totals.calories).toBe(796);
  });

  it('recalcula corretamente ao mudar quantidades e bloqueia registo vazio', () => {
    const selections = createDefaultRecipeSelections(batido).map((s) => {
      if (s.ingredientId === 'ing-aveia') return { ...s, amount: 100 };
      if (s.ingredientId === 'ing-clara-po') return { ...s, amount: 45 };
      return s;
    });

    const res = calculateDynamicRecipeTotals(batido, selections);
    expect(res.totals.calories).toBe(1001);
    expect(res.totals.protein).toBe(81);

    const allOff = createDefaultRecipeSelections(batido).map((s) => ({ ...s, enabled: false }));
    expect(buildMealEntryFromDynamicRecipe(batido, allOff)).toBeNull();
  });

  it('Montar Sandes (recipe-sandes): troca de pão, liga recheios, resume nome e bloqueia tudo OFF', () => {
    const sandes = DEFAULT_RECIPES.find((r) => r.id === 'recipe-sandes');
    expect(sandes).toBeDefined();
    if (!sandes) return;

    const snapshotBefore = JSON.stringify(sandes);

    // Default: apenas Pão de trigo da padaria (1 unid.) está ON
    const defaults = createDefaultRecipeSelections(sandes);
    const defaultRes = calculateDynamicRecipeTotals(sandes, defaults);
    expect(defaultRes.enabledCount).toBe(1);
    expect(defaultRes.totals.calories).toBe(160);
    expect(defaultRes.totals.protein).toBe(5);

    // Cenário A: desligar pão da padaria, ligar baguete (1 pedaço) + carne assada (75g)
    const bagueteCarneSel = defaults.map((s) => {
      if (s.ingredientId === 'ing-sandes-pao-padaria') return { ...s, enabled: false };
      if (s.ingredientId === 'ing-sandes-baguete') return { ...s, enabled: true, amount: 1 };
      if (s.ingredientId === 'ing-sandes-carne-assada') return { ...s, enabled: true, amount: 75 };
      return s;
    });

    const resA = calculateDynamicRecipeTotals(sandes, bagueteCarneSel);
    expect(resA.enabledCount).toBe(2);
    // 145 + 138.75 = 283.75 -> 284 kcal
    expect(resA.totals.calories).toBe(284);
    // 5 + 21 = 26g P
    expect(resA.totals.protein).toBe(26);
    expect(resA.totals.carbs).toBe(29);
    // 1 + 6 = 7g G
    expect(resA.totals.fat).toBe(7);

    const entryA = buildMealEntryFromDynamicRecipe(sandes, bagueteCarneSel);
    expect(entryA).not.toBeNull();
    expect(entryA!.name).toBe('Sandes: Pedaço de baguete + Carne assada fatiada');
    expect(entryA!.calories).toBe(284);

    // Cenário B: pão da padaria (1) + queijo (2 fatias) + chouriço (1 porção)
    const queijoChouricoSel = defaults.map((s) => {
      if (s.ingredientId === 'ing-sandes-queijo') return { ...s, enabled: true, amount: 2 };
      if (s.ingredientId === 'ing-sandes-chourico') return { ...s, enabled: true, amount: 1 };
      return s;
    });

    const resB = calculateDynamicRecipeTotals(sandes, queijoChouricoSel);
    // 160 + (65*2) + 75 = 365 kcal
    expect(resB.totals.calories).toBe(365);
    // 5 + 10 + 4.5 = 19.5 -> 20g P
    expect(resB.totals.protein).toBe(20);
    // 32 + 0 + 0.5 = 32.5 -> 33g H
    expect(resB.totals.carbs).toBe(33);
    // 1 + 10 + 6 = 17g G
    expect(resB.totals.fat).toBe(17);

    const entryB = buildMealEntryFromDynamicRecipe(sandes, queijoChouricoSel);
    expect(entryB!.name).toBe(
      'Sandes: Pão de trigo da padaria + Queijo flamengo fatiado + Chouriço / Paio fatiado',
    );

    // Bloqueia quando tudo está OFF e não altera receita base
    const allOff = defaults.map((s) => ({ ...s, enabled: false }));
    expect(calculateDynamicRecipeTotals(sandes, allOff).totals.calories).toBe(0);
    expect(buildMealEntryFromDynamicRecipe(sandes, allOff)).toBeNull();
    expect(JSON.stringify(sandes)).toBe(snapshotBefore);
  });
});

describe('3. Migração Segura localStorage / Supabase (v1 → v2)', () => {
  it('atualiza itens padrão e adiciona novos sem apagar alimentos personalizados nem histórico', () => {
    const customFood: FoodItem = {
      id: 'food-custom-json-1',
      name: 'Bife de peru com batata doce (meu JSON)',
      category: 'principais',
      portionLabel: '1 prato',
      calories: 710,
      protein: 56,
      carbs: 80,
      fat: 14,
      fiber: 6,
      sodiumMg: 320,
      potassiumMg: 800,
      magnesiumMg: 85,
    };

    const legacyV1Data = {
      version: 1,
      foods: [
        {
          id: 'food-bolachas-milho',
          name: 'Pacote de bolachas de milho simples',
          category: 'lanches' as const,
          portionLabel: '1 pacote (~35 g)',
          calories: 135,
          protein: 3,
          carbs: 28,
          fat: 1,
          fiber: 2,
          sodiumMg: 140,
          potassiumMg: 90,
          magnesiumMg: 25,
        },
        customFood,
      ],
      baseFoods: [
        {
          id: 'base-peito-frango',
          name: 'Peito de frango (grelhado/cozinhado)',
          group: 'proteinas' as const,
          unitMode: 'grams' as const,
          unitLabel: 'g',
          perBase: {
            calories: 165,
            protein: 31,
            carbs: 0,
            fat: 3.6,
            fiber: 0,
            sodiumMg: 74,
            potassiumMg: 256,
            magnesiumMg: 29,
          },
          presets: [{ label: '100g', amount: 100 }],
        },
        {
          id: 'base-atum-lata',
          name: 'Atum (lata escorrida)',
          group: 'proteinas' as const,
          unitMode: 'grams' as const,
          unitLabel: 'g',
          perBase: {
            calories: 148,
            protein: 27.5,
            carbs: 0,
            fat: 4,
            fiber: 0,
            sodiumMg: 380,
            potassiumMg: 260,
            magnesiumMg: 30,
          },
          presets: [{ label: '1 lata (80g)', amount: 80 }],
        },
        {
          id: 'base-custom-salmao',
          name: 'Salmão grelhado (meu JSON)',
          group: 'proteinas' as const,
          unitMode: 'grams' as const,
          unitLabel: 'g',
          perBase: {
            calories: 208,
            protein: 20,
            carbs: 0,
            fat: 13,
            fiber: 0,
            sodiumMg: 50,
            potassiumMg: 360,
            magnesiumMg: 27,
          },
          presets: [{ label: '150g', amount: 150 }],
        },
      ],
      dailyLogs: {
        '2026-12-20': {
          ...createEmptyDailyLog('2026-12-20', DEFAULT_DAY_TYPES),
          waterMl: 3500,
          meals: [
            {
              id: 'meal-existing',
              name: 'Refeição antiga guardada',
              multiplier: 1,
              calories: 700,
              protein: 50,
              carbs: 90,
              fat: 15,
              fiber: 4,
              sodiumMg: 400,
              potassiumMg: 600,
              magnesiumMg: 70,
              timestamp: '13:00',
            },
          ],
        },
      },
    };

    const migrated = normalizeAppData(legacyV1Data);

    expect(migrated.version).toBe(APP_DATA_VERSION);
    // Updated built-in food
    expect(migrated.foods.find((f) => f.id === 'food-bolachas-milho')?.name).toBe(
      'Bolachas de milho simples (4–5 unid. / ~35 g)',
    );
    // New built-in foods automatically added
    expect(migrated.foods.some((f) => f.id === 'food-bolachas-milho-meio-pacote')).toBe(true);
    expect(migrated.foods.some((f) => f.id === 'food-bolachas-milho-pacote')).toBe(true);
    expect(migrated.foods.some((f) => f.id === 'food-pao-trigo-padaria')).toBe(true);
    // Custom food preserved
    expect(migrated.foods.some((f) => f.id === 'food-custom-json-1')).toBe(true);

    // Upgraded base foods now have toggles
    const frango = migrated.baseFoods.find((b) => b.id === 'base-peito-frango');
    expect(frango?.states?.cozinhado).toBeDefined();
    expect(frango?.states?.cru).toBeDefined();

    const atum = migrated.baseFoods.find((b) => b.id === 'base-atum-lata');
    expect(atum?.states?.natural).toBeDefined();
    expect(atum?.states?.azeite).toBeDefined();

    // New v2 & v3 base foods added + custom base food preserved
    expect(migrated.baseFoods.some((b) => b.id === 'base-tortitas-milho')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-pao-padaria')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-perna-frango')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-asa-frango')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-salsicha-fresca')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-carne-assada')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-baguete')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-queijo-fatia')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-fiambre-fatia')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-chourico')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-manteiga')).toBe(true);
    expect(migrated.baseFoods.some((b) => b.id === 'base-custom-salmao')).toBe(true);

    // New v3 dynamic recipe automatically added
    expect(migrated.recipes.some((r) => r.id === 'recipe-sandes')).toBe(true);

    // Existing meal history 100% untouched
    expect(migrated.dailyLogs['2026-12-20'].meals).toHaveLength(1);
    expect(migrated.dailyLogs['2026-12-20'].meals[0].name).toBe('Refeição antiga guardada');
  });

  it('respeita edições futuras do utilizador depois de já estar em v3 e migra v2 → v3', () => {
    const fromV2 = normalizeAppData({
      version: 2,
      baseFoods: DEFAULT_BASE_FOODS.filter((b) => b.id !== 'base-perna-frango'),
      recipes: DEFAULT_RECIPES.filter((r) => r.id !== 'recipe-sandes'),
    });
    expect(fromV2.version).toBe(3);
    expect(fromV2.baseFoods.some((b) => b.id === 'base-perna-frango')).toBe(true);
    expect(fromV2.recipes.some((r) => r.id === 'recipe-sandes')).toBe(true);

    const editedV3 = normalizeAppData({
      version: 3,
      foods: [
        {
          ...DEFAULT_FOODS.find((f) => f.id === 'food-bolachas-milho')!,
          calories: 142,
        },
      ],
    });
    expect(editedV3.foods[0].calories).toBe(142);
  });
});

describe('4. Importação Rápida via JSON & Regressão Core', () => {
  it('importa objeto único, array misto, limpa markdown fences e rejeita inválidos', () => {
    const single = parseNutritionJsonImport(`{
      "name": "Febras de porco (3 unid.) + Arroz branco",
      "category": "prato",
      "calories": 780,
      "protein": 55,
      "carbs": 82,
      "fat": 22,
      "fiber": 2
    }`);
    expect(single.errors).toEqual([]);
    expect(single.foods[0]).toMatchObject({
      name: 'Febras de porco (3 unid.) + Arroz branco',
      category: 'principais',
      calories: 780,
      protein: 55,
    });

    const fenced = parseNutritionJsonImport(
      '```json\n{"name":"Iogurte grego","category":"lanche","calories":180,"protein":15}\n```',
    );
    expect(fenced.errors).toEqual([]);
    expect(fenced.foods[0].category).toBe('lanches');

    expect(parseNutritionJsonImport('{ invalid').errors.length).toBeGreaterThan(0);
    expect(
      parseNutritionJsonImport('{"name":"X","calories":-10,"protein":5}').errors.length,
    ).toBeGreaterThan(0);
  });

  it('mantém totais diários, Fecha o Dia, discos e auto-ajuste 14 dias intactos', () => {
    const today = getTodayISO();
    const log = createEmptyDailyLog(today, DEFAULT_DAY_TYPES);
    const built = buildMealEntryFromPlateCart([
      createPlateCartItem(getBase('base-peito-frango'), 200, 'cozinhado'),
      createPlateCartItem(getBase('base-arroz-branco'), 100, 'cru'),
    ])!;
    log.meals.push(built.entry);
    log.extraSodiumMg = 500;
    log.waterMl = 1500;

    const totals = calculateDailyTotals(log);
    expect(totals.calories).toBe(686);
    expect(totals.protein).toBe(69);
    expect(totals.waterMl).toBe(1500);

    expect(buildCloseDaySuggestions(650, 40, DEFAULT_FOODS).length).toBeGreaterThanOrEqual(2);
    expect(calculateBarbellPlates(82.5, 20).platesPerSide).toEqual([25, 5, 1.25]);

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
