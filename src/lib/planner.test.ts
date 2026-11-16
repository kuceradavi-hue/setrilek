import { describe, expect, it } from 'vitest';
import { RECIPES } from '../data/recipes';
import { SEED_DEALS } from '../data/seedDeals';
import { INGREDIENTS } from '../data/ingredients';
import type { UserProfile } from '../types';
import { QUICK_BLACKLIST, isBlacklisted, matchIngredient } from './blacklist';
import { generateMealPlan, isRecipeAllowed, recipeNutrition, swapMeal } from './planner';
import { DEFAULT_PROFILE, GOAL_PRESETS } from './presets';
import { buildShoppingList } from './shopping';
import { buildMealPlanPrompt } from './llm/prompts';

const base: UserProfile = { ...DEFAULT_PROFILE, days: 7 };

describe('blacklist', () => {
  it('laktóza vyloučí mléčné suroviny včetně pesta', () => {
    for (const k of ['tvaroh', 'skyr', 'mleko', 'maslo', 'pesto', 'eidam']) {
      expect(isBlacklisted(INGREDIENTS[k], ['laktóza'])).toBe(true);
    }
    expect(isBlacklisted(INGREDIENTS.kureci_prsa, ['laktóza'])).toBe(false);
  });

  it('funguje bez diakritiky a s volným textem', () => {
    expect(isBlacklisted(INGREDIENTS.veprova_panenka, ['veprove maso'])).toBe(true);
    expect(isBlacklisted(INGREDIENTS.veprova_krkovice, ['vepřové'])).toBe(true);
    expect(isBlacklisted(INGREDIENTS.brokolice, ['Brokolice'])).toBe(true);
    expect(isBlacklisted(INGREDIENTS.krevety, ['mořské plody'])).toBe(true);
    expect(isBlacklisted(INGREDIENTS.zampiony, ['houby'])).toBe(true);
    expect(isBlacklisted(INGREDIENTS.kureci_prsa, ['kuřecí'])).toBe(true);
    expect(isBlacklisted(INGREDIENTS.losos, ['mořské plody'])).toBe(false);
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
          expect(dev).toBeLessThanOrEqual(0.05);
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
        expect(isBlacklisted(INGREDIENTS[i.key], blacklist), `${m.name}: ${i.name}`).toBe(false);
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
            const ing = INGREDIENTS[i.key];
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
            const ing = INGREDIENTS[i.key];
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

  it('prompt obsahuje striktní pravidla a blacklist', () => {
    const p = buildMealPlanPrompt({ ...base, dailyKcal: 2000, blacklist: ['houby', 'laktóza'] }, SEED_DEALS);
    expect(p.user).toContain('1800–2200 kcal');
    expect(p.user).toContain('"houby", "laktóza"');
    expect(p.user).toContain(SEED_DEALS[0].id);
  });
});
