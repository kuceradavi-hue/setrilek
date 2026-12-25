import type { CookingMode, GoalPreset, MacroSplit, MealPrepSlot, MealSlot, MealsPerDay, Nutrition, UserProfile } from '../types';

export const GOAL_PRESETS: Record<Exclude<GoalPreset, 'custom'>, { label: string; description: string; macros: MacroSplit; emoji: string }> = {
  loss: { label: 'Hubnutí', emoji: '🔥', description: 'Vyšší bílkoviny pro sytost a ochranu svalů', macros: { protein: 30, carbs: 40, fat: 30 } },
  maintain: { label: 'Udržování', emoji: '⚖️', description: 'Vyvážený poměr pro každodenní stravování', macros: { protein: 25, carbs: 45, fat: 30 } },
  gain: { label: 'Nabírání svalů', emoji: '💪', description: 'High-protein se sacharidy pro trénink', macros: { protein: 35, carbs: 40, fat: 25 } },
};

export const KCAL_PRESETS = [1800, 2000, 2500, 3000];

export const ALL_STORES = ['Lidl', 'Kaufland', 'Albert', 'Billa', 'Penny', 'Tesco', 'Globus'];

export const STORE_DOT: Record<string, string> = {
  Lidl: '#2563eb',
  Kaufland: '#dc2626',
  Albert: '#0284c7',
  Billa: '#d97706',
  Penny: '#e11d48',
  Tesco: '#4f46e5',
  Globus: '#ea580c',
};

export const DEFAULT_PROFILE: UserProfile = {
  dailyKcal: 2000,
  goal: 'maintain',
  macros: GOAL_PRESETS.maintain.macros,
  mealsPerDay: 4,
  diet: 'omnivore',
  persons: 1,
  days: 7,
  stores: ALL_STORES,
  blacklist: [],
  cookOnceEatTwice: false,
  cookingMode: 'fresh',
  mealPrepDays: 3,
  mealPrepSlots: ['breakfast', 'lunch', 'dinner'],
  favoriteRecipeIds: [],
  customRecipes: [],
  hiddenRecipeIds: [],
  homeIngredients: [],
  homeStock: {},
};

export const ALL_MEAL_PREP_SLOTS: MealPrepSlot[] = ['breakfast', 'lunch', 'dinner'];

export function resolveCookingMode(profile: Pick<UserProfile, 'cookingMode' | 'cookOnceEatTwice'>): CookingMode {
  if (profile.cookingMode === 'meal-prep') return 'meal-prep';
  if (profile.cookingMode === 'cook-once' || profile.cookOnceEatTwice) return 'cook-once';
  return 'fresh';
}

export function resolveMealPrepDays(profile: Pick<UserProfile, 'mealPrepDays'>): 2 | 3 | 4 | 5 {
  const d = profile.mealPrepDays;
  if (d === 2 || d === 3 || d === 4 || d === 5) return d;
  return 3;
}

export function resolveMealPrepSlots(profile: Pick<UserProfile, 'mealPrepSlots'>): MealPrepSlot[] {
  if (Array.isArray(profile.mealPrepSlots) && profile.mealPrepSlots.length > 0) {
    return profile.mealPrepSlots.filter((s): s is MealPrepSlot => s === 'breakfast' || s === 'lunch' || s === 'dinner');
  }
  return ALL_MEAL_PREP_SLOTS;
}

export const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: 'Snídaně',
  snack1: 'Dopolední svačina',
  lunch: 'Oběd',
  snack2: 'Odpolední svačina',
  dinner: 'Večeře',
};

/** Rozložení denního kalorického cíle mezi jídla. */
export const SLOT_CONFIG: Record<MealsPerDay, { slot: MealSlot; share: number }[]> = {
  1: [{ slot: 'lunch', share: 1 }],
  2: [
    { slot: 'lunch', share: 0.55 },
    { slot: 'dinner', share: 0.45 },
  ],
  3: [
    { slot: 'breakfast', share: 0.3 },
    { slot: 'lunch', share: 0.4 },
    { slot: 'dinner', share: 0.3 },
  ],
  4: [
    { slot: 'breakfast', share: 0.25 },
    { slot: 'lunch', share: 0.35 },
    { slot: 'snack2', share: 0.15 },
    { slot: 'dinner', share: 0.25 },
  ],
  5: [
    { slot: 'breakfast', share: 0.22 },
    { slot: 'snack1', share: 0.1 },
    { slot: 'lunch', share: 0.33 },
    { slot: 'snack2', share: 0.12 },
    { slot: 'dinner', share: 0.23 },
  ],
};

export function normalizeMacroSplit(
  macros: MacroSplit | undefined,
  fallback: MacroSplit = GOAL_PRESETS.maintain.macros,
): MacroSplit {
  if (!macros || typeof macros !== 'object') return { ...fallback };
  const p = Number.isFinite(macros.protein) ? Math.max(5, Math.min(80, Math.round(macros.protein))) : fallback.protein;
  const c = Number.isFinite(macros.carbs) ? Math.max(5, Math.min(80, Math.round(macros.carbs))) : fallback.carbs;
  const f = Number.isFinite(macros.fat) ? Math.max(5, Math.min(80, Math.round(macros.fat))) : fallback.fat;
  const sum = p + c + f;
  if (sum <= 0) return { ...fallback };
  if (sum === 100) return { protein: p, carbs: c, fat: f };
  const normP = Math.round((p / sum) * 100);
  const normC = Math.round((c / sum) * 100);
  const normF = 100 - normP - normC;
  return { protein: normP, carbs: normC, fat: normF };
}

/** Denní cíle v gramech z kcal a procentuálního rozpadu. */
export function computeTargets(profile: Pick<UserProfile, 'dailyKcal' | 'macros'>): Nutrition {
  const { dailyKcal: kcal } = profile;
  const macros = normalizeMacroSplit(profile.macros);
  return {
    kcal,
    protein: Math.round((kcal * macros.protein) / 100 / 4),
    carbs: Math.round((kcal * macros.carbs) / 100 / 4),
    fat: Math.round((kcal * macros.fat) / 100 / 9),
  };
}
