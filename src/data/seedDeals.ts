import type { Deal } from '../types';
import kupiDealsData from './kupiDeals.json';
import { NUTRITION_DB, NUTRITION_DB_LIST } from './nutritionDb';

const FALLBACK_VALID = '2026-11-17';

type SeedRow = Omit<Deal, 'id' | 'source' | 'validUntil'>;

// Nouzová záloha pouze pro případ, že by src/data/kupiDeals.json bylo prázdné
const fallbackRows: SeedRow[] = [
  { store: 'Lidl', name: 'Kuřecí prsní řízky', ingredientKey: 'kureci_prsa', price: 89.9, originalPrice: 129.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'bílkoviny' },
  { store: 'Lidl', name: 'Tvaroh polotučný', ingredientKey: 'tvaroh', price: 19.9, originalPrice: 29.9, packGrams: 250, unitLabel: '250 g', nutritionCategory: 'bílkoviny' },
  { store: 'Lidl', name: 'Čerstvá vejce M', ingredientKey: 'vejce', price: 44.9, originalPrice: 59.9, packGrams: 600, unitLabel: '10 ks', nutritionCategory: 'bílkoviny' },
  { store: 'Kaufland', name: 'Skyr bílý', ingredientKey: 'skyr', price: 34.9, originalPrice: 49.9, packGrams: 400, unitLabel: '400 g', nutritionCategory: 'bílkoviny' },
  { store: 'Kaufland', name: 'Brambory konzumní', ingredientKey: 'brambory', price: 39.9, originalPrice: 59.9, packGrams: 2000, unitLabel: '2 kg', nutritionCategory: 'sacharidy' },
  { store: 'Albert', name: 'Cottage sýr', ingredientKey: 'cottage', price: 24.9, originalPrice: 32.9, packGrams: 180, unitLabel: '180 g', nutritionCategory: 'bílkoviny' },
];

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const MATCH_INDEX = NUTRITION_DB_LIST.map((item) => ({
  key: item.key,
  synonyms: item.synonyms.map(norm).filter(Boolean),
}));

/** Spáruje název položky z letáku na klíč z NUTRITION_DB (nejdelší přesná shoda synonyma). */
export function matchDealIngredientKey(rawName: string): string | undefined {
  const n = norm(rawName);
  let bestKey: string | undefined;
  let bestLen = 0;
  for (const entry of MATCH_INDEX) {
    for (const s of entry.synonyms) {
      if (s && n.includes(s) && s.length > bestLen) {
        bestKey = entry.key;
        bestLen = s.length;
      }
    }
  }
  return bestKey;
}

/**
 * Obohatí živou akci z Kupi.cz:
 * 1) Doplní ingredientKey podle aktuálního slovníku NUTRITION_DB (pokud chybí).
 * 2) Pokud leták neobsahoval originalPrice, spočítá férovou referenční běžnou cenu
 *    podle NUTRITION_DB[key].pricePerKg – pouze pokud je akce opravdu levnější alespoň o 5 %
 *    (a zastropuje odhadovanou slevu na max. 60 %, aby se neukazovaly nesmysly).
 */
export function enrichLiveDeal(raw: Deal): Deal {
  const ingredientKey =
    raw.ingredientKey && NUTRITION_DB[raw.ingredientKey]
      ? raw.ingredientKey
      : matchDealIngredientKey(raw.name);

  let originalPrice = raw.originalPrice && raw.originalPrice > raw.price ? raw.originalPrice : undefined;
  if (!originalPrice && ingredientKey && raw.packGrams > 0) {
    const dbItem = NUTRITION_DB[ingredientKey];
    if (dbItem && dbItem.pricePerKg > 0) {
      const refPackPrice = Math.round(((dbItem.pricePerKg * raw.packGrams) / 1000) * 10) / 10;
      const discountRatio = refPackPrice > 0 ? (refPackPrice - raw.price) / refPackPrice : 0;
      if (discountRatio >= 0.05) {
        // Zastropujeme max. odhad na 60 % (price / 0.4), aby případná odchylka gramáže nenafoukla úsporu
        const cappedRef = Math.min(refPackPrice, Math.round((raw.price / 0.4) * 10) / 10);
        if (cappedRef > raw.price) {
          originalPrice = cappedRef;
        }
      }
    }
  }

  return {
    ...raw,
    ingredientKey,
    originalPrice,
  };
}

const rawLiveDeals = (kupiDealsData as Deal[]).map(enrichLiveDeal);

const fallbackDeals: Deal[] = fallbackRows.map((r, i) => ({
  ...r,
  id: `seed-${r.store.toLowerCase()}-${i}`,
  validUntil: FALLBACK_VALID,
  source: 'seed',
}));

// Používáme VÝHRADNĚ živé akce z Kupi.cz (bez míchání fiktivních starých cen); záloha jen pokud je JSON prázdný
const dealMap = new Map<string, Deal>();
for (const d of rawLiveDeals.length > 0 ? rawLiveDeals : fallbackDeals) {
  const key = `${d.store}:${d.name.toLowerCase()}`;
  const prev = dealMap.get(key);
  if (!prev || d.price / d.packGrams < prev.price / prev.packGrams) {
    dealMap.set(key, d);
  }
}

export const SEED_DEALS: Deal[] = Array.from(dealMap.values());
