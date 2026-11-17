import type { Deal } from '../types';
import kupiDealsData from './kupiDeals.json';

const VALID = '2026-11-17';

type SeedRow = Omit<Deal, 'id' | 'source' | 'validUntil'>;

const rows: SeedRow[] = [
  // ---------- LIDL ----------
  { store: 'Lidl', name: 'Kuřecí prsní řízky', ingredientKey: 'kureci_prsa', price: 89.9, originalPrice: 129.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'bílkoviny' },
  { store: 'Lidl', name: 'Tvaroh polotučný', ingredientKey: 'tvaroh', price: 19.9, originalPrice: 29.9, packGrams: 250, unitLabel: '250 g', nutritionCategory: 'bílkoviny' },
  { store: 'Lidl', name: 'Čerstvá vejce M', ingredientKey: 'vejce', price: 44.9, originalPrice: 59.9, packGrams: 600, unitLabel: '10 ks', nutritionCategory: 'bílkoviny' },
  { store: 'Lidl', name: 'Losos filet s kůží', ingredientKey: 'losos', price: 119.0, originalPrice: 159.0, packGrams: 250, unitLabel: '250 g', nutritionCategory: 'bílkoviny' },
  { store: 'Lidl', name: 'Ovesné vločky jemné', ingredientKey: 'vlocky', price: 19.9, originalPrice: 27.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'sacharidy' },
  { store: 'Lidl', name: 'Brokolice', ingredientKey: 'brokolice', price: 24.9, originalPrice: 34.9, packGrams: 400, unitLabel: '1 ks (~400 g)', nutritionCategory: 'zelenina/ovoce' },
  { store: 'Lidl', name: 'Banány', ingredientKey: 'banan', price: 29.9, originalPrice: 34.9, packGrams: 1000, unitLabel: '1 kg', nutritionCategory: 'zelenina/ovoce' },
  { store: 'Lidl', name: 'Rýže basmati', ingredientKey: 'ryze', price: 49.9, originalPrice: 69.9, packGrams: 1000, unitLabel: '1 kg', nutritionCategory: 'sacharidy' },
  { store: 'Lidl', name: 'Mleté maso mix (vepřové a hovězí)', ingredientKey: 'mlete_mix', price: 69.9, originalPrice: 99.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'bílkoviny' },

  // ---------- KAUFLAND ----------
  { store: 'Kaufland', name: 'Hovězí mleté maso', ingredientKey: 'hovezi_mlete', price: 99.9, originalPrice: 139.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'bílkoviny' },
  { store: 'Kaufland', name: 'Krůtí prsní řízky', ingredientKey: 'kruti_prsa', price: 109.9, originalPrice: 149.9, packGrams: 400, unitLabel: '400 g', nutritionCategory: 'bílkoviny' },
  { store: 'Kaufland', name: 'Vepřová krkovice bez kosti', ingredientKey: 'veprova_krkovice', price: 129.9, originalPrice: 179.9, packGrams: 1000, unitLabel: '1 kg', nutritionCategory: 'bílkoviny' },
  { store: 'Kaufland', name: 'Skyr bílý', ingredientKey: 'skyr', price: 34.9, originalPrice: 49.9, packGrams: 400, unitLabel: '400 g', nutritionCategory: 'bílkoviny' },
  { store: 'Kaufland', name: 'Brambory konzumní', ingredientKey: 'brambory', price: 39.9, originalPrice: 59.9, packGrams: 2000, unitLabel: '2 kg', nutritionCategory: 'sacharidy' },
  { store: 'Kaufland', name: 'Paprika mix', ingredientKey: 'paprika', price: 39.9, originalPrice: 54.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'zelenina/ovoce' },
  { store: 'Kaufland', name: 'Těstoviny penne', ingredientKey: 'testoviny', price: 24.9, originalPrice: 34.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'sacharidy' },
  { store: 'Kaufland', name: 'Olivový olej extra panenský', ingredientKey: 'olivovy_olej', price: 149.9, originalPrice: 199.9, packGrams: 460, unitLabel: '500 ml', nutritionCategory: 'tuky' },
  { store: 'Kaufland', name: 'Žampiony bílé', ingredientKey: 'zampiony', price: 34.9, originalPrice: 44.9, packGrams: 400, unitLabel: '400 g', nutritionCategory: 'zelenina/ovoce' },

  // ---------- ALBERT ----------
  { store: 'Albert', name: 'Treska filety mražené', ingredientKey: 'treska', price: 99.9, originalPrice: 139.9, packGrams: 400, unitLabel: '400 g', nutritionCategory: 'bílkoviny' },
  { store: 'Albert', name: 'Cottage sýr', ingredientKey: 'cottage', price: 24.9, originalPrice: 32.9, packGrams: 180, unitLabel: '180 g', nutritionCategory: 'bílkoviny' },
  { store: 'Albert', name: 'Tofu natural', ingredientKey: 'tofu', price: 29.9, originalPrice: 39.9, packGrams: 180, unitLabel: '180 g', nutritionCategory: 'bílkoviny' },
  { store: 'Albert', name: 'Batáty', ingredientKey: 'batata', price: 39.9, originalPrice: 59.9, packGrams: 1000, unitLabel: '1 kg', nutritionCategory: 'sacharidy' },
  { store: 'Albert', name: 'Baby špenát', ingredientKey: 'spenat', price: 29.9, originalPrice: 39.9, packGrams: 150, unitLabel: '150 g', nutritionCategory: 'zelenina/ovoce' },
  { store: 'Albert', name: 'Krevety loupané', ingredientKey: 'krevety', price: 109.9, originalPrice: 149.9, packGrams: 200, unitLabel: '200 g', nutritionCategory: 'bílkoviny' },
  { store: 'Albert', name: 'Červená čočka', ingredientKey: 'cocka', price: 34.9, originalPrice: 44.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'bílkoviny' },
  { store: 'Albert', name: 'Borůvky mražené', ingredientKey: 'boruvky', price: 49.9, originalPrice: 69.9, packGrams: 300, unitLabel: '300 g', nutritionCategory: 'zelenina/ovoce' },
  { store: 'Albert', name: 'Kuřecí stehna bez kosti', ingredientKey: 'kureci_stehna', price: 99.9, originalPrice: 139.9, packGrams: 600, unitLabel: '600 g', nutritionCategory: 'bílkoviny' },
];

const seedList: Deal[] = rows.map((r, i) => ({
  ...r,
  id: `seed-${r.store.toLowerCase()}-${i}`,
  validUntil: VALID,
  source: 'seed',
}));

// Sloučení základních dat a čerstvě scrapovaných slev z Kupi.cz do výchozí databáze
const dealMap = new Map<string, Deal>();
for (const d of (kupiDealsData as Deal[])) dealMap.set(`${d.store}:${d.name.toLowerCase()}`, d);
for (const d of seedList) dealMap.set(`${d.store}:${d.name.toLowerCase()}`, d);

export const SEED_DEALS: Deal[] = Array.from(dealMap.values());
