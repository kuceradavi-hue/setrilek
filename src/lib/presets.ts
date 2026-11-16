import type { GoalPreset, MacroSplit, MealSlot, MealsPerDay, Nutrition, UserProfile } from '../types';

export const GOAL_PRESETS: Record<Exclude<GoalPreset, 'custom'>, { label: string; description: string; macros: MacroSplit; emoji: string }> = {
  loss: { label: 'Hubnutí', emoji: '🔥', description: 'Vyšší bílkoviny pro sytost a ochranu svalů', macros: { protein: 30, carbs: 40, fat: 30 } },
  maintain: { label: 'Udržování', emoji: '⚖️', description: 'Vyvážený poměr pro každodenní stravování', macros: { protein: 25, carbs: 45, fat: 30 } },
  gain: { label: 'Nabírání svalů', emoji: '💪', description: 'High-protein se sacharidy pro trénink', macros: { protein: 35, carbs: 40, fat: 25 } },
};

export const KCAL_PRESETS = [1800, 2000, 2500, 3000];

export const ALL_STORES = ['Lidl', 'Kaufland', 'Albert', 'Billa', 'Penny', 'Tesco', 'Globus'];

export const CZECH_LOCATIONS = [
  'Celá ČR (hlavní letáky)',
  'Praha',
  'Brno',
  'Ostrava',
  'Plzeň',
  'Liberec',
  'Olomouc',
  'České Budějovice',
  'Hradec Králové',
  'Pardubice',
  'Zlín',
  'Ústí nad Labem',
  'Karlovy Vary',
  'Jihlava',
];

export const DEFAULT_PROFILE: UserProfile = {
  dailyKcal: 2000,
  goal: 'maintain',
  macros: GOAL_PRESETS.maintain.macros,
  mealsPerDay: 4,
  diet: 'omnivore',
  persons: 1,
  days: 7,
  location: 'Celá ČR (hlavní letáky)',
  stores: ALL_STORES,
  blacklist: [],
  cookOnceEatTwice: false,
  favoriteRecipeIds: [],
  customRecipes: [],
  hiddenRecipeIds: [],
  homeIngredients: [],
  homeStock: {},
};

export type QuickPresetId = 'balanced' | 'fitness' | 'quick';

export interface QuickPreset {
  id: QuickPresetId;
  label: string;
  emoji: string;
  description: string;
  patch: Partial<UserProfile>;
}

export const QUICK_PRESETS: QuickPreset[] = [
  {
    id: 'balanced',
    label: 'Úsporný & Vyvážený',
    emoji: '🥗',
    description: '~2 000 kcal · pestrá strava · optimální cena',
    patch: {
      dailyKcal: 2000,
      goal: 'maintain',
      macros: { protein: 25, carbs: 45, fat: 30 },
      mealsPerDay: 4,
      days: 7,
      cookOnceEatTwice: false,
    },
  },
  {
    id: 'fitness',
    label: 'High Protein / Fitness',
    emoji: '🥩',
    description: '~2 400 kcal · vyšší bílkoviny pro svaly a sytost',
    patch: {
      dailyKcal: 2400,
      goal: 'gain',
      macros: { protein: 35, carbs: 40, fat: 25 },
      mealsPerDay: 4,
      days: 7,
      cookOnceEatTwice: false,
    },
  },
  {
    id: 'quick',
    label: 'Rychlovky do 25 min',
    emoji: '⚡',
    description: 'Jednoduchá jídla z 1 pekáče/pánve · Cook Once',
    patch: {
      dailyKcal: 2000,
      goal: 'maintain',
      macros: { protein: 25, carbs: 45, fat: 30 },
      mealsPerDay: 3,
      days: 7,
      cookOnceEatTwice: true,
    },
  },
];

export const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: 'Snídaně',
  snack1: 'Dopolední svačina',
  lunch: 'Oběd',
  snack2: 'Odpolední svačina',
  dinner: 'Večeře',
};

/** Rozložení denního kalorického cíle mezi jídla. */
export const SLOT_CONFIG: Record<MealsPerDay, { slot: MealSlot; share: number }[]> = {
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

/** Denní cíle v gramech z kcal a procentuálního rozpadu. */
export function computeTargets(profile: Pick<UserProfile, 'dailyKcal' | 'macros'>): Nutrition {
  const { dailyKcal: kcal, macros } = profile;
  return {
    kcal,
    protein: Math.round((kcal * macros.protein) / 100 / 4),
    carbs: Math.round((kcal * macros.carbs) / 100 / 4),
    fat: Math.round((kcal * macros.fat) / 100 / 9),
  };
}

/** Upraví jedno makro a zbylá dvě dorovná tak, aby součet byl 100 %. */
export function adjustMacro(macros: MacroSplit, key: keyof MacroSplit, value: number): MacroSplit {
  const v = Math.max(10, Math.min(70, Math.round(value)));
  const others = (['protein', 'carbs', 'fat'] as const).filter((k) => k !== key);
  const rest = 100 - v;
  const sumOthers = macros[others[0]] + macros[others[1]] || 1;
  const a = Math.round((macros[others[0]] / sumOthers) * rest);
  return { ...macros, [key]: v, [others[0]]: a, [others[1]]: rest - a } as MacroSplit;
}
