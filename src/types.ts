// ===== Základní doménové typy aplikace "Chytrý Jídelníček ze Slev" =====

export interface Nutrition {
  kcal: number;
  protein: number; // g
  carbs: number; // g
  fat: number; // g
}

/** Procentuální rozpad energie (součet = 100). */
export interface MacroSplit {
  protein: number;
  carbs: number;
  fat: number;
}

export type GoalPreset = 'loss' | 'maintain' | 'gain' | 'custom';
export type MealsPerDay = 1 | 2 | 3 | 4 | 5;
export type DietType = 'omnivore' | 'vegetarian' | 'vegan';
export type CookingMode = 'fresh' | 'cook-once' | 'meal-prep';
export type MealPrepSlot = 'breakfast' | 'lunch' | 'dinner';

export interface UserProfile {
  dailyKcal: number;
  goal: GoalPreset;
  macros: MacroSplit;
  mealsPerDay: MealsPerDay;
  diet: DietType;
  persons: number;
  days: number;
  stores: string[]; // Dostupné supermarkety v okolí
  blacklist: string[];
  cookOnceEatTwice: boolean; // Zpětná kompatibilita pro „Vařit oběd na 2 dny“
  cookingMode?: CookingMode; // Režim vaření: čerstvé / na 2 dny / meal prep do krabiček
  mealPrepDays?: 2 | 3 | 4 | 5; // Délka jedné meal prep várky ve dnech (výchozí 3)
  mealPrepSlots?: MealPrepSlot[]; // Chody zařazené do meal prepu
  favoriteRecipeIds?: string[]; // ID oblíbených receptů
  pinnedRecipes?: Partial<Record<MealSlot, string>>; // Zamknuté stálice uživatele pro konkrétní chod (např. stejná snídaně každý den)
  customRecipes?: Recipe[]; // Vlastní oblíbená jídla přidaná uživatelem
  hiddenRecipeIds?: string[]; // ID receptů, které uživatel smazal / vyřadil z nabídky
  homeIngredients?: string[]; // Klíče surovin, které má uživatel zrovna doma
  homeStock?: Record<string, number>; // Přesné množství surovin doma v gramech (klíč -> gramy)
}

export type ShopCategory =
  | 'maso'
  | 'ryby'
  | 'mlecne'
  | 'vejce'
  | 'pecivo'
  | 'prilohy'
  | 'lusteniny'
  | 'zelenina'
  | 'ovoce'
  | 'tuky'
  | 'ostatni';

export type NutritionCategory = 'bílkoviny' | 'sacharidy' | 'tuky' | 'zelenina/ovoce';

export interface Ingredient {
  key: string;
  name: string;
  /** Nutriční hodnoty na 100 g. */
  per100: Nutrition;
  /** Běžná (neakční) cena Kč/kg – pro odhad nákladů. */
  pricePerKg: number;
  shopCategory: ShopCategory;
  /** Alergeny a kategorie pro blacklist (např. "laktóza", "lepek", "vepřové maso"). */
  tags: string[];
  /** Alternativní názvy pro párování s položkami z letáků. */
  synonyms: string[];
  /** Hmotnost 1 kusu (např. vejce 60 g) – pro zobrazení v kusech. */
  pieceGrams?: number;
}

export interface Deal {
  id: string;
  store: string;
  name: string;
  /** Vazba na databázi surovin (pokud se podařilo spárovat). */
  ingredientKey?: string;
  price: number;
  originalPrice?: number;
  packGrams: number;
  unitLabel: string;
  nutritionCategory: NutritionCategory;
  validUntil?: string;
  updatedAt?: string;
  source: 'seed' | 'upload';
}

export type MealSlot = 'breakfast' | 'snack1' | 'lunch' | 'snack2' | 'dinner';
export type RecipeType = 'breakfast' | 'snack' | 'main';

export interface RecipeIngredient {
  key: string;
  grams: number;
}

export interface Recipe {
  id: string;
  name: string;
  type: RecipeType;
  prepMinutes: number;
  ingredients: RecipeIngredient[];
  seasoning?: string[];
  chefTip?: string;
  steps: string[];
  isCustom?: boolean;
  mealPrep?: boolean; // Vhodné pro přípravu do krabiček na více dní
}

export interface PlannedIngredient {
  key: string;
  name: string;
  grams: number;
  displayAmount: string;
  shopCategory: ShopCategory;
  cost: number; // Kč za 1 porci (1 osoba)
  isPantryStaple?: boolean;
  deal?: {
    id: string;
    store: string;
    price: number;
    originalPrice?: number;
    packGrams: number;
    unitLabel: string;
  };
}

export interface PlannedMeal {
  slot: MealSlot;
  slotLabel: string;
  recipeId: string;
  name: string;
  prepMinutes: number;
  nutrition: Nutrition;
  ingredients: PlannedIngredient[];
  seasoning?: string[];
  chefTip?: string;
  steps: string[];
  cost: number; // Kč / porce
  zeroWasteBadge?: string; // PILÍŘ 2: Badge křížové spotřeby / dvojité porce / meal prep
  isCookOnceChild?: boolean; // Je to ohřátá porce z předchozího dne
  mealPrepBatchSize?: number; // Celkový počet dní/porcí v krabičkové várce
  mealPrepDayIndex?: number; // 1 = den vaření várky, 2..N = ohřev/krabička
  mealPrepStartDayName?: string; // Název dne vaření várky (např. pondělí)
  isFavorite?: boolean; // Je v oblíbených receptech uživatele
  isCustom?: boolean; // Vlastní recept přidaný uživatelem
}

export interface DayPlan {
  day: number;
  meals: PlannedMeal[];
  totals: Nutrition;
  cost: number; // Kč / osoba / den
}

export type IssueKind = 'kcal' | 'protein' | 'blacklist' | 'slot' | 'llm';

export interface ValidationIssue {
  level: 'error' | 'warning' | 'info';
  kind: IssueKind;
  day?: number;
  message: string;
}

export interface MealPlan {
  createdAt: string;
  source: 'local' | 'llm';
  targets: Nutrition;
  profileSnapshot: UserProfile;
  days: DayPlan[];
  issues: ValidationIssue[];
}
