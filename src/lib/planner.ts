import { NUTRITION_DB, type ScalingRole } from '../data/nutritionDb';
import { RECIPES } from '../data/recipes';
import type {
  DayPlan,
  Deal,
  MealPlan,
  MealPrepSlot,
  MealSlot,
  Nutrition,
  PlannedIngredient,
  PlannedMeal,
  Recipe,
  RecipeType,
  UserProfile,
  ValidationIssue,
} from '../types';
import { blockingTerm, getEffectiveBlacklist, isBlacklisted, normalize } from './blacklist';
import {
  SLOT_CONFIG,
  SLOT_LABEL,
  computeTargets,
  normalizeMacroSplit,
  resolveCookingMode,
  resolveMealPrepDays,
  resolveMealPrepSlots,
} from './presets';

// ---------------------------------------------------------------------------
// Pomocné funkce
// ---------------------------------------------------------------------------

/** Deterministický PRNG (mulberry32) – stejný seed = stejný jídelníček. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ZERO: Nutrition = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export function sumNutrition(items: Nutrition[]): Nutrition {
  return items.reduce(
    (a, b) => ({
      kcal: a.kcal + b.kcal,
      protein: a.protein + b.protein,
      carbs: a.carbs + b.carbs,
      fat: a.fat + b.fat,
    }),
    { ...ZERO },
  );
}

export function roundNutrition(n: Nutrition): Nutrition {
  return {
    kcal: Math.round(n.kcal),
    protein: Math.round(n.protein * 10) / 10,
    carbs: Math.round(n.carbs * 10) / 10,
    fat: Math.round(n.fat * 10) / 10,
  };
}

/**
 * Deterministický výpočet nutričních hodnot z referenčního slovníku NUTRITION_DB.
 */
export function nutritionFor(key: string, grams: number): Nutrition {
  const item = NUTRITION_DB[key];
  if (!item) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const f = grams / 100;
  return {
    kcal: item.per100.kcal * f,
    protein: item.per100.protein * f,
    carbs: item.per100.carbs * f,
    fat: item.per100.fat * f,
  };
}

export function recipeNutrition(recipe: Recipe, factor = 1): Nutrition {
  return sumNutrition(recipe.ingredients.map((i) => nutritionFor(i.key, i.grams * factor)));
}

const proteinShare = (n: Nutrition): number => (n.kcal > 0 ? (n.protein * 4) / n.kcal : 0);

export const slotType = (slot: MealSlot): RecipeType =>
  slot === 'breakfast' ? 'breakfast' : slot.startsWith('snack') ? 'snack' : 'main';

/** Nejlevnější aktivní akce pro každou surovinu (Kč/g), volitelně filtrovaná dle vybraných supermarketů. */
export function buildDealIndex(deals: Deal[], stores?: string[]): Map<string, Deal> {
  const allowedDeals = stores && stores.length > 0 ? deals.filter((d) => stores.includes(d.store)) : deals;
  const idx = new Map<string, Deal>();
  for (const rawDeal of allowedDeals) {
    if (!rawDeal.ingredientKey || !NUTRITION_DB[rawDeal.ingredientKey]) continue;
    const dbItem = NUTRITION_DB[rawDeal.ingredientKey];
    // Pokud leták obsahuje obří 5kg/10kg pytel (např. brambory 10 kg), přepočteme na běžné 2kg balení
    const d: Deal =
      rawDeal.packGrams > 2500
        ? {
            ...rawDeal,
            price: Math.round((rawDeal.price / rawDeal.packGrams) * 2000 * 10) / 10,
            originalPrice: rawDeal.originalPrice
              ? Math.round((rawDeal.originalPrice / rawDeal.packGrams) * 2000 * 10) / 10
              : undefined,
            packGrams: 2000,
            unitLabel: '2 kg',
          }
        : rawDeal;
    // Ochrana proti „falešným akcím“ (> 100 % běžné ceny, které by jídlo zdražily) i zkreslené gramáži (< 25 % běžné ceny)
    if (dbItem.pricePerKg > 0) {
      const dealPerKg = (d.price / d.packGrams) * 1000;
      if (dealPerKg > dbItem.pricePerKg || dealPerKg < dbItem.pricePerKg * 0.25) {
        continue;
      }
    }
    const cur = idx.get(d.ingredientKey!);
    if (!cur || d.price / d.packGrams < cur.price / cur.packGrams) idx.set(d.ingredientKey!, d);
  }
  return idx;
}

/** Recept je povolen, pokud žádná surovina ani název neodpovídá blacklistu. */
export function isRecipeAllowed(recipe: Recipe, blacklist: string[]): boolean {
  if (blacklist.length === 0) return true;
  const name = normalize(recipe.name);
  if (blacklist.some((t) => normalize(t) && name.includes(normalize(t)))) return false;
  return recipe.ingredients.every((ri) => {
    const ing = NUTRITION_DB[ri.key];
    return !ing || !isBlacklisted(ing, blacklist);
  });
}

/** Podíl (vážený běžnou cenou) surovin receptu, které jsou právě v akci. 0–1 */
export function saleCoverage(recipe: Recipe, dealIndex: Map<string, Deal>): number {
  let total = 0;
  let onSale = 0;
  for (const ri of recipe.ingredients) {
    const ing = NUTRITION_DB[ri.key];
    if (!ing) continue;
    const cost = (ri.grams / 1000) * ing.pricePerKg;
    total += cost;
    if (dealIndex.has(ri.key)) onSale += cost;
  }
  return total > 0 ? onSale / total : 0;
}

export interface RecipeCostMetrics {
  baseCost: number;
  costPer500Kcal: number;
  /** 0 (drahý recept >= 75 Kč / 500 kcal) až 1 (velmi úsporný <= 15 Kč / 500 kcal) */
  priceScore: number;
  /** Penalizace za drahou neakční surovinu (např. losos, krevety, treska mimo akci), 0 až 0.9 */
  luxuryNonSalePenalty: number;
}

/** Spočítá reálnou cenu receptu (po započtení akcí a domácích zásob zdarma), cenu na 500 kcal a penalizaci za drahé neakční suroviny. */
export function recipeCostMetrics(
  recipe: Recipe,
  dealIndex: Map<string, Deal>,
  homeSet?: Set<string>,
): RecipeCostMetrics {
  let baseCost = 0;
  let luxuryPenalty = 0;
  for (const ri of recipe.ingredients) {
    // Surovinu, kterou už má uživatel doma v lednici, nepočítáme do ceny nákupu ani do penalizace
    if (homeSet?.has(ri.key)) continue;
    const ing = NUTRITION_DB[ri.key];
    const regPricePerKg = ing?.pricePerKg ?? 100;
    const deal = dealIndex.get(ri.key);
    const pricePerGram = deal ? deal.price / deal.packGrams : regPricePerKg / 1000;
    const ingCost = ri.grams * pricePerGram;
    baseCost += ingCost;

    // Drahá hlavní surovina mimo akci (losos, krevety, treska apod., ne malá lžička oleje či koření)
    if (!deal && regPricePerKg >= 280 && ingCost >= 20) {
      luxuryPenalty += 0.55;
    }
  }
  const kcal = Math.max(100, recipeNutrition(recipe).kcal);
  const costPer500Kcal = (baseCost / kcal) * 500;
  const priceScore = Math.min(1, Math.max(0, (75 - costPer500Kcal) / 60));
  return {
    baseCost,
    costPer500Kcal,
    priceScore,
    luxuryNonSalePenalty: Math.min(0.9, luxuryPenalty),
  };
}

export interface SnapResult {
  grams: number;
  displayAmount: string;
}

/**
 * Zajišťuje, že balené suroviny (tvaroh, cottage, tuňák)
 * se VŽDY vaří v přirozených porcích celých nebo půlek balení (např. 1 celé balení 250 g,
 * 1/2 balení 125 g), aby v lednici nezůstávaly zkažené zbytky typu 30 g tvarohu.
 */
export function getPackagedSnap(key: string, grams: number): SnapResult | null {
  // Tvaroh (standardní české balení 250 g ve vaničce či alobalu nebo půlka 125 g)
  if (key === 'tvaroh' || key === 'tvaroh_light') {
    if (grams < 45) return null;
    if (grams < 190) return { grams: 125, displayAmount: '1/2 balení (125 g)' };
    if (grams < 380) return { grams: 250, displayAmount: '1 celé balení (250 g)' };
    return { grams: 500, displayAmount: '2 celá balení (500 g)' };
  }

  // Cottage sýr (standardní kelímek 180 g nebo půlka 90 g)
  if (key === 'cottage') {
    if (grams < 40) return null;
    if (grams < 135) return { grams: 90, displayAmount: '1/2 kelímku (90 g)' };
    if (grams < 270) return { grams: 180, displayAmount: '1 celý kelímek (180 g)' };
    return { grams: 360, displayAmount: '2 celé kelímky (360 g)' };
  }

  // Tofu (standardní české balení 180 g nebo půlka 90 g)
  if (key === 'tofu' || key === 'uzene_tofu') {
    if (grams < 40) return null;
    if (grams < 135) return { grams: 90, displayAmount: '1/2 balení (90 g)' };
    if (grams < 270) return { grams: 180, displayAmount: '1 celé balení (180 g)' };
    return { grams: 360, displayAmount: '2 celá balení (360 g)' };
  }

  // Tuňák (standardní konzerva 130 g pevný podíl)
  if (key === 'tunak') {
    if (grams < 50) return null;
    if (grams < 195) return { grams: 130, displayAmount: '1 konzerva (130 g)' };
    return { grams: 260, displayAmount: '2 konzervy (260 g)' };
  }

  return null;
}

const PACKAGED_STEPS: Record<string, { minSnap: number; steps: number[] }> = {
  tvaroh: { minSnap: 45, steps: [125, 250, 500] },
  tvaroh_light: { minSnap: 45, steps: [125, 250, 500] },
  cottage: { minSnap: 40, steps: [90, 180, 360] },
  tofu: { minSnap: 40, steps: [90, 180, 360] },
  uzene_tofu: { minSnap: 40, steps: [90, 180, 360] },
  tunak: { minSnap: 50, steps: [130, 260] },
};

function isPackagedSnapKey(key: string): boolean {
  return key in PACKAGED_STEPS;
}

export function roundGrams(key: string, grams: number): number {
  const snap = getPackagedSnap(key, grams);
  if (snap) return snap.grams;

  const ing = NUTRITION_DB[key];
  if (ing?.pieceGrams) {
    if (key === 'vejce') {
      return Math.max(1, Math.round(grams / ing.pieceGrams)) * ing.pieceGrams;
    }
    const half = ing.pieceGrams / 2;
    const halfSteps = Math.max(1, Math.round(grams / half));
    return Math.round(halfSteps * half);
  }
  const rounded = grams < 20 ? Math.max(1, Math.round(grams)) : Math.round(grams / 5) * 5;
  const postSnap = getPackagedSnap(key, rounded);
  return postSnap ? postSnap.grams : rounded;
}

export function displayAmount(key: string, grams: number): string {
  const snap = getPackagedSnap(key, grams);
  if (snap) return snap.displayAmount;

  const ing = NUTRITION_DB[key];
  if (ing?.pieceGrams) {
    const pcs = Math.round((grams / ing.pieceGrams) * 10) / 10;
    if (pcs === 0.5) return `1/2 ks (${grams} g)`;
    return `${Math.round(pcs)} ks (${grams} g)`;
  }
  return `${grams} g`;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const STRICT_LUXURY_CAP_KEYS = new Set([
  'sunka',
  'tunak',
  'losos',
  'krevety',
  'treska',
  'eidam',
  'spenat',
  'boruvky',
]);

function computeCapMultiplier(mealsPerDay: number, targetKcal: number): number {
  if (mealsPerDay === 1) return Math.max(3.6, targetKcal / 420);
  if (mealsPerDay === 2) return Math.max(1.8, (targetKcal * 0.55) / 480);
  const refKcal = mealsPerDay === 3 ? 2100 : mealsPerDay === 4 ? 2450 : 2700;
  return targetKcal > refKcal ? Math.min(2.2, targetKcal / refKcal) : 1;
}

function effectiveMaxCap(key: string, rawMax: number, capMultiplier: number, keepStrictLuxury = true): number {
  if (keepStrictLuxury && STRICT_LUXURY_CAP_KEYS.has(key)) return rawMax;
  return Math.round(rawMax * capMultiplier);
}

function clampRespectingPackSnap(key: string, grams: number, minCap: number, maxCap: number): number {
  const spec = PACKAGED_STEPS[key];
  if (!spec) return clamp(grams, minCap, maxCap);
  const clamped = clamp(grams, minCap, maxCap);
  if (clamped < spec.minSnap) return clamped;
  let chosen = spec.steps[0];
  for (const step of spec.steps) {
    if (step <= maxCap && step <= clamped) {
      chosen = step;
    }
  }
  return chosen;
}

/**
 * Striktní kulinářské stropy pro 1 osobu na 1 porci.
 * Zabraňuje absurdním porcím jako 800 g brambor nebo 450 g kuřecích prsou.
 */
export const PORTION_CAPS: Record<string, { min: number; max: number }> = {
  // Maso & drůbež & ryby (max 240 - 260 g na 1 porci pro dospělého/sportovce)
  kureci_prsa: { min: 25, max: 260 },
  kureci_stehna: { min: 25, max: 250 },
  kruti_prsa: { min: 25, max: 260 },
  hovezi_mlete: { min: 25, max: 250 },
  mlete_mix: { min: 25, max: 240 },
  veprova_panenka: { min: 25, max: 250 },
  veprova_krkovice: { min: 25, max: 230 },
  veprova_kyta: { min: 25, max: 250 },
  sunka: { min: 20, max: 90 },
  losos: { min: 20, max: 180 },
  treska: { min: 25, max: 200 },
  krevety: { min: 20, max: 180 },
  tunak: { min: 20, max: 130 },
  tofu: { min: 25, max: 250 },
  uzene_tofu: { min: 25, max: 250 },
  sojove_mleko: { min: 50, max: 320 },

  // Přílohy (brambory max 350 g, suché přílohy max 120 g)
  brambory: { min: 25, max: 350 },
  batata: { min: 25, max: 320 },
  ryze: { min: 15, max: 120 },
  testoviny: { min: 15, max: 120 },
  celozrnne_testoviny: { min: 15, max: 120 },
  ryzove_nudle: { min: 15, max: 115 },
  kuskus: { min: 15, max: 115 },
  quinoa: { min: 15, max: 115 },
  bulgur: { min: 15, max: 120 },
  cocka: { min: 15, max: 115 },
  cizrna: { min: 20, max: 200 },
  fazole_cervene: { min: 30, max: 260 },
  vlocky: { min: 15, max: 110 },
  chleb: { min: 20, max: 140 },
  tortilla: { min: 25, max: 140 },

  // Mléčné & vejce
  vejce: { min: 55, max: 220 }, // 1 až 4 ks vejce (220g)
  tvaroh: { min: 25, max: 320 },
  tvaroh_light: { min: 25, max: 320 },
  skyr: { min: 25, max: 350 },
  cottage: { min: 20, max: 260 },
  eidam: { min: 10, max: 60 },
  balkansky_syr: { min: 15, max: 90 },
  mleko: { min: 25, max: 280 },
  maslo: { min: 3, max: 25 },

  // Tuky & ořechy
  olivovy_olej: { min: 3, max: 25 },
  arasidove_maslo: { min: 5, max: 40 },
  vlasske_orechy: { min: 5, max: 40 },
  chia_seminka: { min: 4, max: 25 },
  avokado: { min: 15, max: 120 },
  pesto: { min: 5, max: 40 },

  // Zelenina & ovoce
  brokolice: { min: 15, max: 240 },
  paprika: { min: 15, max: 180 },
  rajcata: { min: 15, max: 190 },
  rajcata_pasirovana: { min: 15, max: 220 },
  okurka: { min: 15, max: 180 },
  spenat: { min: 10, max: 100 },
  cuketa: { min: 15, max: 220 },
  zampiony: { min: 15, max: 160 },
  kukurice: { min: 20, max: 150 },
  susena_rajcata: { min: 5, max: 50 },
  cibule: { min: 5, max: 70 },
  cesnek: { min: 2, max: 15 },
  mrkev: { min: 15, max: 160 },
  hrasek: { min: 15, max: 150 },
  fazolky: { min: 15, max: 190 },
  banan: { min: 30, max: 170 },
  jablko: { min: 30, max: 170 },
  boruvky: { min: 15, max: 100 },
  med: { min: 3, max: 25 },
  kokosove_mleko: { min: 15, max: 150 },
  sojova_omacka: { min: 3, max: 25 },
};

export function cleanAndMergeSteps(rawSteps: string[]): string[] {
  if (!rawSteps || rawSteps.length === 0) return [];
  const merged: string[] = [];
  for (const step of rawSteps) {
    const trimmed = step.trim();
    if (!trimmed) continue;
    const firstChar = trimmed[0];
    const isContinuation =
      firstChar &&
      firstChar === firstChar.toLowerCase() &&
      firstChar !== firstChar.toUpperCase() &&
      !/^https?:\/\//i.test(trimmed);

    if (isContinuation && merged.length > 0) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${trimmed}`;
    } else {
      merged.push(trimmed);
    }
  }
  return merged;
}

/**
 * PILÍŘ 1: Proporcionální škálování surovin
 * Škáluje gramáže specificky podle role suroviny:
 * - carb_side (přílohy jako rýže, brambory, těstoviny, vločky, chléb) reagují na carbScale
 * - protein_source (maso, tvaroh, vejce, tofu, sýr) reagují na proteinScale
 * - ostatní reagují na celkový factor
 */
export function materializeMeal(
  recipe: Recipe,
  factor: number,
  slot: MealSlot,
  dealIndex: Map<string, Deal>,
  carbScale = 1,
  proteinScale = 1,
  zeroWasteBadge?: string,
  isCookOnceChild?: boolean,
  isFavorite?: boolean,
  capMultiplier = 1,
  keepStrictLuxury = true,
): PlannedMeal {
  const ingredients: PlannedIngredient[] = recipe.ingredients.map((ri) => {
    const dbItem = NUTRITION_DB[ri.key];
    const role: ScalingRole = dbItem?.scalingRole ?? 'veg';

    let specificScale = 1;
    if (role === 'carb_side') specificScale = carbScale;
    else if (role === 'protein_source') specificScale = proteinScale;

    // Zelenina, ovoce a pasírovaná rajčata drží přirozenou kulinářskou porci (škálují se jen při 1–2 jídlech denně)
    const effectiveFactor =
      role === 'veg' || ri.key === 'rajcata_pasirovana'
        ? clamp(factor, 0.85, 1.15 * Math.min(2.2, keepStrictLuxury ? 1 : capMultiplier))
        : factor;

    const targetGrams = ri.grams * effectiveFactor * specificScale;
    let grams = roundGrams(ri.key, targetGrams);
    const cap = PORTION_CAPS[ri.key];
    if (cap) {
      const maxCap = effectiveMaxCap(ri.key, cap.max, capMultiplier, keepStrictLuxury);
      grams = clampRespectingPackSnap(ri.key, grams, cap.min, maxCap);
    }
    const deal = dealIndex.get(ri.key);
    const pricePerKg = dbItem?.pricePerKg ?? 100;
    const pricePerGram = deal ? deal.price / deal.packGrams : pricePerKg / 1000;

    return {
      key: ri.key,
      name: dbItem?.name ?? ri.key,
      grams,
      displayAmount: displayAmount(ri.key, grams),
      shopCategory: dbItem?.shopCategory ?? 'ostatni',
      cost: Math.round(grams * pricePerGram * 100) / 100,
      isPantryStaple: dbItem?.isPantryStaple ?? false,
      deal: deal
        ? {
            id: deal.id,
            store: deal.store,
            price: deal.price,
            originalPrice: deal.originalPrice,
            packGrams: deal.packGrams,
            unitLabel: deal.unitLabel,
          }
        : undefined,
    };
  });

  const nutrition = roundNutrition(sumNutrition(ingredients.map((i) => nutritionFor(i.key, i.grams))));
  const cost = Math.round(ingredients.reduce((s, i) => s + i.cost, 0) * 100) / 100;

  return {
    slot,
    slotLabel: SLOT_LABEL[slot],
    recipeId: recipe.id,
    name: recipe.name,
    prepMinutes: recipe.prepMinutes,
    nutrition,
    ingredients,
    seasoning: recipe.seasoning,
    chefTip: recipe.chefTip,
    steps: cleanAndMergeSteps(recipe.steps),
    cost,
    zeroWasteBadge,
    isCookOnceChild,
    isFavorite,
    isCustom: recipe.isCustom,
  };
}

/**
 * Převede surový recept na PlannedMeal pro zobrazení v modalu receptu.
 */
export function recipeToPlannedMeal(recipe: Recipe, deals: Deal[] = [], stores?: string[]): PlannedMeal {
  const dealIndex = buildDealIndex(deals, stores);
  const slot: MealSlot = recipe.type === 'breakfast' ? 'breakfast' : recipe.type === 'snack' ? 'snack1' : 'lunch';
  return materializeMeal(recipe, 1, slot, dealIndex);
}

// ---------------------------------------------------------------------------
// Zero-Waste pomocníci (Křížová spotřeba & štítky)
// ---------------------------------------------------------------------------

interface LeftoverTracker {
  key: string;
  name: string;
  dayProduced: number;
  remainingGrams: number;
}

/**
 * Přiřadí badge křížové spotřeby jídlům, která využívají načatá balení z minulých dnů.
 */
function applyZeroWasteBadges(days: DayPlan[], _cookOnceEatTwice?: boolean): void {
  // Sledujeme načaté balení napříč dny
  const activeLeftovers: LeftoverTracker[] = [];

  for (let dIdx = 0; dIdx < days.length; dIdx++) {
    const day = days[dIdx];
    const dayNum = day.day;

    for (const meal of day.meals) {
      if (meal.zeroWasteBadge) continue; // pokud už má badge z Cook Once

      // Zkontroluj, zda jídlo spotřebovává surovinu z předchozích 1–2 dnů
      for (const ing of meal.ingredients) {
        const leftoverIdx = activeLeftovers.findIndex(
          (l) => l.key === ing.key && dayNum - l.dayProduced >= 1 && dayNum - l.dayProduced <= 2,
        );
        if (leftoverIdx >= 0) {
          const l = activeLeftovers[leftoverIdx];
          const dayName = l.dayProduced === dayNum - 1 ? 'ze včerejška' : `ze dne ${l.dayProduced}`;
          const isTvaroh = l.key.includes('tvaroh');
          const portionText = isTvaroh ? 'zbylou 1/2 balení tvarohu' : `zbylé balení (${l.name})`;
          meal.zeroWasteBadge = `♻️ Spotřebuje ${portionText} ${dayName} — nulový odpad!`;
          activeLeftovers.splice(leftoverIdx, 1);
          break;
        }
      }

      // Zkontroluj, zda toto jídlo nezanechalo otevřené balení pro další dny
      for (const ing of meal.ingredients) {
        const dbItem = NUTRITION_DB[ing.key];
        if (!dbItem || dbItem.isPantryStaple) continue;
        const pack = dbItem.defaultPackGrams;
        const remainder = ing.grams % pack;
        if (remainder > 30 && pack - remainder > 40) {
          activeLeftovers.push({
            key: ing.key,
            name: dbItem.name,
            dayProduced: dayNum,
            remainingGrams: pack - remainder,
          });
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Generátor
// ---------------------------------------------------------------------------

export interface GenerateOptions {
  seed?: number;
  recipes?: Recipe[];
}

const DAY_GENITIVE = ['z pondělí', 'z úterý', 'ze středy', 'ze čtvrtka', 'z pátku', 'ze soboty', 'z neděle'];

/**
 * Lokální (deterministický) generátor jídelníčku implementující 4 pilíře:
 *  1. Deterministická nutriční matematika & proporcionální škálování příloh a bílkovin (tolerance <= 5 %)
 *  2. Zero-waste křížová spotřeba balení + volba "Vařit oběd na 2 dny" (Cook Once, Eat Twice)
 *  3. Pokrytí akcemi s filtrem supermarketů
 *  4. Podpora pro výměnu jednotlivých jídel (swapMeal)
 */
export function generateMealPlan(profile: UserProfile, deals: Deal[], opts: GenerateOptions = {}): MealPlan {
  const rng = createRng(opts.seed ?? Date.now());
  const effectiveBlacklist = getEffectiveBlacklist(profile.diet, profile.blacklist);
  const hiddenSet = new Set(profile.hiddenRecipeIds ?? []);
  const allCatalog = [...(profile.customRecipes ?? []), ...(opts.recipes ?? RECIPES)];
  const recipes = allCatalog.filter((r) => !hiddenSet.has(r.id) && isRecipeAllowed(r, effectiveBlacklist));
  const favSet = new Set(profile.favoriteRecipeIds ?? []);
  const homeSet = new Set([
    ...(profile.homeIngredients ?? []),
    ...Object.entries(profile.homeStock ?? {})
      .filter(([, g]) => g > 0)
      .map(([k]) => k),
  ]);
  const isMeatKey = (key: string) => {
    if (key === 'tunak') return false;
    const cat = NUTRITION_DB[key]?.shopCategory;
    return cat === 'maso' || cat === 'ryby';
  };
  const maxMeats = profile.days <= 3 ? 2 : 3;
  const chosenMeats = new Set<string>();
  for (const key of homeSet) {
    if (isMeatKey(key) && chosenMeats.size < maxMeats) {
      chosenMeats.add(key);
    }
  }
  const dealIndex = buildDealIndex(deals, profile.stores);
  const targets = computeTargets(profile);
  const slots = SLOT_CONFIG[profile.mealsPerDay] ?? SLOT_CONFIG[4];
  const keepStrictLuxury = profile.mealsPerDay >= 3;
  const capMultiplier = computeCapMultiplier(profile.mealsPerDay, targets.kcal);
  const maxFactor = profile.mealsPerDay === 1 ? 8 : profile.mealsPerDay === 2 ? 5 : 3.6;
  const normMacros = normalizeMacroSplit(profile.macros);
  const targetPShare = normMacros.protein / 100;
  const usage = new Map<string, number>();
  const weeklyIngredients = new Set<string>(homeSet);
  const openPackageQueue: { key: string; day: number }[] = [];
  const issues: ValidationIssue[] = [];
  const days: DayPlan[] = [];

  const coverage = new Map(recipes.map((r) => [r.id, saleCoverage(r, dealIndex)]));
  const costMetrics = new Map(recipes.map((r) => [r.id, recipeCostMetrics(r, dealIndex, homeSet)]));
  const pshare = new Map(recipes.map((r) => [r.id, proteinShare(recipeNutrition(r))]));

  const score = (r: Recipe, dayNum: number): number => {
    const ps = pshare.get(r.id) ?? 0;
    const diff = ps >= targetPShare ? (ps - targetPShare) * 0.4 : targetPShare - ps;
    const proteinScore = 1 - Math.min(1, diff / 0.2);
    const sale = coverage.get(r.id) ?? 0;
    const cm = costMetrics.get(r.id);
    const priceScore = cm?.priceScore ?? 0.5;
    const usedCount = usage.get(r.id) ?? 0;
    const variety = usedCount * 0.85;

    // Bonus za oblíbená / vlastní jídla uživatele – zařadíme je přednostně a přizpůsobíme slevám a kaloriím
    const isFav = favSet.has(r.id) || r.isCustom;
    const favBonus = isFav ? (usedCount === 0 ? 1.25 : usedCount === 1 ? 0.35 : 0) : 0;
    const luxuryPenalty = isFav ? 0 : (cm?.luxuryNonSalePenalty ?? 0);

    // Bonus za suroviny, které už má uživatel doma
    let homeMatchCount = 0;
    if (homeSet.size > 0) {
      for (const ing of r.ingredients) {
        if (homeSet.has(ing.key)) homeMatchCount++;
      }
    }
    const homeBonus = homeMatchCount > 0 ? 0.75 * (homeMatchCount / Math.max(1, r.ingredients.length)) : 0;

    // Konsolidace masa a ryb (max 2–3 druhy za období, aby se nekupovalo 50 g od každého)
    const recipeMeatIngs = r.ingredients.filter((i) => isMeatKey(i.key));
    let meatScore = 0;
    if (recipeMeatIngs.length > 0) {
      const reusesMeat = recipeMeatIngs.some((m) => chosenMeats.has(m.key));
      const newMeats = recipeMeatIngs.filter((m) => !chosenMeats.has(m.key));
      if (reusesMeat) meatScore += targetPShare >= 0.32 ? 0.35 : 0.75;
      if (chosenMeats.size >= maxMeats && newMeats.length > 0 && !isFav) {
        meatScore -= targetPShare >= 0.32 ? 0.5 : 50;
      } else if (targetPShare < 0.32 && newMeats.some((m) => m.grams < 70) && !isFav) {
        // Malá gramáž masa jako přízdoba (20–50 g v toastu/muffinu) nemá zabrat slot pro druh masa
        meatScore -= 2.0;
      }
    }

    // Bonus za křížovou spotřebu otevřených balení z předchozích dnů (zastropovaný na max 0.25)
    let zeroWasteBonus = 0;
    for (const open of openPackageQueue) {
      if (dayNum - open.day <= 2 && r.ingredients.some((i) => i.key === open.key)) {
        zeroWasteBonus = Math.min(0.25, zeroWasteBonus + 0.25);
      }
    }

    // Sdílení surovin napříč týdnem – snižuje přebytky celých balení u pokladny bez ztráty pestrosti
    let basketSharingScore = 0;
    if (weeklyIngredients.size > 0 && dayNum >= 2) {
      let nonPantry = 0;
      let reused = 0;
      let newPackCount = 0;
      for (const ing of r.ingredients) {
        const dbItem = NUTRITION_DB[ing.key];
        if (!dbItem || dbItem.isPantryStaple) continue;
        nonPantry++;
        if (weeklyIngredients.has(ing.key)) {
          reused++;
        } else if (dbItem.defaultPackGrams >= 150) {
          newPackCount++;
        }
      }
      if (nonPantry > 0) {
        basketSharingScore += 0.32 * (reused / nonPantry);
        if (!isFav) {
          basketSharingScore -= Math.min(0.24, newPackCount * 0.06);
        }
      }
    }

    return (
      0.35 * sale +
      0.55 * priceScore +
      0.35 * proteinScore +
      zeroWasteBonus +
      basketSharingScore +
      favBonus +
      homeBonus +
      meatScore +
      0.15 * rng() -
      luxuryPenalty -
      variety
    );
  };

  const cookingMode = resolveCookingMode(profile);
  const mealPrepDays = resolveMealPrepDays(profile);
  const mealPrepSlotsSet = new Set<MealPrepSlot>(resolveMealPrepSlots(profile));

  let previousLunchMeal: PlannedMeal | undefined;
  let activeMealPrepBlock: Partial<Record<MealSlot, { meal: PlannedMeal; startDay: number; batchSize: number }>> = {};

  const pinnedRecipes = profile.pinnedRecipes ?? {};

  for (let d = 1; d <= profile.days; d++) {
    const chosen: (Recipe | undefined)[] = slots.map(() => undefined);
    const usedToday = new Set<string>();
    const pinnedSlotSet = new Set<MealSlot>();

    const blockStartDay = Math.floor((d - 1) / mealPrepDays) * mealPrepDays + 1;
    const dayInBlock = d - blockStartDay + 1;
    const actualBatchSize = Math.min(mealPrepDays, profile.days - blockStartDay + 1);
    if (cookingMode === 'meal-prep' && dayInBlock === 1) {
      activeMealPrepBlock = {};
    }

    // PILÍŘ 2: Cook Once, Eat Twice – Sudé dny mohou znovu použít oběd z předchozího dne
    const isCookOnceDay = cookingMode === 'cook-once' && d % 2 === 0 && !!previousLunchMeal;

    const isFixedSlot = (slot: MealSlot): boolean => {
      if (slot === 'lunch' && isCookOnceDay) return true;
      if (cookingMode === 'meal-prep' && dayInBlock >= 2 && !!activeMealPrepBlock[slot]) return true;
      return false;
    };

    const isMealPrepCookSlot = (slot: MealSlot): boolean =>
      cookingMode === 'meal-prep' && dayInBlock === 1 && mealPrepSlotsSet.has(slot as MealPrepSlot);

    slots.forEach(({ slot }, i) => {
      if (isFixedSlot(slot)) {
        return;
      }

      // Uživatelem zamknutá stálice pro tento chod (např. stejná snídaně/svačina každý den)
      const pinnedId = pinnedRecipes[slot];
      if (pinnedId) {
        const pinnedRecipe = recipes.find((r) => r.id === pinnedId);
        if (pinnedRecipe) {
          chosen[i] = pinnedRecipe;
          usedToday.add(pinnedRecipe.id);
          pinnedSlotSet.add(slot);
          for (const ing of pinnedRecipe.ingredients) {
            if (isMeatKey(ing.key)) chosenMeats.add(ing.key);
          }
          return;
        }
      }

      const candidates = recipes.filter((r) => r.type === slotType(slot) && !usedToday.has(r.id));
      const slotPool = isMealPrepCookSlot(slot)
        ? (() => {
            const mp = candidates.filter((r) => r.mealPrep);
            return mp.length > 0 ? mp : candidates;
          })()
        : candidates;

      if (slotPool.length === 0) {
        issues.push({
          level: 'error',
          kind: 'slot',
          day: d,
          message: `Pro „${SLOT_LABEL[slot]}“ nezbyl žádný recept – zkontrolujte blacklist.`,
        });
        return;
      }
      const scored = slotPool.map((r) => ({ r, s: score(r, d) }));
      const best = scored.reduce((a, b) => (b.s > a.s ? b : a)).r;
      chosen[i] = best;
      usedToday.add(best.id);
      for (const ing of best.ingredients) {
        if (isMeatKey(ing.key)) chosenMeats.add(ing.key);
      }
    });

    // --- Optimalizace bílkovin výběrem alternativních receptů (s penalizací opakování!) ---
    const fixedProteinForSlot = (slot: MealSlot): number => {
      if (slot === 'lunch' && isCookOnceDay && previousLunchMeal) return previousLunchMeal.nutrition.protein;
      if (cookingMode === 'meal-prep' && dayInBlock >= 2 && activeMealPrepBlock[slot]) {
        return activeMealPrepBlock[slot]!.meal.nutrition.protein;
      }
      return 0;
    };
    const estProtein = () =>
      chosen.reduce(
        (s, r, i) =>
          s +
          (isFixedSlot(slots[i].slot)
            ? fixedProteinForSlot(slots[i].slot)
            : r
              ? (targets.kcal * slots[i].share * (pshare.get(r.id) ?? 0)) / 4
              : 0),
        0,
      );
    let guard = slots.length;
    while (estProtein() < targets.protein * (targetPShare >= 0.32 ? 1.0 : 0.95) && guard-- > 0) {
      const order = chosen
        .map((r, i) => ({ i, ps: r ? pshare.get(r.id) ?? 0 : 1 }))
        .sort((a, b) => a.ps - b.ps);
      let swapped = false;
      for (const { i, ps } of order) {
        const curSlot = slots[i].slot;
        if (isFixedSlot(curSlot)) continue;
        // Nepřepisuj zamknutou stálici, oblíbené nebo vlastní jídlo uživatele
        if (pinnedSlotSet.has(curSlot)) continue;
        if (chosen[i] && (favSet.has(chosen[i]!.id) || chosen[i]!.isCustom)) continue;
        const rawAltPool = recipes.filter(
          (r) => r.type === slotType(curSlot) && !usedToday.has(r.id) && (pshare.get(r.id) ?? 0) > ps + 0.01,
        );
        const filteredAltPool = isMealPrepCookSlot(curSlot)
          ? (() => {
              const mp = rawAltPool.filter((r) => r.mealPrep);
              return mp.length > 0 ? mp : rawAltPool;
            })()
          : rawAltPool;
        const altScore = (r: Recipe) => {
          const cm = costMetrics.get(r.id);
          const isFavAlt = favSet.has(r.id) || !!r.isCustom;
          return (
            (pshare.get(r.id) ?? 0) * 0.72 +
            (cm?.priceScore ?? 0.5) * 0.18 +
            (coverage.get(r.id) ?? 0) * 0.1 -
            (isFavAlt ? 0 : (cm?.luxuryNonSalePenalty ?? 0) * 0.25) -
            (usage.get(r.id) ?? 0) * 0.05
          );
        };
        const alt = filteredAltPool.sort((a, b) => altScore(b) - altScore(a))[0];
        if (alt) {
          if (chosen[i]) usedToday.delete(chosen[i]!.id);
          chosen[i] = alt;
          usedToday.add(alt.id);
          swapped = true;
          break;
        }
      }
      if (!swapped) break;
    }

    chosen.forEach((r) => {
      if (!r) return;
      usage.set(r.id, (usage.get(r.id) ?? 0) + 1);
      for (const ing of r.ingredients) {
        weeklyIngredients.add(ing.key);
        if (isMeatKey(ing.key)) {
          chosenMeats.add(ing.key);
        }
      }
    });

    // --- PILÍŘ 1: Škálování porcí a gramáží na kalorický cíl ---
    let factors = chosen.map((r, i) =>
      r ? clamp((targets.kcal * slots[i].share) / recipeNutrition(r).kcal, 0.25, maxFactor) : 1,
    );
    let carbScales = chosen.map(() => 1);
    let proteinScales = chosen.map(() => 1);

    const buildDayMeals = (): PlannedMeal[] => {
      return slots.map(({ slot }, i) => {
        if (slot === 'lunch' && isCookOnceDay && previousLunchMeal) {
          return {
            ...previousLunchMeal,
            zeroWasteBadge: 'Ohřátá včerejší porce (Ušetřený čas i nákup)',
            isCookOnceChild: true,
          };
        }
        const prepBox = cookingMode === 'meal-prep' && dayInBlock >= 2 ? activeMealPrepBlock[slot] : undefined;
        if (prepBox) {
          const genDay = DAY_GENITIVE[(prepBox.startDay - 1) % 7];
          return {
            ...prepBox.meal,
            zeroWasteBadge: `Krabička ${genDay} (${dayInBlock}/${prepBox.batchSize})`,
            isCookOnceChild: false,
            mealPrepBatchSize: prepBox.batchSize,
            mealPrepDayIndex: dayInBlock,
            mealPrepStartDayName: genDay,
          };
        }
        const recipe = chosen[i];
        if (!recipe) {
          const fallbackRecipe = recipes.find((r) => r.type === slotType(slot)) ?? recipes[0];
          if (!fallbackRecipe) {
            return {
              slot,
              slotLabel: SLOT_LABEL[slot],
              recipeId: `empty-${d}-${slot}`,
              name: 'Žádný recept neodpovídá filtrům',
              prepMinutes: 0,
              nutrition: { ...ZERO },
              ingredients: [],
              steps: [],
              cost: 0,
            };
          }
          return materializeMeal(
            fallbackRecipe,
            1,
            slot,
            dealIndex,
            1,
            1,
            undefined,
            false,
            false,
            capMultiplier,
            keepStrictLuxury,
          );
        }

        let badge: string | undefined;
        let prepBatchSize: number | undefined;
        let prepDayIndex: number | undefined;
        let prepStartName: string | undefined;
        if (cookingMode === 'cook-once' && slot === 'lunch' && d % 2 === 1 && d < profile.days) {
          badge = 'Uvař 2 porce na zítřejší oběd (Cook Once, Eat Twice)';
        } else if (isMealPrepCookSlot(slot) && actualBatchSize > 1) {
          prepBatchSize = actualBatchSize;
          prepDayIndex = 1;
          prepStartName = DAY_GENITIVE[(d - 1) % 7];
          const unit = actualBatchSize < 5 ? 'porce' : 'porcí';
          badge = `Příprava várky (${actualBatchSize} ${unit} do krabiček)`;
        } else if (isMealPrepCookSlot(slot) && actualBatchSize === 1) {
          prepBatchSize = 1;
          prepDayIndex = 1;
          badge = 'Čerstvé · 1 porce (samostatný den)';
        }

        const materialized = materializeMeal(
          recipe,
          factors[i],
          slot,
          dealIndex,
          carbScales[i],
          proteinScales[i],
          badge,
          false,
          favSet.has(recipe.id) || !!recipe.isCustom,
          capMultiplier,
          keepStrictLuxury,
        );

        if (prepBatchSize) {
          return {
            ...materialized,
            mealPrepBatchSize: prepBatchSize,
            mealPrepDayIndex: prepDayIndex,
            mealPrepStartDayName: prepStartName,
          };
        }
        return materialized;
      });
    };

    let meals = buildDayMeals();

    // Deterministické jemné doladění kalorií na přesný cíl dne (tolerance ±2-3 %)
    for (let iter = 0; iter < 5; iter++) {
      const totalNutr = sumNutrition(meals.map((m) => m.nutrition));
      const g = totalNutr.kcal > 0 ? targets.kcal / totalNutr.kcal : 1;
      if (Math.abs(g - 1) <= 0.015) break;
      factors = factors.map((f, i) =>
        isFixedSlot(slots[i].slot) ? f : clamp(f * g, 0.22, maxFactor),
      );
      meals = buildDayMeals();
    }

    // Pokud bílkoviny zaostávají za cílem (< 98 %), proporcionálně navýšíme proteinScales a vyrovnáme kalorie
    const midProtein = sumNutrition(meals.map((m) => m.nutrition)).protein;
    if (midProtein > 0 && midProtein < targets.protein * 0.98) {
      const pBoost = clamp((targets.protein * 1.02) / midProtein, 1.05, 1.6);
      proteinScales = proteinScales.map((ps, i) =>
        isFixedSlot(slots[i].slot) ? ps : clamp(ps * pBoost, 1, 1.7),
      );
      meals = buildDayMeals();
      for (let iter = 0; iter < 4; iter++) {
        const totalKcal = sumNutrition(meals.map((m) => m.nutrition)).kcal;
        const g = totalKcal > 0 ? targets.kcal / totalKcal : 1;
        if (Math.abs(g - 1) <= 0.015) break;
        factors = factors.map((f, i) =>
          isFixedSlot(slots[i].slot) ? f : clamp(f * g, 0.22, maxFactor),
        );
        meals = buildDayMeals();
      }
    }

    // PILÍŘ 1: Finální mikro-doladění příloh nebo bílkovin pro 100% jistotu tolerance ≤ 3 %
    const microTuneSteps: {
      matches: (dbItem: (typeof NUTRITION_DB)[string] | undefined) => boolean;
      fallbackCap: { min: number; max: number };
    }[] = [
      { matches: (d) => d?.scalingRole === 'carb_side' && !d.pieceGrams, fallbackCap: { min: 20, max: 280 } },
      {
        matches: (d) => (d?.scalingRole === 'protein_source' || d?.scalingRole === 'carb_side') && !d.pieceGrams,
        fallbackCap: { min: 25, max: 200 },
      },
      { matches: (d) => !!d && d.per100.kcal >= 40 && !d.pieceGrams, fallbackCap: { min: 15, max: 220 } },
    ];

    for (let pass = 0; pass < 6; pass++) {
      const currentDayKcal = sumNutrition(meals.map((m) => m.nutrition)).kcal;
      const residual = targets.kcal - currentDayKcal;
      if (Math.abs(residual) <= targets.kcal * 0.02) break;

      let adjusted = false;
      for (const step of microTuneSteps) {
        for (let mIdx = 0; mIdx < meals.length; mIdx++) {
          if (isFixedSlot(slots[mIdx].slot)) continue;
          const m = meals[mIdx];
          const ing = m.ingredients.find((candidate) => {
            if (isPackagedSnapKey(candidate.key)) return false;
            const dbItem = NUTRITION_DB[candidate.key];
            if (!step.matches(dbItem)) return false;
            const rawCap = PORTION_CAPS[candidate.key] ?? step.fallbackCap;
            const max = effectiveMaxCap(candidate.key, rawCap.max, capMultiplier, keepStrictLuxury);
            return residual > 0 ? candidate.grams < max : candidate.grams > rawCap.min;
          });
          if (!ing) continue;

          const dbItem = NUTRITION_DB[ing.key]!;
          const rawCap = PORTION_CAPS[ing.key] ?? step.fallbackCap;
          const cap = {
            min: rawCap.min,
            max: effectiveMaxCap(ing.key, rawCap.max, capMultiplier, keepStrictLuxury),
          };
          const kcalPerGram = (dbItem.per100.kcal || 100) / 100;
          const deltaGrams = Math.round(residual / kcalPerGram / 5) * 5;
          const newGrams = clamp(ing.grams + deltaGrams, cap.min, cap.max);
          if (newGrams !== ing.grams) {
            ing.grams = newGrams;
            ing.displayAmount = displayAmount(ing.key, newGrams);
            const pricePerGram = ing.deal ? ing.deal.price / ing.deal.packGrams : dbItem.pricePerKg / 1000;
            ing.cost = Math.round(newGrams * pricePerGram * 100) / 100;
            m.nutrition = roundNutrition(sumNutrition(m.ingredients.map((i) => nutritionFor(i.key, i.grams))));
            m.cost = Math.round(m.ingredients.reduce((s, i) => s + i.cost, 0) * 100) / 100;
            adjusted = true;
            break;
          }
        }
        if (adjusted) break;
      }

      if (!adjusted) break;
    }

    // Ulož oběd pro sudý den Cook Once
    const todayLunch = meals.find((m) => m.slot === 'lunch');
    if (todayLunch && !isCookOnceDay) {
      previousLunchMeal = todayLunch;
    }

    // Ulož krabičkové chody připravené v 1. den aktuálního Meal Prep bloku
    if (cookingMode === 'meal-prep' && dayInBlock === 1 && actualBatchSize > 1) {
      for (const m of meals) {
        if (mealPrepSlotsSet.has(m.slot as MealPrepSlot)) {
          activeMealPrepBlock[m.slot] = { meal: m, startDay: d, batchSize: actualBatchSize };
        }
      }
    }

    // Zaznamenej otevřená poloviční balení do fronty pro další den (a odeber ta, která se dnes spotřebovala)
    const PACKAGED_PERISHABLES = new Set(['tvaroh', 'tvaroh_light', 'cottage', 'tofu', 'uzene_tofu', 'rajcata_pasirovana', 'hovezi_mlete', 'mlete_mix']);
    for (const m of meals) {
      for (const ing of m.ingredients) {
        if (!PACKAGED_PERISHABLES.has(ing.key)) continue;
        const dbItem = NUTRITION_DB[ing.key];
        if (!dbItem) continue;
        const existingIdx = openPackageQueue.findIndex((o) => o.key === ing.key && d - o.day <= 2);
        if (existingIdx >= 0) {
          openPackageQueue.splice(existingIdx, 1);
        } else if (ing.grams % dbItem.defaultPackGrams >= 30) {
          openPackageQueue.push({ key: ing.key, day: d });
        }
      }
    }

    const totals = roundNutrition(sumNutrition(meals.map((m) => m.nutrition)));
    days.push({
      day: d,
      meals,
      totals,
      cost: Math.round(meals.reduce((s, m) => s + m.cost, 0) * 100) / 100,
    });
  }

  // PILÍŘ 2: Doplň křížové štítky na zbylá balení
  applyZeroWasteBadges(days, profile.cookOnceEatTwice);

  const plan: MealPlan = {
    createdAt: new Date().toISOString(),
    source: 'local',
    targets,
    profileSnapshot: profile,
    days,
    issues,
  };

  return { ...plan, issues: [...issues, ...validatePlan(plan, profile)] };
}

// ---------------------------------------------------------------------------
// PILÍŘ 4: Výměna jednoho jídla (swapMeal)
// ---------------------------------------------------------------------------

/**
 * Vymění pouze jedno konkrétní jídlo (slot) ve vybraném dni.
 * - Zachovává vybrané slevy a okolní jídelníček.
 * - Udržuje kalorie a bílkoviny v toleranci ±10 %.
 * - Zachovává integritu celého plánu.
 */
export function swapMeal(
  plan: MealPlan,
  dayNum: number,
  slot: MealSlot,
  profile: UserProfile,
  deals: Deal[],
  seed = Date.now(),
): MealPlan {
  const dayIndex = plan.days.findIndex((d) => d.day === dayNum);
  if (dayIndex < 0) return plan;

  const day = plan.days[dayIndex];
  const mealIndex = day.meals.findIndex((m) => m.slot === slot);
  if (mealIndex < 0) return plan;

  const currentMeal = day.meals[mealIndex];
  const effectiveBlacklist = getEffectiveBlacklist(profile.diet, profile.blacklist);
  const targetType = slotType(slot);

  const dealIndex = buildDealIndex(deals, profile.stores);

  // Všechny vhodné recepty kromě stávajícího (včetně vlastních receptů uživatele, kromě skrytých/smazaných)
  const allCatalog = [...(profile.customRecipes ?? []), ...RECIPES];
  const favSet = new Set(profile.favoriteRecipeIds ?? []);
  const hiddenSet = new Set(profile.hiddenRecipeIds ?? []);
  const baseCandidates = allCatalog.filter(
    (r) =>
      !hiddenSet.has(r.id) &&
      r.type === targetType &&
      r.id !== currentMeal.recipeId &&
      isRecipeAllowed(r, effectiveBlacklist),
  );
  const preferMealPrep =
    resolveCookingMode(profile) === 'meal-prep' &&
    resolveMealPrepSlots(profile).includes(slot as MealPrepSlot);
  const candidates = preferMealPrep
    ? (() => {
        const mp = baseCandidates.filter((r) => r.mealPrep);
        return mp.length > 0 ? mp : baseCandidates;
      })()
    : baseCandidates;

  if (candidates.length === 0) return plan;

  // Vybereme nejvhodnější alternativu (skutečná cena porce + akce + domácí zásoby + oblíbené + náhoda)
  const homeSet = new Set([
    ...(profile.homeIngredients ?? []),
    ...Object.entries(profile.homeStock ?? {})
      .filter(([, g]) => g > 0)
      .map(([k]) => k),
  ]);
  const rng = createRng(seed);
  const scoredCandidates = candidates.map((r) => {
    const isFavCand = favSet.has(r.id) || !!r.isCustom;
    const cm = recipeCostMetrics(r, dealIndex, homeSet);
    const val =
      saleCoverage(r, dealIndex) * 0.4 +
      cm.priceScore * 0.55 +
      (isFavCand ? 0.45 : -cm.luxuryNonSalePenalty * 0.5) +
      rng() * 0.35;
    return { recipe: r, val };
  });
  scoredCandidates.sort((a, b) => b.val - a.val);

  const nextRecipe = scoredCandidates[0].recipe;
  const isFav = favSet.has(nextRecipe.id) || !!nextRecipe.isCustom;

  const mealsCount = day.meals.length || profile.mealsPerDay;
  const keepStrictLuxury = mealsCount >= 3;
  const capMultiplier = computeCapMultiplier(mealsCount, plan.targets.kcal);
  const maxSwapFactor = mealsCount === 1 ? 8 : mealsCount === 2 ? 5 : 3.6;

  const otherMealsKcal = day.meals.reduce((s, m, idx) => (idx === mealIndex ? s : s + m.nutrition.kcal), 0);
  const neededForTarget = Math.max(120, plan.targets.kcal - otherMealsKcal);
  const desiredKcal = clamp(
    neededForTarget,
    currentMeal.nutrition.kcal * 0.7,
    Math.max(currentMeal.nutrition.kcal * 1.35, neededForTarget),
  );

  // Škálování na cílové kalorie slotu
  const baseKcal = recipeNutrition(nextRecipe).kcal;
  let factor = clamp(desiredKcal / (baseKcal || 1), 0.25, maxSwapFactor);

  // Vyměněný chod už není původní Cook Once porcí
  let newMeal = materializeMeal(
    nextRecipe,
    factor,
    slot,
    dealIndex,
    1,
    1,
    undefined,
    false,
    isFav,
    capMultiplier,
    keepStrictLuxury,
  );

  // Iterativní doladění faktoru
  for (let iter = 0; iter < 5; iter++) {
    if (newMeal.nutrition.kcal > 0) {
      const g = desiredKcal / newMeal.nutrition.kcal;
      if (Math.abs(g - 1) <= 0.025) break;
      factor = clamp(factor * g, 0.22, maxSwapFactor);
      newMeal = materializeMeal(
        nextRecipe,
        factor,
        slot,
        dealIndex,
        1,
        1,
        undefined,
        false,
        isFav,
        capMultiplier,
        keepStrictLuxury,
      );
    }
  }

  // Jemné residual doladění flexibilní nebalené suroviny
  const residualKcal = desiredKcal - newMeal.nutrition.kcal;
  if (Math.abs(residualKcal) > desiredKcal * 0.04) {
    const flexIng = newMeal.ingredients.find((i) => {
      if (isPackagedSnapKey(i.key)) return false;
      const db = NUTRITION_DB[i.key];
      return db && db.per100.kcal >= 40 && !db.pieceGrams;
    });
    if (flexIng) {
      const db = NUTRITION_DB[flexIng.key]!;
      const rawCap = PORTION_CAPS[flexIng.key] ?? { min: 20, max: 280 };
      const maxCap = effectiveMaxCap(flexIng.key, rawCap.max + 20, capMultiplier, keepStrictLuxury);
      const delta = Math.round(residualKcal / (db.per100.kcal / 100) / 5) * 5;
      const newG = clamp(flexIng.grams + delta, rawCap.min, maxCap);
      flexIng.grams = newG;
      flexIng.displayAmount = displayAmount(flexIng.key, newG);
      const pricePerGram = flexIng.deal ? flexIng.deal.price / flexIng.deal.packGrams : db.pricePerKg / 1000;
      flexIng.cost = Math.round(newG * pricePerGram * 100) / 100;
      newMeal.nutrition = roundNutrition(sumNutrition(newMeal.ingredients.map((i) => nutritionFor(i.key, i.grams))));
      newMeal.cost = Math.round(newMeal.ingredients.reduce((s, i) => s + i.cost, 0) * 100) / 100;
    }
  }

  // Vytvoříme nemutující kopii všech dnů a jídel (vyčistíme staré ♻️ štítky křížové spotřeby před přepočtem)
  const cloneCleanMeals = (meals: PlannedMeal[]) =>
    meals.map((m) =>
      m.zeroWasteBadge?.startsWith('♻️') ? { ...m, zeroWasteBadge: undefined } : { ...m },
    );

  const updatedDays = plan.days.map((d, dIdx) => {
    if (dIdx === dayIndex) {
      const newMeals = cloneCleanMeals(d.meals).map((m) => ({
        ...m,
        ingredients: m.ingredients.map((ing) => ({ ...ing })),
      }));
      newMeals[mealIndex] = newMeal;

      // Pokud celý den po výměně uhýbá > 4 % od denního cíle, doladíme přílohy v nefixovaných chodech dne
      let dayKcalNow = sumNutrition(newMeals.map((m) => m.nutrition)).kcal;
      for (let pass = 0; pass < 4 && Math.abs(plan.targets.kcal - dayKcalNow) > plan.targets.kcal * 0.04; pass++) {
        const dayResidual = plan.targets.kcal - dayKcalNow;
        let tuned = false;
        // Preferujeme dolaďování právě vyměněného chodu, poté ostatních nesdílených chodů dne
        const orderedMeals = [
          newMeals[mealIndex],
          ...newMeals.filter((_, idx) => idx !== mealIndex),
        ];
        for (const m of orderedMeals) {
          // Nikdy neměň gramáž krabiček (Meal Prep) ani sdíleného Cook Once oběda, aby se nerozešly s ostatními dny
          if (
            m.isCookOnceChild ||
            (m.mealPrepBatchSize && m.mealPrepBatchSize > 1) ||
            m.zeroWasteBadge?.includes('Cook Once')
          ) {
            continue;
          }
          const cand = m.ingredients.find((ing) => {
            if (isPackagedSnapKey(ing.key)) return false;
            const db = NUTRITION_DB[ing.key];
            if (!db || db.pieceGrams || db.per100.kcal < 40) return false;
            const rawCap = PORTION_CAPS[ing.key] ?? { min: 20, max: 280 };
            const maxCap = effectiveMaxCap(ing.key, rawCap.max, capMultiplier, keepStrictLuxury);
            return dayResidual > 0 ? ing.grams < maxCap : ing.grams > rawCap.min;
          });
          if (!cand) continue;
          const db = NUTRITION_DB[cand.key]!;
          const rawCap = PORTION_CAPS[cand.key] ?? { min: 20, max: 280 };
          const maxCap = effectiveMaxCap(cand.key, rawCap.max, capMultiplier, keepStrictLuxury);
          const delta = Math.round(dayResidual / (db.per100.kcal / 100) / 5) * 5;
          const nextG = clamp(cand.grams + delta, rawCap.min, maxCap);
          if (nextG !== cand.grams) {
            cand.grams = nextG;
            cand.displayAmount = displayAmount(cand.key, nextG);
            const ppg = cand.deal ? cand.deal.price / cand.deal.packGrams : db.pricePerKg / 1000;
            cand.cost = Math.round(nextG * ppg * 100) / 100;
            m.nutrition = roundNutrition(sumNutrition(m.ingredients.map((i) => nutritionFor(i.key, i.grams))));
            m.cost = Math.round(m.ingredients.reduce((s, i) => s + i.cost, 0) * 100) / 100;
            tuned = true;
            break;
          }
        }
        if (!tuned) break;
        dayKcalNow = sumNutrition(newMeals.map((m) => m.nutrition)).kcal;
      }

      const totals = roundNutrition(sumNutrition(newMeals.map((m) => m.nutrition)));
      const cost = Math.round(newMeals.reduce((s, m) => s + m.cost, 0) * 100) / 100;
      return { ...d, meals: newMeals, totals, cost };
    }
    if (slot === 'lunch' && currentMeal.isCookOnceChild && dIdx === dayIndex - 1) {
      return {
        ...d,
        meals: cloneCleanMeals(d.meals).map((m) =>
          m.slot === 'lunch' && m.zeroWasteBadge?.includes('Cook Once')
            ? { ...m, zeroWasteBadge: undefined }
            : m,
        ),
      };
    }
    if (slot === 'lunch' && currentMeal.zeroWasteBadge?.includes('Cook Once') && dIdx === dayIndex + 1) {
      return {
        ...d,
        meals: cloneCleanMeals(d.meals).map((m) =>
          m.slot === 'lunch' && m.isCookOnceChild
            ? { ...m, isCookOnceChild: false, zeroWasteBadge: undefined }
            : m,
        ),
      };
    }
    return { ...d, meals: cloneCleanMeals(d.meals) };
  });

  // Přepočet krabičkové várky (Meal Prep), pokud byl vyměněn 1. den NEBO některý z navazujících krabičkových dnů
  if (
    currentMeal.mealPrepBatchSize &&
    currentMeal.mealPrepBatchSize > 1 &&
    currentMeal.mealPrepStartDayName
  ) {
    const startName = currentMeal.mealPrepStartDayName;
    // Najdeme skutečný původní den vaření (anchor) — nejbližší den <= dayIndex (max 4 dny zpět, protože mealPrepDays <= 5 < 7)
    // se stejným jménem dne v genitivu. Funguje spolehlivě i po opakovaných výměnách uvnitř jedné várky.
    let anchorIdx = Math.max(0, dayIndex - ((currentMeal.mealPrepDayIndex ?? 1) - 1));
    for (let dIdx = dayIndex; dIdx >= Math.max(0, dayIndex - 4); dIdx--) {
      if (DAY_GENITIVE[dIdx % 7] === startName) {
        anchorIdx = dIdx;
        break;
      }
    }
    const endIdx = Math.min(updatedDays.length - 1, anchorIdx + 4);

    if (dayIndex === anchorIdx) {
      // Vyměněn den vaření (1. den várky) -> zrušíme osiřelé štítky krabiček v navazujících dnech bloku
      for (let dIdx = anchorIdx + 1; dIdx <= endIdx; dIdx++) {
        updatedDays[dIdx] = {
          ...updatedDays[dIdx],
          meals: updatedDays[dIdx].meals.map((m) =>
            m.slot === slot && m.recipeId === currentMeal.recipeId && m.mealPrepStartDayName === startName
              ? {
                  ...m,
                  zeroWasteBadge: undefined,
                  mealPrepBatchSize: undefined,
                  mealPrepDayIndex: undefined,
                  mealPrepStartDayName: undefined,
                }
              : m,
          ),
        };
      }
    } else {
      // Vyměněna některá z navazujících krabiček -> aktualizujeme počet porcí u zbývajících dnů várky
      const survivorIndices: number[] = [];
      for (let dIdx = anchorIdx; dIdx <= endIdx; dIdx++) {
        if (dIdx === dayIndex) continue;
        const m = updatedDays[dIdx].meals.find((x) => x.slot === slot);
        if (m && m.recipeId === currentMeal.recipeId && m.mealPrepStartDayName === startName) {
          survivorIndices.push(dIdx);
        }
      }
      const newN = survivorIndices.length;
      survivorIndices.forEach((dIdx, pos) => {
        updatedDays[dIdx] = {
          ...updatedDays[dIdx],
          meals: updatedDays[dIdx].meals.map((m) => {
            if (m.slot !== slot) return m;
            if (newN <= 1) {
              return {
                ...m,
                mealPrepBatchSize: 1,
                mealPrepDayIndex: 1,
                mealPrepStartDayName: undefined,
                zeroWasteBadge: 'Čerstvé · 1 porce (samostatný den)',
              };
            }
            const unit = newN < 5 ? 'porce' : 'porcí';
            const badge =
              pos === 0
                ? `Příprava várky (${newN} ${unit} do krabiček)`
                : `Krabička ${startName} (${pos + 1}/${newN})`;
            return {
              ...m,
              mealPrepBatchSize: newN,
              mealPrepDayIndex: pos + 1,
              mealPrepStartDayName: startName,
              zeroWasteBadge: badge,
            };
          }),
        };
      });
    }
  }

  // Znovu spočítáme křížové štítky na čerstvé kopii
  applyZeroWasteBadges(updatedDays, profile.cookOnceEatTwice);

  const newPlan: MealPlan = {
    ...plan,
    days: updatedDays,
  };

  return {
    ...newPlan,
    issues: validatePlan(newPlan, profile),
  };
}

// ---------------------------------------------------------------------------
// Validace
// ---------------------------------------------------------------------------

export const KCAL_TOLERANCE = { ideal: 0.05, max: 0.1 };

export function validatePlan(
  plan: Pick<MealPlan, 'days' | 'targets'>,
  profile: UserProfile,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { targets } = plan;
  const effectiveBlacklist = getEffectiveBlacklist(profile.diet, profile.blacklist);

  if (!Array.isArray(plan.days) || plan.days.length === 0 || plan.days.length !== profile.days) {
    issues.push({
      level: 'error',
      kind: 'slot',
      message: `Neplatný počet dnů v plánu (${plan.days?.length ?? 0} místo ${profile.days}).`,
    });
    return issues;
  }

  for (const day of plan.days) {
    const dev = targets.kcal > 0 ? (day.totals.kcal - targets.kcal) / targets.kcal : Infinity;
    if (!Number.isFinite(day.totals.kcal) || !Number.isFinite(dev) || Math.abs(dev) > KCAL_TOLERANCE.max) {
      issues.push({
        level: 'error',
        kind: 'kcal',
        day: day.day,
        message: Number.isFinite(day.totals.kcal)
          ? `Den ${day.day}: ${Math.round(day.totals.kcal)} kcal je mimo toleranci ±10 % (${dev > 0 ? '+' : ''}${Math.round(dev * 100)} %).`
          : `Den ${day.day}: neplatná hodnota kalorií (NaN).`,
      });
    } else if (Math.abs(dev) > KCAL_TOLERANCE.ideal) {
      issues.push({
        level: 'info',
        kind: 'kcal',
        day: day.day,
        message: `Den ${day.day}: odchylka ${Math.round(dev * 100)} % – v toleranci ±10 %.`,
      });
    }
    if (!Number.isFinite(day.totals.protein) || day.totals.protein < targets.protein * 0.9) {
      issues.push({
        level: 'warning',
        kind: 'protein',
        day: day.day,
        message: `Den ${day.day}: bílkoviny ${Number.isFinite(day.totals.protein) ? Math.round(day.totals.protein) : 0} g < 90 % cíle (${targets.protein} g).`,
      });
    }
    for (const meal of day.meals) {
      const mealNameTerm = blockingTerm({ name: meal.name }, effectiveBlacklist);
      if (mealNameTerm) {
        issues.push({
          level: 'error',
          kind: 'blacklist',
          day: day.day,
          message: `Den ${day.day}, ${meal.name}: název chodu porušuje blacklist („${mealNameTerm}“).`,
        });
      }
      for (const ing of meal.ingredients) {
        const known = NUTRITION_DB[ing.key];
        const term = blockingTerm(known ?? { name: ing.name }, effectiveBlacklist);
        if (term) {
          issues.push({
            level: 'error',
            kind: 'blacklist',
            day: day.day,
            message: `Den ${day.day}, ${meal.name}: „${ing.name}“ porušuje blacklist („${term}“).`,
          });
        }
      }
    }
  }
  return issues;
}

export function planSaleShare(plan: MealPlan): number {
  let total = 0;
  let sale = 0;
  for (const d of plan.days)
    for (const m of d.meals)
      for (const i of m.ingredients) {
        total += i.cost;
        if (i.deal) sale += i.cost;
      }
  return total > 0 ? sale / total : 0;
}
