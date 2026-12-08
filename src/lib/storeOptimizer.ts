import type { Deal, UserProfile } from '../types';
import { buildDealIndex, generateMealPlan, planSaleShare } from './planner';
import { buildShoppingList } from './shopping';

export interface StoreComparison {
  store: string;
  total: number;
  savings: number;
  perPersonPerDay: number;
  saleShare: number;
  dealItemsCount: number;
  totalItemsCount: number;
  /** Rozdíl v Kč oproti nejdražšímu obchodu v porovnání (>= 0). */
  savingsVsWorst: number;
}

/**
 * Nasimuluje kompletní týdenní plán a nákupní seznam pro každý supermarket samostatně
 * („Který 1 obchod se mi tenhle týden nejvíc vyplatí?“), při zachování uživatelových
 * maker, diety, domácích zásob i zamknutých stálic.
 */
export function rankSingleStores(
  profile: UserProfile,
  deals: Deal[],
  options: { seed?: number; hidePantryStaples?: boolean } = {},
): StoreComparison[] {
  const seed = options.seed ?? 101;
  // Rozdělíme akce podle obchodu jednou a vyhodnotíme jen obchody s alespoň 1 reálně spárovanou slevou
  const dealsByStore = new Map<string, Deal[]>();
  for (const d of deals) {
    if (!d.store) continue;
    const list = dealsByStore.get(d.store);
    if (list) list.push(d);
    else dealsByStore.set(d.store, [d]);
  }
  const activeStores: [string, Deal[]][] = [];
  for (const [store, storeDeals] of dealsByStore) {
    if (buildDealIndex(storeDeals).size > 0) {
      activeStores.push([store, storeDeals]);
    }
  }
  if (activeStores.length === 0) return [];

  const raw: Omit<StoreComparison, 'savingsVsWorst'>[] = activeStores.map(([store, storeDeals]) => {
    const storeProfile: UserProfile = { ...profile, stores: [store] };
    const plan = generateMealPlan(storeProfile, storeDeals, { seed });
    const summary = buildShoppingList(plan, profile.persons, {
      hidePantryStaples: options.hidePantryStaples ?? false,
      homeIngredients: profile.homeIngredients,
      homeStock: profile.homeStock,
    });
    return {
      store,
      total: Math.round(summary.total),
      savings: Math.round(summary.savings),
      perPersonPerDay: Math.round(summary.perPersonPerDay),
      saleShare: Math.round(planSaleShare(plan) * 100),
      dealItemsCount: summary.items.filter((i) => !!i.deal).length,
      totalItemsCount: summary.items.length,
    };
  });

  const maxTotal = Math.max(...raw.map((r) => r.total));

  return raw
    .map((r) => ({
      ...r,
      savingsVsWorst: Math.max(0, maxTotal - r.total),
    }))
    .sort((a, b) => a.total - b.total || b.savings - a.savings);
}
