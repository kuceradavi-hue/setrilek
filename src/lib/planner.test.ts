import { describe, expect, it } from 'vitest';
import { migrateLegacyDeals, sanitizeStoredProfile } from '../App';
import kupiDealsRaw from '../data/kupiDeals.json';
import { NUTRITION_DB } from '../data/nutritionDb';
import { RECIPES } from '../data/recipes';
import { SEED_DEALS, enrichLiveDeal, matchDealIngredientKey } from '../data/seedDeals';
import type { Deal, UserProfile } from '../types';
import { DIET_CONFIG, QUICK_BLACKLIST, isBlacklisted, matchIngredient } from './blacklist';
import {
  buildDealIndex,
  generateMealPlan,
  getPackagedSnap,
  isRecipeAllowed,
  materializeMeal,
  recipeCostMetrics,
  recipeNutrition,
  recipeToPlannedMeal,
  swapMeal,
  validatePlan,
} from './planner';
import { rankSingleStores } from './storeOptimizer';
import { DEFAULT_PROFILE, GOAL_PRESETS } from './presets';
import {
  addCheckedLeftoversToStock,
  buildShoppingList,
  computeRolloverHomeStock,
  formatGramsHuman,
  formatUnitLabelCs,
  generateCheapestMealPlan,
  groupShoppingByStoreAndDepartment,
} from './shopping';
import { buildPlanPdfHtml, buildShoppingPdfHtml } from './pdfExport';
import { safeParseStoredValue } from '../hooks/useLocalStorage';

const base: UserProfile = { ...DEFAULT_PROFILE, days: 7 };

describe('blacklist', () => {
  it('laktóza vyloučí mléčné suroviny včetně pesta', () => {
    for (const k of ['tvaroh', 'skyr', 'mleko', 'maslo', 'pesto', 'eidam']) {
      expect(isBlacklisted(NUTRITION_DB[k], ['laktóza'])).toBe(true);
    }
    expect(isBlacklisted(NUTRITION_DB.kureci_prsa, ['laktóza'])).toBe(false);
  });

  it('funguje bez diakritiky a s volným textem', () => {
    expect(isBlacklisted(NUTRITION_DB.veprova_panenka, ['veprove maso'])).toBe(true);
    expect(isBlacklisted(NUTRITION_DB.veprova_krkovice, ['vepřové'])).toBe(true);
    expect(isBlacklisted(NUTRITION_DB.brokolice, ['Brokolice'])).toBe(true);
    expect(isBlacklisted(NUTRITION_DB.krevety, ['mořské plody'])).toBe(true);
    expect(isBlacklisted(NUTRITION_DB.zampiony, ['houby'])).toBe(true);
    expect(isBlacklisted(NUTRITION_DB.kureci_prsa, ['kuřecí'])).toBe(true);
    expect(isBlacklisted(NUTRITION_DB.losos, ['mořské plody'])).toBe(false);
  });

  it('páruje názvy z letáků se surovinami', () => {
    expect(matchIngredient('Kuřecí stehna bez kosti 600 g')?.key).toBe('kureci_stehna');
    expect(matchIngredient('Kuřecí prsní řízky')?.key).toBe('kureci_prsa');
    expect(matchIngredient('Tvaroh odtučněný 250g')?.key).toBe('tvaroh_light');
    expect(matchIngredient('Prací gel')).toBeUndefined();
  });
});

describe('generátor jídelníčku', () => {
  const profiles: [string, Partial<UserProfile>][] = [
    ['1800 kcal / 1 jídlo denně', { dailyKcal: 1800, mealsPerDay: 1 }],
    ['2000 kcal / 2 jídla denně', { dailyKcal: 2000, mealsPerDay: 2 }],
    ['2000 kcal / 3 jídla / hubnutí', { dailyKcal: 2000, mealsPerDay: 3, goal: 'loss', macros: GOAL_PRESETS.loss.macros }],
    ['2500 kcal / 4 jídla', { dailyKcal: 2500, mealsPerDay: 4 }],
    ['3000 kcal / 5 jídel / high-protein', { dailyKcal: 3000, mealsPerDay: 5, goal: 'gain', macros: GOAL_PRESETS.gain.macros }],
    ['1800 kcal / 5 jídel', { dailyKcal: 1800, mealsPerDay: 5 }],
  ];

  for (const [label, patch] of profiles) {
    it(`drží kcal v toleranci ±10 % (ideálně ±5 %) – ${label}`, () => {
      for (let seed = 1; seed <= 20; seed++) {
        const plan = generateMealPlan({ ...base, ...patch }, SEED_DEALS, { seed });
        expect(plan.days).toHaveLength(7);
        for (const d of plan.days) {
          const dev = Math.abs(d.totals.kcal - plan.targets.kcal) / plan.targets.kcal;
          expect(
            dev,
            `${label} seed=${seed} day=${d.day} kcal=${d.totals.kcal} (${d.meals.map((m) => `${m.recipeId}:${m.nutrition.kcal}`).join(', ')})`,
          ).toBeLessThanOrEqual(0.05);
          expect(d.meals).toHaveLength(patch.mealsPerDay ?? base.mealsPerDay);
        }
        expect(plan.issues.filter((i) => i.level === 'error')).toEqual([]);
      }
    });
  }

  it('high-protein: bílkoviny alespoň 90 % cíle', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const plan = generateMealPlan({ ...base, dailyKcal: 2500, goal: 'gain', macros: GOAL_PRESETS.gain.macros }, SEED_DEALS, { seed });
      for (const d of plan.days) expect(d.totals.protein).toBeGreaterThanOrEqual(plan.targets.protein * 0.9);
    }
  });

  it('NIKDY nepoužije surovinu z blacklistu (všechny rychlé volby najednou)', () => {
    const blacklist = [...QUICK_BLACKLIST.filter((t) => t !== 'vejce' && t !== 'ryby')];
    for (let seed = 1; seed <= 30; seed++) {
      const plan = generateMealPlan({ ...base, blacklist }, SEED_DEALS, { seed });
      for (const d of plan.days) for (const m of d.meals) for (const i of m.ingredients) {
        expect(isBlacklisted(NUTRITION_DB[i.key], blacklist), `${m.name}: ${i.name}`).toBe(false);
      }
    }
  });

  it('respektuje vybrané supermarkety (např. pouze Lidl)', () => {
    const plan = generateMealPlan({ ...base, stores: ['Lidl'] }, SEED_DEALS, { seed: 12 });
    for (const d of plan.days) {
      for (const m of d.meals) {
        for (const i of m.ingredients) {
          if (i.deal) {
            expect(i.deal.store).toBe('Lidl');
          }
        }
      }
    }
  });

  it('vegetariánský režim nikdy neobsahuje maso ani ryby', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const plan = generateMealPlan({ ...base, diet: 'vegetarian' }, SEED_DEALS, { seed });
      for (const d of plan.days) {
        for (const m of d.meals) {
          for (const i of m.ingredients) {
            const ing = NUTRITION_DB[i.key];
            expect(ing.shopCategory).not.toBe('maso');
            expect(ing.shopCategory).not.toBe('ryby');
          }
        }
      }
    }
  });

  it('veganský režim neobsahuje živočišné produkty (maso, ryby, vejce, laktózu, med)', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const plan = generateMealPlan({ ...base, diet: 'vegan' }, SEED_DEALS, { seed });
      for (const d of plan.days) {
        for (const m of d.meals) {
          for (const i of m.ingredients) {
            const ing = NUTRITION_DB[i.key];
            expect(ing.shopCategory).not.toBe('maso');
            expect(ing.shopCategory).not.toBe('ryby');
            expect(ing.shopCategory).not.toBe('vejce');
            expect(ing.shopCategory).not.toBe('mlecne');
            expect(ing.key).not.toBe('med');
          }
        }
      }
    }
  });

  it('upřednostňuje akční suroviny', () => {
    const plan = generateMealPlan(base, SEED_DEALS, { seed: 42 });
    const ings = plan.days.flatMap((d) => d.meals.flatMap((m) => m.ingredients));
    const saleCost = ings.filter((i) => i.deal).reduce((s, i) => s + i.cost, 0);
    const total = ings.reduce((s, i) => s + i.cost, 0);
    expect(saleCost / total).toBeGreaterThan(0.5);
  });

  it('nahlásí chybu, když blacklist vyloučí všechny recepty slotu', () => {
    const allowedSnacks = RECIPES.filter((r) => r.type === 'snack');
    expect(allowedSnacks.length).toBeGreaterThan(0);
    const plan = generateMealPlan({ ...base, days: 1, blacklist: ['laktóza', 'lepek', 'ořechy', 'vejce', 'banán', 'jablko', 'cizrna', 'tuňák', 'skyr'] }, SEED_DEALS, { seed: 1 });
    expect(plan.issues.some((i) => i.kind === 'slot')).toBe(true);
  });

  it('všechny recepty mají rozumné nutriční hodnoty', () => {
    for (const r of RECIPES) {
      const n = recipeNutrition(r);
      expect(n.kcal, r.name).toBeGreaterThan(100);
      expect(isRecipeAllowed(r, [])).toBe(true);
    }
  });

  it('nové veganské a vegetariánské recepty splňují dietní filtry, bez duplicit a s přesným makrozákladem', () => {
    const ids = RECIPES.map((r) => r.id);
    const names = RECIPES.map((r) => r.name);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);

    const veganIds = [
      'b-vegan-pb-oatmeal',
      'b-vegan-tofu-chives-bread',
      'm-vegan-chilli-sin-carne',
      'm-vegan-smoked-tofu-noodles',
      'm-vegan-chickpea-paprikas',
    ];
    const vegIds = [
      'b-veg-tvaroh-pancakes-berries',
      'm-veg-pasta-sundried-cottage',
      'm-veg-zucchini-fritters-mash',
      'm-veg-baked-bean-quesadilla',
      'm-veg-baked-potato-broccoli',
    ];

    for (const id of veganIds) {
      const r = RECIPES.find((x) => x.id === id)!;
      expect(r, id).toBeDefined();
      expect(isRecipeAllowed(r, DIET_CONFIG.vegan.exclusions), r.name).toBe(true);
      expect(isRecipeAllowed(r, DIET_CONFIG.vegetarian.exclusions), r.name).toBe(true);
      expect(isRecipeAllowed(r, DIET_CONFIG.omnivore.exclusions), r.name).toBe(true);
      const n = recipeNutrition(r);
      expect(n.protein, r.name).toBeGreaterThanOrEqual(22);
      expect(n.protein, r.name).toBeLessThanOrEqual(32);
      if (r.type === 'breakfast') {
        expect(n.kcal, r.name).toBeGreaterThanOrEqual(450);
        expect(n.kcal, r.name).toBeLessThanOrEqual(520);
      } else {
        expect(n.kcal, r.name).toBeGreaterThanOrEqual(550);
        expect(n.kcal, r.name).toBeLessThanOrEqual(650);
      }
    }

    for (const id of vegIds) {
      const r = RECIPES.find((x) => x.id === id)!;
      expect(r, id).toBeDefined();
      expect(isRecipeAllowed(r, DIET_CONFIG.vegan.exclusions), r.name).toBe(false);
      expect(isRecipeAllowed(r, DIET_CONFIG.vegetarian.exclusions), r.name).toBe(true);
      expect(isRecipeAllowed(r, DIET_CONFIG.omnivore.exclusions), r.name).toBe(true);
      const n = recipeNutrition(r);
      expect(n.protein, r.name).toBeGreaterThanOrEqual(22);
      expect(n.protein, r.name).toBeLessThanOrEqual(32);
      if (r.type === 'breakfast') {
        expect(n.kcal, r.name).toBeGreaterThanOrEqual(450);
        expect(n.kcal, r.name).toBeLessThanOrEqual(520);
      } else {
        expect(n.kcal, r.name).toBeGreaterThanOrEqual(550);
        expect(n.kcal, r.name).toBeLessThanOrEqual(650);
      }
    }
  });
});

describe('nákupní seznam & prompt', () => {
  it('počítá celkovou cenu a cenu na osobu/den', () => {
    const plan = generateMealPlan({ ...base, days: 3 }, SEED_DEALS, { seed: 7 });
    const s1 = buildShoppingList(plan, 1);
    const s2 = buildShoppingList(plan, 2);
    expect(s1.total).toBeGreaterThan(0);
    expect(s2.total).toBeGreaterThan(s1.total);
    expect(s1.perPersonPerDay).toBeCloseTo(s2.perPersonPerDay, 5);
    expect(s1.perPersonPerDay).toBeGreaterThan(30);
    expect(s1.perPersonPerDay).toBeLessThan(400);
  });

  it('PILÍŘ 2: Cook Once, Eat Twice zkopíruje oběd na následující sudý den', () => {
    const plan = generateMealPlan({ ...base, days: 2, cookOnceEatTwice: true }, SEED_DEALS, { seed: 123 });
    const day1Lunch = plan.days[0].meals.find((m) => m.slot === 'lunch');
    const day2Lunch = plan.days[1].meals.find((m) => m.slot === 'lunch');
    expect(day1Lunch).toBeDefined();
    expect(day2Lunch).toBeDefined();
    expect(day1Lunch?.recipeId).toBe(day2Lunch?.recipeId);
    expect(day1Lunch?.zeroWasteBadge).toContain('Cook Once, Eat Twice');
    expect(day2Lunch?.isCookOnceChild).toBe(true);
    expect(day2Lunch?.zeroWasteBadge).toContain('Ohřátá včerejší porce');
  });

  it('PILÍŘ 3: Nákupní seznam třídí do 5 supermarketových oddělení a filtruje spíž', () => {
    const plan = generateMealPlan({ ...base, days: 3 }, SEED_DEALS, { seed: 42 });
    const full = buildShoppingList(plan, 1);
    const deps = new Set(full.items.map((i) => i.department));
    expect(deps.size).toBeGreaterThanOrEqual(3);

    const withoutPantry = buildShoppingList(plan, 1, { hidePantryStaples: true });
    expect(withoutPantry.items.every((i) => !i.isPantryStaple)).toBe(true);
    expect(withoutPantry.total).toBeLessThanOrEqual(full.total);
  });

  it('PILÍŘ 4: Výměna jednoho jídla (swapMeal) vymění recept a udrží kalorie i zbytek plánu', () => {
    const plan = generateMealPlan({ ...base, days: 3 }, SEED_DEALS, { seed: 42 });
    const origDinner = plan.days[0].meals.find((m) => m.slot === 'dinner')!;
    const swapped = swapMeal(plan, 1, 'dinner', base, SEED_DEALS, 999);
    const newDinner = swapped.days[0].meals.find((m) => m.slot === 'dinner')!;

    expect(newDinner.recipeId).not.toBe(origDinner.recipeId);
    // Tolerance kalorií do 20 % (s ohledem na celá vejce / tortilly)
    const kcalDev = Math.abs(newDinner.nutrition.kcal - origDinner.nutrition.kcal) / origDinner.nutrition.kcal;
    expect(kcalDev).toBeLessThanOrEqual(0.20);

    // Ostatní jídla dne zůstala nezměněna
    const origLunch = plan.days[0].meals.find((m) => m.slot === 'lunch')!;
    const newLunch = swapped.days[0].meals.find((m) => m.slot === 'lunch')!;
    expect(newLunch.recipeId).toBe(origLunch.recipeId);
  });

  it('odečte domácí zásoby (homeStock) z nákupního seznamu a zaokrouhlí uzené tofu na balení', () => {
    const plan = generateMealPlan({ ...base, diet: 'vegan', days: 3 }, SEED_DEALS, { seed: 7 });
    const full = buildShoppingList(plan, 1);
    expect(full.items.length).toBeGreaterThan(0);

    const first = full.items[0];
    const partialStock = Math.max(10, Math.round(first.grams / 2));
    const partial = buildShoppingList(plan, 1, {
      homeStock: { [first.key]: partialStock },
    });
    const updatedItem = partial.items.find((i) => i.key === first.key);
    expect(updatedItem).toBeDefined();
    expect(updatedItem!.grams).toBeCloseTo(first.grams - partialStock, 3);
    expect(updatedItem!.homeUsedGrams).toBe(partialStock);

    const fullCovered = buildShoppingList(plan, 1, {
      homeStock: { [first.key]: Math.ceil(first.grams) + 100 },
    });
    expect(fullCovered.items.find((i) => i.key === first.key)).toBeUndefined();
    expect(fullCovered.homeExcludedCount).toBe(1);

    const customTofuPlan = generateMealPlan(
      {
        ...base,
        diet: 'vegan',
        days: 1,
        mealsPerDay: 3,
        favoriteRecipeIds: ['m-vegan-smoked-tofu-noodles'],
      },
      SEED_DEALS,
      { seed: 7 },
    );
    const tofuShop = buildShoppingList(customTofuPlan, 1);
    const smokedTofuItem = tofuShop.items.find((i) => i.key === 'uzene_tofu');
    if (smokedTofuItem) {
      expect(smokedTofuItem.amountLabel).toContain('balení');
    }
  });

  it('obsahuje recepty s mletým masem mix i hovězím a správně je páruje i filtruje', () => {
    const mixRecipes = RECIPES.filter((r) => r.ingredients.some((i) => i.key === 'mlete_mix'));
    const beefMincedRecipes = RECIPES.filter((r) => r.ingredients.some((i) => i.key === 'hovezi_mlete'));
    expect(mixRecipes.length).toBeGreaterThanOrEqual(4);
    expect(beefMincedRecipes.length).toBeGreaterThanOrEqual(4);

    expect(matchIngredient('Mleté maso mix 500 g')?.key).toBe('mlete_mix');
    expect(matchIngredient('Hovězí mleté maso 500g')?.key).toBe('hovezi_mlete');

    for (const r of mixRecipes) {
      expect(isRecipeAllowed(r, ['vepřové maso'])).toBe(false);
      expect(isRecipeAllowed(r, [])).toBe(true);
    }
  });

  it('spočítá přebytky z celých balení / koupené váhy (např. 2,5 kg vs 2,2 kg kuřete) a automaticky je uloží do Co mám doma na příště', () => {
    const chickenPlan = generateMealPlan(
      { ...base, days: 3, favoriteRecipeIds: ['m-chicken-rice'] },
      SEED_DEALS,
      { seed: 7 },
    );
    const initialSummary = buildShoppingList(chickenPlan, 1);
    const chickenItem = initialSummary.items.find((i) => i.key === 'kureci_prsa');
    expect(chickenItem).toBeDefined();

    // Uživatel koupí o 300 g více (např. 2,5 kg balení místo 2,2 kg spotřeby)
    const customBought = Math.round(chickenItem!.grams) + 300;
    const summaryWithOverride = buildShoppingList(chickenPlan, 1, {
      boughtOverrides: { kureci_prsa: customBought },
    });
    const updatedChicken = summaryWithOverride.items.find((i) => i.key === 'kureci_prsa')!;
    expect(updatedChicken.boughtGrams).toBe(customBought);
    expect(updatedChicken.leftoverGrams).toBe(300);

    // Po odškrtnutí a přenesení na příští týden přibyde 300 g do homeStock
    const rollover = computeRolloverHomeStock(chickenPlan, { ...base, days: 3 }, summaryWithOverride, ['kureci_prsa']);
    expect(rollover.homeStock.kureci_prsa).toBe(300);
    expect(rollover.homeIngredients).toContain('kureci_prsa');

    // V dalším plánu se těchto 300 g automaticky odečte z nákupního seznamu
    const nextWeekShopping = buildShoppingList(chickenPlan, 1, {
      homeStock: rollover.homeStock,
      homeIngredients: rollover.homeIngredients,
    });
    const nextChicken = nextWeekShopping.items.find((i) => i.key === 'kureci_prsa')!;
    expect(nextChicken.homeUsedGrams).toBe(300);
    expect(nextChicken.grams).toBeCloseTo(chickenItem!.grams - 300, 2);
  });

  it('nespadne při prázdném seznamu receptů a vrátí zástupné chody s chybou', () => {
    const emptyPlan = generateMealPlan({ ...base, days: 2 }, SEED_DEALS, { seed: 1, recipes: [] });
    expect(emptyPlan.days).toHaveLength(2);
    expect(emptyPlan.days[0].meals).toHaveLength(base.mealsPerDay);
    expect(emptyPlan.days[0].meals[0].ingredients).toEqual([]);
    expect(emptyPlan.issues.some((i) => i.level === 'error' && i.kind === 'slot')).toBe(true);
  });

  it('odhalí NaN nutriční hodnoty v validatePlan', () => {
    const plan = generateMealPlan({ ...base, days: 1 }, SEED_DEALS, { seed: 1 });
    const broken = {
      ...plan,
      days: [{ ...plan.days[0], totals: { ...plan.days[0].totals, kcal: Number.NaN } }],
    };
    const issues = validatePlan(broken, { ...base, days: 1 });
    expect(issues.some((i) => i.level === 'error' && i.kind === 'kcal')).toBe(true);
  });

  it('swapMeal vyčistí spárované Cook-Once odznaky při výměně oběda na 1. dni', () => {
    const cookOnceProfile: UserProfile = { ...base, days: 2, cookOnceEatTwice: true };
    const plan = generateMealPlan(cookOnceProfile, SEED_DEALS, { seed: 123 });
    expect(plan.days[0].meals.find((m) => m.slot === 'lunch')?.zeroWasteBadge).toContain('Cook Once');
    expect(plan.days[1].meals.find((m) => m.slot === 'lunch')?.isCookOnceChild).toBe(true);

    const swapped = swapMeal(plan, 1, 'lunch', cookOnceProfile, SEED_DEALS, 777);
    const day1Lunch = swapped.days[0].meals.find((m) => m.slot === 'lunch');
    const day2Lunch = swapped.days[1].meals.find((m) => m.slot === 'lunch');
    expect(day1Lunch?.zeroWasteBadge?.includes('Cook Once') ?? false).toBe(false);
    expect(day2Lunch?.isCookOnceChild).toBe(false);
    expect(day2Lunch?.zeroWasteBadge?.includes('Ohřátá včerejší porce') ?? false).toBe(false);
  });

  it('režim meal-prep naplánuje bloky do krabiček pro snídaně, obědy i večeře a sečte nákup bez duplicit', () => {
    const mealPrepProfile: UserProfile = {
      ...base,
      days: 7,
      mealsPerDay: 4,
      cookingMode: 'meal-prep',
      mealPrepDays: 3,
      mealPrepSlots: ['breakfast', 'lunch', 'dinner'],
    };
    const plan = generateMealPlan(mealPrepProfile, SEED_DEALS, { seed: 42 });
    expect(plan.days).toHaveLength(7);
    expect(plan.issues.filter((i) => i.level === 'error')).toEqual([]);

    const mealPrepIds = new Set(RECIPES.filter((r) => r.mealPrep).map((r) => r.id));
    expect(mealPrepIds.size).toBeGreaterThanOrEqual(15);

    for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
      const m1 = plan.days[0].meals.find((m) => m.slot === slot)!;
      const m2 = plan.days[1].meals.find((m) => m.slot === slot)!;
      const m3 = plan.days[2].meals.find((m) => m.slot === slot)!;
      expect(mealPrepIds.has(m1.recipeId)).toBe(true);
      expect(m1.mealPrepDayIndex).toBe(1);
      expect(m1.mealPrepBatchSize).toBe(3);

      expect(m2.recipeId).toBe(m1.recipeId);
      expect(m2.mealPrepDayIndex).toBe(2);
      expect(m2.zeroWasteBadge).toBe('Krabička z pondělí (2/3)');

      expect(m3.recipeId).toBe(m1.recipeId);
      expect(m3.mealPrepDayIndex).toBe(3);
      expect(m3.zeroWasteBadge).toBe('Krabička z pondělí (3/3)');

      // Druhý 3denní blok začíná ve čtvrtek (den 4)
      const m4 = plan.days[3].meals.find((m) => m.slot === slot)!;
      const m5 = plan.days[4].meals.find((m) => m.slot === slot)!;
      expect(m4.mealPrepDayIndex).toBe(1);
      expect(m5.recipeId).toBe(m4.recipeId);
      expect(m5.zeroWasteBadge).toBe('Krabička ze čtvrtka (2/3)');
    }

    // Ověření přesného součtu surovin v nákupním seznamu bez duplicit
    const shopping = buildShoppingList(plan, 1);
    const totalNeededByKey = new Map<string, number>();
    for (const day of plan.days) {
      for (const meal of day.meals) {
        for (const ing of meal.ingredients) {
          totalNeededByKey.set(ing.key, (totalNeededByKey.get(ing.key) ?? 0) + ing.grams);
        }
      }
    }
    expect(new Set(shopping.items.map((i) => i.key)).size).toBe(shopping.items.length);
    for (const item of shopping.items) {
      expect(item.grams).toBeCloseTo(totalNeededByKey.get(item.key) ?? 0, 2);
    }
  });

  it('bezpečnost: sanitizuje HTML/prototype pollution a vkládá CSP do PDF náhledu', () => {
    // Ochrana localStorage proti prototype pollution, poškozeným vnořeným polím a línému fallbacku
    const polluted = safeParseStoredValue(
      '{"__proto__":{"polluted":true},"dailyKcal":2200,"stores":null,"macros":"bad"}',
      DEFAULT_PROFILE,
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(polluted.dailyKcal).toBe(2200);
    expect(Array.isArray(polluted.stores)).toBe(true);
    expect(polluted.macros).toEqual(DEFAULT_PROFILE.macros);
    expect(safeParseStoredValue('"corrupted-array"', SEED_DEALS)).toEqual(SEED_DEALS);

    let lazyCalled = 0;
    const lazyValid = safeParseStoredValue(
      '{"days":[1]}',
      () => {
        lazyCalled++;
        return { days: [99] };
      },
      (v): v is { days: number[] } => typeof v === 'object' && v !== null && Array.isArray((v as { days: unknown }).days),
    );
    expect(lazyCalled).toBe(0);
    expect(lazyValid.days).toEqual([1]);

    const lazyInvalid = safeParseStoredValue(
      '{"days":"rozbito"}',
      () => {
        lazyCalled++;
        return { days: [99] };
      },
      (v): v is { days: number[] } => typeof v === 'object' && v !== null && Array.isArray((v as { days: unknown }).days),
    );
    expect(lazyCalled).toBe(1);
    expect(lazyInvalid.days).toEqual([99]);

    // PDF export obsahuje striktní CSP (script-src 'none') a escapuje případné HTML značky
    const plan = generateMealPlan({ ...base, days: 1 }, SEED_DEALS, { seed: 1 });
    plan.days[0].meals[0].name = 'Jídlo <img src=x onerror=alert(1)>';
    const html = buildPlanPdfHtml(plan, { ...base, days: 1 });
    expect(html).toContain("script-src 'none'");
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('UX & PDF opravy: tekutiny v ml/l, stabilní pořadí obchodů, PDF bez odškrtnutých a zdvojených emoji, 7. den meal prepu', () => {
    // 1. Tekutiny v ml/l a česká desetinná čárka
    expect(formatGramsHuman(190, 'mleko')).toBe('190 ml');
    expect(formatGramsHuman(1500, 'mleko')).toBe('1,5 l');
    expect(formatGramsHuman(111, 'olivovy_olej')).toBe('111 ml');
    expect(formatGramsHuman(250, 'kureci_prsa')).toBe('250 g');
    expect(formatUnitLabelCs('0.5 l')).toBe('0,5 l');

    // 2. Stabilní pořadí obchodů i po odškrtnutí většiny položek v prvním obchodě
    const plan = generateMealPlan({ ...base, days: 5 }, SEED_DEALS, { seed: 7 });
    const shopping = buildShoppingList(plan, 1);
    const fullGroups = groupShoppingByStoreAndDepartment(shopping.items);
    const stableOrder = fullGroups.map((g) => g.store);
    if (fullGroups.length >= 2) {
      const firstStore = fullGroups[0].store;
      const firstStoreItems = shopping.items.filter((i) => (i.deal?.store ?? 'Běžný nákup (kdekoliv)') === firstStore);
      // Necháme v prvním obchodě jen 1 položku – s `stableOrder` nesmí přeskočit níže
      const toRemove = new Set(firstStoreItems.slice(1).map((i) => i.key));
      const remaining = shopping.items.filter((i) => !toRemove.has(i.key));
      const reordered = groupShoppingByStoreAndDepartment(remaining, stableOrder);
      expect(reordered[0].store).toBe(firstStore);
    }

    // 3. PDF nákupu bez zdvojeného emoji a bez již odškrtnutých položek
    const firstItem = shopping.items[0];
    const shopPdf = buildShoppingPdfHtml(shopping, 1, [firstItem.key]);
    expect(shopPdf).not.toContain('🍏 🍏');
    expect(shopPdf).not.toContain('🥩 🥩');
    expect(shopPdf).not.toContain('🧀 🧀');
    expect(shopPdf).not.toContain('🍞 🍞');
    expect(shopPdf).toContain('již v košíku 1 položka');

    // 4. 7. samostatný den v 3denním meal prepu dostane štítek 1 porce (mealPrepBatchSize === 1)
    const mpPlan = generateMealPlan(
      { ...base, days: 7, cookingMode: 'meal-prep', mealPrepDays: 3, mealPrepSlots: ['lunch'] },
      SEED_DEALS,
      { seed: 42 },
    );
    const day7Lunch = mpPlan.days[6].meals.find((m) => m.slot === 'lunch');
    expect(day7Lunch?.mealPrepBatchSize).toBe(1);
  });

  it('validatePlan odhalí zakázanou surovinu i v samotném názvu chodu', () => {
    const cleanPlan = generateMealPlan({ ...base, days: 1 }, SEED_DEALS, { seed: 1 });
    cleanPlan.days[0].meals[0].name = 'Kuřecí rizoto s koriandrem';
    const blIssues = validatePlan(cleanPlan, { ...base, days: 1, blacklist: ['koriandr'] });
    expect(blIssues.some((i) => i.level === 'error' && i.kind === 'blacklist')).toBe(true);
  });

  it('průběžné uložení přebytků (addCheckedLeftoversToStock) neodečte staré zásoby dvakrát a SEED_DEALS nemá duplicity', () => {
    const plan = generateMealPlan({ ...base, days: 3, favoriteRecipeIds: ['m-chicken-rice'] }, SEED_DEALS, { seed: 7 });
    const fullShop = buildShoppingList(plan, 1);
    const chicken = fullShop.items.find((i) => i.key === 'kureci_prsa')!;
    const rice = fullShop.items.find((i) => i.key === 'ryze');
    expect(chicken).toBeDefined();

    // Uživatel má na začátku týdne 1 000 g rýže doma a koupí +300 g kuřete navíc
    const startProfile: UserProfile = {
      ...base,
      days: 3,
      homeStock: { ryze: 1000 },
      homeIngredients: ['ryze'],
    };
    const shop = buildShoppingList(plan, 1, {
      homeStock: startProfile.homeStock,
      homeIngredients: startProfile.homeIngredients,
      boughtOverrides: { kureci_prsa: Math.round(chicken.grams) + 300 },
    });

    // 1. Průběžné uložení během nákupu přidá 300 g kuřete, ale NESMÍ předčasně odečíst rýži
    const first = addCheckedLeftoversToStock(startProfile, shop, ['kureci_prsa'], []);
    expect(first.homeStock.kureci_prsa).toBe(300);
    expect(first.homeStock.ryze).toBe(1000);
    expect(first.appliedKeys).toContain('kureci_prsa');

    // 2. Opakované kliknutí je idempotentní – nic nepřičte ani neodečte
    const profileAfterMid = { ...startProfile, homeStock: first.homeStock, homeIngredients: first.homeIngredients };
    const second = addCheckedLeftoversToStock(profileAfterMid, shop, ['kureci_prsa'], first.appliedKeys);
    expect(second.addedLeftovers).toHaveLength(0);
    expect(second.homeStock.kureci_prsa).toBe(300);
    expect(second.homeStock.ryze).toBe(1000);

    // 3. Konec týdne (rollover): odečte spotřebovanou rýži, ale už uložené kuře (300 g) zachová beze změny
    const rollover = computeRolloverHomeStock(plan, profileAfterMid, shop, ['kureci_prsa'], first.appliedKeys);
    expect(rollover.homeStock.kureci_prsa).toBe(300);
    if (rice) {
      expect(rollover.homeStock.ryze).toBe(Math.round(1000 - rice.grams));
    }

    // 4. SEED_DEALS neobsahuje duplicitní kombinace obchod + název
    const seen = new Set<string>();
    for (const d of SEED_DEALS) {
      const key = `${d.store}:${d.name.toLowerCase()}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it('živé slevy z Kupi.cz neobsahují smyšlené seed-* položky, párují rozšířená synonyma a odmítají falešné akce', () => {
    // 1. Žádné staré ručně napsané seed-lidl-* položky nemají přepisovat živé Kupi.cz akce
    expect(SEED_DEALS.length).toBeGreaterThan(20);
    expect(SEED_DEALS.every((d) => !d.id.startsWith('seed-'))).toBe(true);

    // 2. Nová česká synonyma spárují reálné položky z Kupi.cz
    expect(matchDealIngredientKey('Kuřecí stehenní řízky')).toBe('kureci_stehna');
    expect(matchDealIngredientKey('Vepřová plec bez kosti')).toBe('veprova_kyta');
    expect(matchDealIngredientKey('Kaiserka cereální')).toBe('chleb');

    // 3. enrichLiveDeal dopočítá férovou referenční původní cenu u levnější akce a nepustí >60% přestřel
    const cheapChicken = enrichLiveDeal({
      id: 't1',
      store: 'Lidl',
      name: 'Kuřecí prsní řízky',
      price: 129,
      packGrams: 1000,
      unitLabel: '1 kg',
      nutritionCategory: 'bílkoviny',
      source: 'seed',
    });
    expect(cheapChicken.ingredientKey).toBe('kureci_prsa');
    expect(cheapChicken.originalPrice).toBe(199);

    // 4. buildDealIndex odmítne předraženou „falešnou akci“ (>115 % běžné ceny)
    const fakeOverpriced = buildDealIndex([
      {
        id: 'fake-1',
        store: 'Lidl',
        name: 'Kuřecí prsa BIO luxus',
        ingredientKey: 'kureci_prsa',
        price: 399,
        packGrams: 1000,
        unitLabel: '1 kg',
        nutritionCategory: 'bílkoviny',
        source: 'seed',
      },
    ]);
    expect(fakeOverpriced.has('kureci_prsa')).toBe(false);
  });

  it('zamknutá stálice (pinnedRecipes) zůstane na vybraném chodu po celý týden a sedí kalorie', () => {
    const breakfastRecipe = RECIPES.find((r) => r.type === 'breakfast')!;
    const pinnedProfile: UserProfile = {
      ...base,
      days: 5,
      pinnedRecipes: { breakfast: breakfastRecipe.id },
    };
    const plan = generateMealPlan(pinnedProfile, SEED_DEALS, { seed: 42 });
    expect(plan.days).toHaveLength(5);
    expect(plan.issues.filter((i) => i.level === 'error')).toEqual([]);
    for (const day of plan.days) {
      const bf = day.meals.find((m) => m.slot === 'breakfast');
      expect(bf?.recipeId).toBe(breakfastRecipe.id);
    }
  });

  it('rankSingleStores seřadí supermarkety od nejlevnějšího jednoho nákupu s reálnou úsporou', () => {
    const ranking = rankSingleStores({ ...base, days: 5 }, SEED_DEALS, { seed: 101 });
    expect(ranking.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < ranking.length; i++) {
      expect(ranking[i].total).toBeGreaterThanOrEqual(ranking[i - 1].total);
    }
    expect(ranking[0].total).toBeGreaterThan(0);
    expect(ranking[0].savingsVsWorst).toBeGreaterThanOrEqual(0);
    expect(ranking[0].dealItemsCount).toBeGreaterThan(0);
  });

  it('opravy auditu: jogurt není skyr, migrace v8 maže starý klíč, swapMeal nemutuje stav, PDF netiskne 1× u vážených a katalog ctí obchod', () => {
    // 1. Bílý selský jogurt se nesmí vydávat za vysokoproteinový Skyr, ale řecký 0% ano
    expect(matchDealIngredientKey('Bílý jogurt selský Hollandia')).toBeUndefined();
    expect(matchDealIngredientKey('Bílý jogurt řecký 0% Milko')).toBe('skyr');
    const hollandia = SEED_DEALS.find((d) => /Hollandia/i.test(d.name));
    if (hollandia) {
      expect(hollandia.ingredientKey).toBeUndefined();
    }

    // 2. migrateLegacyDeals přenese vlastní leták jen jednou, smaže v8 a neresurektuje smazané položky
    const store = new Map<string, string>();
    const customDeal: Deal = {
      id: 'up-1',
      store: 'Lidl',
      name: 'Vlastní akce',
      price: 50,
      packGrams: 500,
      unitLabel: '500 g',
      nutritionCategory: 'bílkoviny',
      source: 'upload',
    };
    store.set('setrilek:deals:v8', JSON.stringify([customDeal]));
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    const migrated = migrateLegacyDeals(fakeStorage);
    expect(migrated.some((d) => d.id === 'up-1')).toBe(true);
    expect(store.has('setrilek:deals:v8')).toBe(false);
    // Podruhé už starý klíč neexistuje -> vrátí čisté SEED_DEALS
    expect(migrateLegacyDeals(fakeStorage).some((d) => d.id === 'up-1')).toBe(false);
    // Validátor pole odmítne ne-pole v localStorage
    const parsedBroken = safeParseStoredValue('{"broken":true}', () => SEED_DEALS, (v): v is Deal[] => Array.isArray(v));
    expect(Array.isArray(parsedBroken)).toBe(true);

    // 3. swapMeal nemutuje původní plán a smaže neplatné ♻️ štítky z navazujícího dne
    const twoDay = generateMealPlan({ ...base, days: 2 }, SEED_DEALS, { seed: 11 });
    twoDay.days[1].meals[0].zeroWasteBadge = '♻️ Spotřebuje zbylou 1/2 balení tvarohu ze včerejška — nulový odpad!';
    const originalDay2Meal = twoDay.days[1].meals[0];
    const swapped = swapMeal(twoDay, 1, twoDay.days[0].meals[0].slot, { ...base, days: 2 }, SEED_DEALS, 999);
    expect(swapped.days[1].meals[0]).not.toBe(originalDay2Meal);
    expect(originalDay2Meal.zeroWasteBadge).toContain('♻️');

    // 4. buildPlanPdfHtml u vážené akce (packs === undefined) netiskne falešné „1×“
    const chickenDeal: Deal = {
      id: 'w-1',
      store: 'Lidl',
      name: 'Kuřecí prsa',
      ingredientKey: 'kureci_prsa',
      price: 139,
      originalPrice: 199,
      packGrams: 1000,
      unitLabel: '1 kg',
      nutritionCategory: 'bílkoviny',
      source: 'seed',
    };
    const weighedPlan = generateMealPlan(
      { ...base, days: 2, stores: ['Lidl'], favoriteRecipeIds: ['m-chicken-rice'] },
      [chickenDeal],
      { seed: 7 },
    );
    const pdfHtml = buildPlanPdfHtml(weighedPlan, { ...base, days: 2, stores: ['Lidl'] });
    expect(pdfHtml).toContain('(Lidl)');
    expect(pdfHtml).not.toContain('(Lidl 1×)');

    // 5. recipeToPlannedMeal respektuje filtr vybraných obchodů
    const chickenRecipe = RECIPES.find((r) => r.ingredients.some((i) => i.key === 'kureci_prsa'))!;
    const modalTescoOnly = recipeToPlannedMeal(chickenRecipe, [chickenDeal], ['Tesco']);
    expect(modalTescoOnly.ingredients.find((i) => i.key === 'kureci_prsa')?.deal).toBeUndefined();
    const modalLidlOnly = recipeToPlannedMeal(chickenRecipe, [chickenDeal], ['Lidl']);
    expect(modalLidlOnly.ingredients.find((i) => i.key === 'kureci_prsa')?.deal?.store).toBe('Lidl');

    // 6. sanitizeStoredProfile bezpečně ořízne extrémní hodnoty z poškozeného localStorage
    const clamped = safeParseStoredValue(
      '{"days":999999,"persons":-5,"dailyKcal":0,"mealsPerDay":99}',
      DEFAULT_PROFILE,
      undefined,
      sanitizeStoredProfile,
    );
    expect(clamped.days).toBe(14);
    expect(clamped.persons).toBe(1);
    expect(clamped.dailyKcal).toBe(1200);
    expect(clamped.mealsPerDay).toBe(DEFAULT_PROFILE.mealsPerDay);
  });

  it('cenová inteligence: plánovač zohledňuje cenu v Kč, penalizuje drahé neakční suroviny a krotí porce šunky/tuňáka', () => {
    const dealIndex = buildDealIndex(SEED_DEALS, base.stores);
    const shrimp = RECIPES.find((r) => r.id === 'm-shrimp-couscous')!;
    const cheapMain = RECIPES.find((r) => r.id === 'm-lentil-bolognese')!;
    const shrimpMetrics = recipeCostMetrics(shrimp, dealIndex);
    const cheapMetrics = recipeCostMetrics(cheapMain, dealIndex);

    // Krevety mimo akci mají horší priceScore i penalizaci za drahou neakční surovinu
    expect(cheapMetrics.priceScore).toBeGreaterThan(shrimpMetrics.priceScore + 0.5);
    expect(shrimpMetrics.luxuryNonSalePenalty).toBeGreaterThan(0);

    // Jakmile jsou krevety v akci, penalizace za drahou neakční surovinu zmizí
    const shrimpDeal: Deal = {
      id: 'test-shrimp-sale',
      store: 'Lidl',
      name: 'Krevety loupané',
      ingredientKey: 'krevety',
      price: 99,
      originalPrice: 169,
      packGrams: 300,
      unitLabel: '300 g',
      nutritionCategory: 'bílkoviny',
      source: 'seed',
    };
    const shrimpSaleMetrics = recipeCostMetrics(shrimp, buildDealIndex([shrimpDeal], base.stores));
    expect(shrimpSaleMetrics.luxuryNonSalePenalty).toBe(0);

    // Běžný 7denní plán (2000 kcal / 4 jídla) drží úspornou cenu a nebere drahé neakční krevety/tresku
    for (let seed = 1; seed <= 10; seed++) {
      const plan = generateMealPlan(base, SEED_DEALS, { seed });
      const avgDayCost = plan.days.reduce((s, d) => s + d.cost, 0) / plan.days.length;
      expect(avgDayCost).toBeLessThan(125);
      for (const d of plan.days) {
        for (const m of d.meals) {
          expect(m.recipeId).not.toBe('m-shrimp-couscous');
          expect(m.recipeId).not.toBe('m-cod-sweetpotato');
          const ham = m.ingredients.find((i) => i.key === 'sunka');
          if (ham) expect(ham.grams).toBeLessThanOrEqual(90);
          const tuna = m.ingredients.find((i) => i.key === 'tunak');
          if (tuna) expect(tuna.grams).toBeLessThanOrEqual(130);
        }
      }
    }

    // Vaječné muffiny i při zamknutí na 2000 a 3000 kcal drží rozumnou cenu a gramáž šunky
    for (const [kcal, maxCost] of [
      [2000, 45],
      [3000, 60],
    ] as const) {
      const p = generateMealPlan(
        { ...base, days: 2, dailyKcal: kcal, pinnedRecipes: { breakfast: 'b-mp-egg-muffins-ham' } },
        SEED_DEALS,
        { seed: 7 },
      );
      const bfast = p.days[0].meals.find((m) => m.slot === 'breakfast')!;
      expect(bfast.cost).toBeLessThanOrEqual(maxCost);
      const ham = bfast.ingredients.find((i) => i.key === 'sunka')!;
      expect(ham.grams).toBeLessThanOrEqual(90);
    }
  });

  it('kvalita dat: přesné párování slev bez falešných shod, cenové pojistky a integrita všech receptů', () => {
    // 1. Falešné shody z letáků nesmí projít
    expect(matchDealIngredientKey('Vánočka máslová')).toBeUndefined();
    expect(matchDealIngredientKey('Mléko kondenzované Salko Tatra')).toBeUndefined();
    expect(matchDealIngredientKey('Kýta z divočáka bez kosti')).toBeUndefined();
    expect(matchDealIngredientKey('Kýta jelení Petron')).toBeUndefined();
    expect(matchDealIngredientKey('Kuřecí čtvrtky')).toBeUndefined();
    expect(matchDealIngredientKey('Skyr jahodový 140 g')).toBeUndefined();

    // Skutečné základní suroviny se stále spolehlivě spárují
    expect(matchDealIngredientKey('Máslo Jihočeské Madeta')).toBe('maslo');
    expect(matchDealIngredientKey('Vepřová kýta bez kosti')).toBe('veprova_kyta');
    expect(matchDealIngredientKey('Kuřecí stehenní řízky')).toBe('kureci_stehna');
    expect(matchDealIngredientKey('Tvaroh polotučný 250 g')).toBe('tvaroh');

    // 2. Spodní cenová pojistka v buildDealIndex odmítne zkreslenou gramáž (< 25 % běžné ceny)
    const brokenLowDeal = buildDealIndex([
      {
        id: 'broken-low-1',
        store: 'Lidl',
        name: 'Kuřecí prsa',
        ingredientKey: 'kureci_prsa',
        price: 29,
        packGrams: 1000,
        unitLabel: '1 kg',
        nutritionCategory: 'bílkoviny',
        source: 'seed',
      },
    ]);
    expect(brokenLowDeal.has('kureci_prsa')).toBe(false);

    // 3. Integrita všech receptů: rozumné kalorie, žádné absurdní gramáže ani uříznuté názvy, shoda klíčových surovin
    for (const r of RECIPES) {
      const n = recipeNutrition(r);
      if (r.type === 'breakfast') {
        expect(n.kcal, r.id).toBeGreaterThanOrEqual(220);
        expect(n.kcal, r.id).toBeLessThanOrEqual(750);
      } else if (r.type === 'main') {
        expect(n.kcal, r.id).toBeGreaterThanOrEqual(350);
        expect(n.kcal, r.id).toBeLessThanOrEqual(950);
      } else {
        expect(n.kcal, r.id).toBeGreaterThanOrEqual(110);
        expect(n.kcal, r.id).toBeLessThanOrEqual(480);
      }

      expect(
        r.name.trim(),
        `${r.id} má uříznutý název`,
      ).not.toMatch(/\b(bílého|mraženým|balkánským|sladkokyselou)\s*$/i);

      const keys = new Set(r.ingredients.map((i) => i.key));
      if (/cottage/i.test(r.name)) expect(keys.has('cottage'), r.id).toBe(true);
      if (/balkán/i.test(r.name)) expect(keys.has('balkansky_syr'), r.id).toBe(true);
      if (/těstovin|špaget|penne/i.test(r.name)) {
        expect(keys.has('testoviny') || keys.has('celozrnne_testoviny'), r.id).toBe(true);
      }
      if (/batát/i.test(r.name)) expect(keys.has('batata'), r.id).toBe(true);

      for (const ing of r.ingredients) {
        if (ing.key === 'maslo') expect(ing.grams, r.id).toBeLessThanOrEqual(40);
        if (ing.key === 'olivovy_olej') expect(ing.grams, r.id).toBeLessThanOrEqual(30);
        if (ing.key === 'eidam') expect(ing.grams, r.id).toBeLessThan(80);
        if (ing.key === 'boruvky') expect(ing.grams, r.id).toBeLessThanOrEqual(150);
      }
    }
  });

  it('diagnosing-bugs regrese: balené suroviny nelžou v gramáži, akce nezdražují nákup, makra sedí na 100 %, swapMeal drží počet krabiček a 3400 kcal vegan trefí cíl', () => {
    // 1. Balené suroviny (tofu, tvaroh, cottage, tuňák) musí mít vždy shodné ing.grams a displayAmount (i po clampu a microTune)
    const tofuRecipe = RECIPES.find((r) => r.id === 'b-tofu-scramble')!;
    const scaledTofu = materializeMeal(tofuRecipe, 1.6, 'breakfast', new Map());
    const tofuIng = scaledTofu.ingredients.find((i) => i.key === 'tofu')!;
    expect(getPackagedSnap('tofu', tofuIng.grams)?.grams).toBe(tofuIng.grams);
    expect(tofuIng.displayAmount).toContain(`${tofuIng.grams} g`);

    const highMealPlan = generateMealPlan({ ...base, days: 2, dailyKcal: 3100, mealsPerDay: 5 }, SEED_DEALS, { seed: 85 });
    for (const d of highMealPlan.days) {
      for (const m of d.meals) {
        for (const ing of m.ingredients) {
          const snap = getPackagedSnap(ing.key, ing.grams);
          if (snap) {
            expect(ing.grams, `${m.recipeId} ${ing.key}: ${ing.displayAmount}`).toBe(snap.grams);
          }
        }
      }
    }

    // 2. Žádná vítězná akce v buildDealIndex nesmí být dražší za kg než běžná cena v NUTRITION_DB a Znojmia/Granátové jablko se nespárují
    expect(matchDealIngredientKey('Okurky Znojmia')).toBeUndefined();
    expect(matchDealIngredientKey('Granátové jablko')).toBeUndefined();
    expect(matchDealIngredientKey('Těstoviny Lasagne Billa')).toBeUndefined();
    const liveIdx = buildDealIndex(SEED_DEALS);
    for (const [key, deal] of liveIdx.entries()) {
      const db = NUTRITION_DB[key];
      const dealPerKg = (deal.price / deal.packGrams) * 1000;
      expect(dealPerKg, `${key}: ${deal.name}`).toBeLessThanOrEqual(db.pricePerKg);
    }

    // 3. Nenormalizovaná makra (součet != 100 %) se normalizují tak, aby 4P + 4S + 9T odpovídalo dailyKcal
    const dirtyProf = sanitizeStoredProfile({
      ...base,
      days: 1,
      dailyKcal: 2000,
      macros: { protein: 40, carbs: 50, fat: 30 },
    });
    expect(dirtyProf.macros.protein + dirtyProf.macros.carbs + dirtyProf.macros.fat).toBe(100);
    const normPlan = generateMealPlan(dirtyProf, SEED_DEALS, { seed: 1 });
    const macroKcal = normPlan.targets.protein * 4 + normPlan.targets.carbs * 4 + normPlan.targets.fat * 9;
    expect(Math.abs(macroKcal - 2000)).toBeLessThanOrEqual(40);

    // 4. Výměna 2. dne v meal-prep krabičkách přepočítá počet porcí na 1. i 3. dni (žádné falešné „3 porce“, když se jí jen 2×)
    const mpProf: UserProfile = {
      ...base,
      days: 3,
      cookingMode: 'meal-prep',
      mealPrepDays: 3,
      mealPrepSlots: ['lunch'],
    };
    const mpPlan = generateMealPlan(mpProf, SEED_DEALS, { seed: 1 });
    const mpSwapped = swapMeal(mpPlan, 2, 'lunch', mpProf, SEED_DEALS, 99);
    const d1Lunch = mpSwapped.days[0].meals.find((m) => m.slot === 'lunch')!;
    const d2Lunch = mpSwapped.days[1].meals.find((m) => m.slot === 'lunch')!;
    const d3Lunch = mpSwapped.days[2].meals.find((m) => m.slot === 'lunch')!;
    expect(d1Lunch.mealPrepBatchSize).toBe(2);
    expect(d1Lunch.zeroWasteBadge).toContain('2 porce');
    expect(d2Lunch.mealPrepBatchSize).toBeUndefined();
    expect(d3Lunch.mealPrepBatchSize).toBe(2);
    expect(d3Lunch.mealPrepDayIndex).toBe(2);
    expect(d3Lunch.zeroWasteBadge).toContain('(2/2)');

    // 5. Vysokokalorický 3chodový vegan/vegetarián (3400 kcal) i po swapMeal drží toleranci ±10 %
    const veganHighProf: UserProfile = {
      ...base,
      days: 2,
      diet: 'vegan',
      mealsPerDay: 3,
      dailyKcal: 3400,
    };
    const veganHighPlan = generateMealPlan(veganHighProf, SEED_DEALS, { seed: 697 });
    for (const d of veganHighPlan.days) {
      expect(Math.abs(d.totals.kcal - 3400) / 3400).toBeLessThanOrEqual(0.1);
    }
    const veganSwapped = swapMeal(veganHighPlan, 1, 'dinner', veganHighProf, SEED_DEALS, 123);
    expect(Math.abs(veganSwapped.days[0].totals.kcal - 3400) / 3400).toBeLessThanOrEqual(0.1);
  });

  it('kulinářská konzistence všech 132 receptů: žádné „na másle“ bez másla, žádný sýr ve sladkém a každá surovina je v postupu', () => {
    const keyStemRe: Record<string, RegExp> = {
      kureci_prsa: /kuřec|prsa|maso/i,
      kureci_stehna: /kuřec|stehn|maso/i,
      kruti_prsa: /krůt|maso/i,
      hovezi_mlete: /hověz|mlet|maso/i,
      mlete_mix: /mlet|maso/i,
      veprova_panenka: /panenk|vepř|maso/i,
      veprova_kyta: /vepř|kýt|maso/i,
      veprova_krkovice: /krkovic|vepř|maso/i,
      sunka: /šunk/i,
      losos: /losos|ryb|filet/i,
      treska: /tresk|ryb|filet/i,
      krevety: /krevet/i,
      tunak: /tuňák/i,
      vejce: /vejc|vajíč|žlout|bílk/i,
      tvaroh: /tvaroh/i,
      tvaroh_light: /tvaroh/i,
      skyr: /skyr|jogurt/i,
      cottage: /cottage/i,
      eidam: /eidam|sýr/i,
      balkansky_syr: /balkán|feta|sýr/i,
      mleko: /mlék|mléc/i,
      maslo: /másl/i,
      tofu: /tofu/i,
      uzene_tofu: /tofu/i,
      sojove_mleko: /sójov|mlék|nápoj/i,
      chleb: /chléb|chleb|pečiv|toast|toust/i,
      tortilla: /tortill|wrap|quesadill/i,
      brambory: /brambor/i,
      batata: /batát/i,
      brokolice: /brokolic/i,
      paprika: /paprik|zelenin/i,
      rajcata: /rajč|zelenin/i,
      okurka: /okurk|salát|zelenin/i,
      spenat: /špenát/i,
      cuketa: /cuket|zelenin/i,
      zampiony: /žampion|houb/i,
      cibule: /cibul/i,
      cesnek: /česnek/i,
      mrkev: /mrkev|mrkv|zelenin/i,
      hrasek: /hráš/i,
      fazolky: /fazolk|lusk/i,
      koriandr: /koriandr|bylink/i,
      banan: /banán|ovoc/i,
      jablko: /jablk|jableč|ovoc/i,
      boruvky: /borůvk|lesní.*ovoc|ovoc/i,
      avokado: /avokád/i,
      ryze: /rýž/i,
      testoviny: /těstovin|špaget|penne/i,
      celozrnne_testoviny: /těstovin|špaget|penne/i,
      ryzove_nudle: /nudl/i,
      vlocky: /vločk|ovesn/i,
      kuskus: /kuskus/i,
      quinoa: /quino/i,
      bulgur: /bulgur/i,
      cocka: /čočk/i,
      cizrna: /cizrn|hummus/i,
      fazole_cervene: /fazol/i,
      kukurice: /kukuřic/i,
      susena_rajcata: /sušen.*rajč|rajč/i,
      rajcata_pasirovana: /pasírovan|rajč/i,
      olivovy_olej: /olej|opeč|orestuj|osmah|zálivk/i,
      arasidove_maslo: /arašídov|másl|krém/i,
      vlasske_orechy: /ořech/i,
      chia_seminka: /chia|semínk/i,
      med: /med/i,
      kokosove_mleko: /kokosov/i,
      sojova_omacka: /sójov/i,
      pesto: /pest/i,
    };

    const sweetRe = /kaše|lívanc|palačink|bábovk|chlebíč|pudink|šulánk|mákem|banánovo-ovesn/i;
    const savoryBannedInSweet = new Set([
      'eidam',
      'balkansky_syr',
      'sunka',
      'cesnek',
      'cibule',
      'sojova_omacka',
      'pesto',
      'tunak',
    ]);

    for (const r of RECIPES) {
      const keys = new Set(r.ingredients.map((i) => i.key));
      const stepsJoined = r.steps.join(' ');
      const seasoningJoined = (r.seasoning ?? []).join(', ');

      // 1. Žádné „na másle / máslovými“ bez másla a žádné „s kokosovým mlékem“ s kravským mlékem
      if (/(?<!arašídov[éým]\s)\b(na másle|citronovém másle|máslovými)\b/i.test(r.name)) {
        expect(keys.has('maslo'), `${r.id}: ${r.name}`).toBe(true);
      }
      if (/kokosovým mlékem/i.test(r.name)) {
        expect(keys.has('kokosove_mleko'), `${r.id}: ${r.name}`).toBe(true);
      }
      if (/uzené tofu/i.test(r.name)) {
        expect(keys.has('uzene_tofu'), `${r.id}: ${r.name}`).toBe(true);
      }

      // 2. Sladké recepty nesmí obsahovat eidam/šunku/česnek ani pepř
      if (sweetRe.test(r.name)) {
        for (const k of keys) {
          expect(savoryBannedInSweet.has(k), `${r.id} (${r.name}) obsahuje slanou surovinu ${k}`).toBe(false);
        }
        expect(seasoningJoined, `${r.id} slané koření ve sladkém`).not.toMatch(/pepř|česnek|bylinky dle chuti/i);
      }

      // 3. Postupy mají aspoň 2 smysluplné kroky bez OCR zbytků, azbuky nebo zástupného textu
      expect(r.steps.length, `${r.id} má příliš málo kroků`).toBeGreaterThanOrEqual(2);
      expect(stepsJoined, r.id).not.toMatch(/[\u0400-\u04FF]|orgánem|la vínace|přes nos|Připravte suroviny podle gramáží/i);
      for (const step of r.steps) {
        expect(step.length, `${r.id} příliš krátký krok`).toBeGreaterThanOrEqual(15);
        expect(step.length, `${r.id} stěna textu v kroku`).toBeLessThanOrEqual(260);
      }

      // 4. Každá surovina receptu musí být reálně použita v postupu
      for (const ing of r.ingredients) {
        const stem = keyStemRe[ing.key];
        expect(stem?.test(stepsJoined), `${r.id} (${r.name}) v postupu nepoužívá surovinu ${ing.key}`).toBe(true);
      }
    }
  });

  it('generateCheapestMealPlan vybere nejlevnější týdenní nákup a domácí zásoby mají cenu 0 Kč', () => {
    const dealIndex = buildDealIndex(SEED_DEALS, base.stores);
    const salmon = RECIPES.find((r) => r.id === 'm-salmon-potatoes')!;
    const withoutHome = recipeCostMetrics(salmon, dealIndex);
    const withHomeSalmon = recipeCostMetrics(salmon, dealIndex, new Set(['losos']));
    expect(withHomeSalmon.baseCost).toBeLessThan(withoutHome.baseCost);
    expect(withHomeSalmon.luxuryNonSalePenalty).toBe(0);

    const single = generateMealPlan(base, SEED_DEALS, { seed: 101 });
    const cheapest = generateCheapestMealPlan(base, SEED_DEALS, { baseSeed: 101, candidates: 8 });
    const singleShop = buildShoppingList(single, base.persons);
    const cheapestShop = buildShoppingList(cheapest, base.persons);
    const singleScore = singleShop.total + single.days.reduce((s, d) => s + d.cost, 0) * 0.35;
    const cheapestScore = cheapestShop.total + cheapest.days.reduce((s, d) => s + d.cost, 0) * 0.35;
    expect(cheapestScore).toBeLessThanOrEqual(singleScore + 0.01);
    expect(cheapest.issues.filter((i) => i.level === 'error')).toEqual([]);
  });

  it('swapMeal při opakované výměně uvnitř meal-prep várky správně přepočítá zbývající porce a nemutuje krabičky při dolaďování kalorií', () => {
    const mpProfile: UserProfile = {
      ...base,
      days: 6,
      cookingMode: 'meal-prep',
      mealPrepDays: 3,
      mealPrepSlots: ['lunch'],
    };
    const plan = generateMealPlan(mpProfile, SEED_DEALS, { seed: 42 });
    const d1LunchBefore = plan.days[0].meals.find((m) => m.slot === 'lunch')!;
    const d2LunchBefore = plan.days[1].meals.find((m) => m.slot === 'lunch')!;
    const d3LunchBefore = plan.days[2].meals.find((m) => m.slot === 'lunch')!;
    expect(d1LunchBefore.mealPrepBatchSize).toBe(3);
    expect(d2LunchBefore.mealPrepBatchSize).toBe(3);
    expect(d3LunchBefore.mealPrepBatchSize).toBe(3);

    // 1. Výměna snídaně ve 2. dni nesmí přepsat gramáže krabičkového oběda
    const afterBreakfastSwap = swapMeal(plan, 2, 'breakfast', mpProfile, SEED_DEALS, 77);
    const d2LunchAfterBf = afterBreakfastSwap.days[1].meals.find((m) => m.slot === 'lunch')!;
    expect(d2LunchAfterBf.ingredients.map((i) => [i.key, i.grams])).toEqual(
      d2LunchBefore.ingredients.map((i) => [i.key, i.grams]),
    );

    // 2. První swap krabičky: vyměníme Den 2 -> zbyde Den 1 (1/2) a Den 3 (2/2)
    const afterFirstLunchSwap = swapMeal(plan, 2, 'lunch', mpProfile, SEED_DEALS, 101);
    expect(afterFirstLunchSwap.days[0].meals.find((m) => m.slot === 'lunch')?.mealPrepBatchSize).toBe(2);
    expect(afterFirstLunchSwap.days[2].meals.find((m) => m.slot === 'lunch')?.mealPrepBatchSize).toBe(2);
    expect(afterFirstLunchSwap.days[2].meals.find((m) => m.slot === 'lunch')?.mealPrepDayIndex).toBe(2);

    // 3. Druhý navazující swap: vyměníme i Den 3 -> Den 1 musí spadnout na samostatnou 1 porci (ne zůstat na 2 porcích!)
    const afterSecondLunchSwap = swapMeal(afterFirstLunchSwap, 3, 'lunch', mpProfile, SEED_DEALS, 202);
    const d1LunchFinal = afterSecondLunchSwap.days[0].meals.find((m) => m.slot === 'lunch')!;
    expect(d1LunchFinal.mealPrepBatchSize).toBe(1);
    expect(d1LunchFinal.mealPrepDayIndex).toBe(1);
    expect(d1LunchFinal.mealPrepStartDayName).toBeUndefined();
  });

  it('kupiDeals.json je v souladu s matchIngredient, česnek má 50 g/ks, bageta/jahody se nepárují a migrace v8+v9 deduplikuje', () => {
    // 1. Zpřesněná synonyma: francouzská bageta != žitný chléb, jahody != mražené borůvky
    expect(matchDealIngredientKey('Bageta francouzská')).toBeUndefined();
    expect(matchDealIngredientKey('Jahody')).toBeUndefined();

    // 2. Uložený kupiDeals.json nemá zastaralé ingredientKey ani 150 g pro 1 ks česneku
    for (const d of kupiDealsRaw as Deal[]) {
      expect(d.ingredientKey, `Nesoulad ingredientKey v kupiDeals.json pro ${d.store} ${d.name}`).toBe(
        matchIngredient(d.name)?.key,
      );
      if (/česnek|cesnek/i.test(d.name) && /^1\s*ks$/i.test(d.unitLabel)) {
        expect(d.packGrams, `${d.store} ${d.name}`).toBe(50);
      }
    }

    // 3. migrateLegacyDeals přenese vlastní letáky z v8 i v9, deduplikuje stejné ID a oba staré klíče smaže
    const store = new Map<string, string>();
    const d1: Deal = {
      id: 'up-shared',
      store: 'Lidl',
      name: 'Vlastní akce 1',
      price: 49,
      packGrams: 500,
      unitLabel: '500 g',
      nutritionCategory: 'bílkoviny',
      source: 'upload',
    };
    const d2: Deal = { ...d1, id: 'up-v9-only', name: 'Vlastní akce 2' };
    store.set('setrilek:deals:v8', JSON.stringify([d1]));
    store.set('setrilek:deals:v9', JSON.stringify([d1, d2]));
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    const migrated = migrateLegacyDeals(fakeStorage);
    expect(migrated.filter((d) => d.id === 'up-shared')).toHaveLength(1);
    expect(migrated.filter((d) => d.id === 'up-v9-only')).toHaveLength(1);
    expect(store.has('setrilek:deals:v8')).toBe(false);
    expect(store.has('setrilek:deals:v9')).toBe(false);
  });
});
