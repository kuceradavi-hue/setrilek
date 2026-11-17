import type { Ingredient } from '../types';
import { NUTRITION_DB_LIST } from './nutritionDb';

/**
 * Odvozený pohled na databázi surovin – jediným zdrojem pravdy je `NUTRITION_DB_LIST` v `nutritionDb.ts`.
 */
export const INGREDIENT_LIST: Ingredient[] = NUTRITION_DB_LIST.map((item) => ({
  key: item.key,
  name: item.name,
  per100: item.per100,
  pricePerKg: item.pricePerKg,
  shopCategory: item.shopCategory,
  tags: item.tags,
  synonyms: item.synonyms,
  pieceGrams: item.pieceGrams,
}));

export const INGREDIENTS: Record<string, Ingredient> = Object.fromEntries(
  INGREDIENT_LIST.map((i) => [i.key, i]),
);

export function getIngredient(key: string): Ingredient {
  const found = INGREDIENTS[key];
  if (!found) throw new Error(`Neznámá surovina: ${key}`);
  return found;
}
