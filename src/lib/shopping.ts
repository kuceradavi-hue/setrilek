import { NUTRITION_DB, type ShopDepartment } from '../data/nutritionDb';
import type { Deal, MealPlan, PlannedIngredient, ShopCategory, UserProfile } from '../types';
import { generateMealPlan } from './planner';

export interface ShoppingItem {
  key: string;
  name: string;
  grams: number;
  boughtGrams: number;
  leftoverGrams: number;
  isBoughtCustom?: boolean;
  amountLabel: string;
  department: ShopDepartment;
  category: ShopCategory;
  isPantryStaple: boolean;
  deal?: PlannedIngredient['deal'];
  packs?: number;
  price: number; // Kč za nákup (celá balení u akcí, na váhu u ostatních)
  savings: number;
  homeUsedGrams?: number;
}

export interface LeftoverStockItem {
  key: string;
  name: string;
  leftoverGrams: number;
}

export interface ShoppingSummary {
  items: ShoppingItem[];
  total: number;
  savings: number;
  saleTotal: number;
  /** Orientační cena za denní stravování jedné osoby (dle spotřeby). */
  perPersonPerDay: number;
  days: number;
  persons: number;
  pantryStaplesCount: number;
  homeExcludedCount?: number;
  leftoverStock: Record<string, number>;
  leftoverItems: LeftoverStockItem[];
}

export const DEPARTMENT_CONFIG: Record<ShopDepartment, { label: string; emoji: string; title: string }> = {
  veg: { label: 'Ovoce a zelenina', emoji: '🍏', title: '🍏 Ovoce a zelenina' },
  meat: { label: 'Maso, ryby a uzeniny', emoji: '🥩', title: '🥩 Maso, ryby a uzeniny' },
  dairy: { label: 'Mléčné výrobky a vejce', emoji: '🧀', title: '🧀 Mléčné výrobky a vejce' },
  bakery: { label: 'Pečivo', emoji: '🍞', title: '🍞 Pečivo' },
  pantry: { label: 'Trvanlivé potraviny a spíž', emoji: '🥫', title: '🥫 Trvanlivé potraviny a spíž' },
};

export const DEPARTMENT_ORDER: ShopDepartment[] = ['veg', 'meat', 'dairy', 'bakery', 'pantry'];

// Pro zpětnou kompatibilitu s PDF exportem a stávajícími testy
export const CATEGORY_LABEL: Record<ShopCategory, string> = {
  maso: '🥩 Maso',
  ryby: '🐟 Ryby a mořské plody',
  mlecne: '🧀 Mléčné výrobky',
  vejce: '🥚 Vejce',
  pecivo: '🍞 Pečivo',
  prilohy: '🍚 Přílohy a obiloviny',
  lusteniny: '🫘 Luštěniny a tofu',
  zelenina: '🥦 Zelenina',
  ovoce: '🍎 Ovoce',
  tuky: '🫒 Tuky a ořechy',
  ostatni: '🧂 Ostatní',
};
export const CATEGORY_ORDER: ShopCategory[] = ['maso', 'ryby', 'vejce', 'mlecne', 'lusteniny', 'prilohy', 'pecivo', 'zelenina', 'ovoce', 'tuky', 'ostatni'];

export const LIQUID_KEYS = new Set([
  'mleko',
  'sojove_mleko',
  'olivovy_olej',
  'kokosove_mleko',
  'sojova_omacka',
]);

export function formatUnitLabelCs(label: string): string {
  return label.replace(/(\d)\.(\d)/g, '$1,$2');
}

/**
 * Lidsky srozumitelné zobrazení množství a kusů:
 * např. "Cibule ~350 g (cca 3–4 ks)", "Vejce 6 ks (360 g)", "Brambory 1,2 kg", "Mléko 500 ml".
 */
export function formatShopAmount(key: string, grams: number): string {
  if (LIQUID_KEYS.has(key)) {
    return formatGramsHuman(grams, key);
  }
  const item = NUTRITION_DB[key];
  if (item?.pieceGrams) {
    const rawPcs = grams / item.pieceGrams;
    const roundedPcs = Math.round(rawPcs);
    const minPcs = Math.floor(rawPcs);
    const maxPcs = Math.ceil(rawPcs);

    // Pokud je to vejce nebo tortilla, přesné kusy:
    if (key === 'vejce' || key === 'tortilla') {
      return `${Math.ceil(rawPcs)} ks (${Math.round(grams)} g)`;
    }

    if (minPcs === maxPcs || Math.abs(rawPcs - roundedPcs) < 0.15) {
      return `~${Math.round(grams)} g (cca ${roundedPcs} ks)`;
    }
    return `~${Math.round(grams)} g (cca ${minPcs}–${maxPcs} ks)`;
  }

  if (key === 'tvaroh' || key === 'tvaroh_light') {
    const packs = Math.ceil(grams / 250);
    if (packs === 1) return '1 celé balení (250 g)';
    if (packs === 2) return '2 celá balení (500 g)';
    if (packs >= 3 && packs <= 4) return `${packs} celá balení (${packs * 250} g)`;
    return `${packs} balení (${Math.round(grams)} g)`;
  }

  if (key === 'cottage') {
    const packs = Math.ceil(grams / 180);
    if (packs === 1) return '1 celý kelímek (180 g)';
    if (packs === 2) return '2 celé kelímky (360 g)';
    return `${packs} kelímků (${packs * 180} g)`;
  }

  if (key === 'tofu' || key === 'uzene_tofu') {
    const packs = Math.ceil(grams / 180);
    if (packs === 1) return '1 celé balení (180 g)';
    if (packs === 2) return '2 celá balení (360 g)';
    return `${packs} balení (${packs * 180} g)`;
  }

  if (key === 'tunak') {
    const cans = Math.ceil(grams / 130);
    if (cans === 1) return '1 konzerva (130 g)';
    if (cans >= 2 && cans <= 4) return `${cans} konzervy (${cans * 130} g)`;
    return `${cans} konzerv (${cans * 130} g)`;
  }

  if (key === 'rajcata_pasirovana') {
    const packs = Math.ceil(grams / 500);
    if (packs === 1) return '1 celé balení (500 g)';
    return `${packs} balení (${packs * 500} g)`;
  }

  if (key === 'hovezi_mlete' || key === 'mlete_mix') {
    const packs = Math.ceil(grams / 500);
    if (packs === 1) return '1 celé balení (500 g)';
    return `${packs} balení (${packs * 500} g)`;
  }

  if (key === 'boruvky') {
    const packs = Math.ceil(grams / 300);
    if (packs === 1) return `1 balení (300 g · v receptech ${Math.round(grams)} g)`;
    return `${packs} balení (${packs * 300} g · v receptech ${Math.round(grams)} g)`;
  }

  if (key === 'spenat') {
    const packs = Math.ceil(grams / 150);
    if (packs === 1) return `1 vanička (150 g)`;
    return `${packs} vaničky (${packs * 150} g)`;
  }

  if (key === 'okurka') {
    const pcs = Math.max(1, Math.ceil(grams / 300));
    return `~${Math.round(grams)} g (${pcs} ks hadovky)`;
  }

  if (key === 'brokolice') {
    const pcs = Math.max(1, Math.ceil(grams / 450));
    return `~${Math.round(grams)} g (${pcs} ks)`;
  }

  if (key === 'chleb') {
    const packs = Math.ceil(grams / 450);
    if (packs === 1) return `1 bochník (450 g · v receptech ${Math.round(grams)} g)`;
    if (packs >= 2 && packs <= 4) return `${packs} bochníky (${packs * 450} g · v receptech ${Math.round(grams)} g)`;
    return `${packs} bochníků (${packs * 450} g · v receptech ${Math.round(grams)} g)`;
  }

  const APPROX_PIECE_GRAMS: Record<string, number> = {
    cibule: 100,
    mrkev: 100,
    rajcata: 110,
    paprika: 140,
    cuketa: 250,
    batata: 250,
  };
  if (APPROX_PIECE_GRAMS[key]) {
    const pcs = Math.max(1, Math.round(grams / APPROX_PIECE_GRAMS[key]));
    return `~${Math.round(grams)} g (cca ${pcs} ks)`;
  }

  if (grams >= 1000) {
    const kg = (grams / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
    return `${kg} kg`;
  }
  return `${Math.round(grams)} g`;
}

export function formatGramsHuman(grams: number, key?: string): string {
  const g = Math.round(grams);
  const isLiquid = Boolean(key && LIQUID_KEYS.has(key));
  if (g >= 1000) {
    const big = (g / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 2 });
    return isLiquid ? `${big} l` : `${big} kg`;
  }
  return isLiquid ? `${g} ml` : `${g} g`;
}

const STANDARD_PACK_GRAMS: Record<string, number> = {
  tvaroh: 250,
  tvaroh_light: 250,
  cottage: 180,
  tofu: 180,
  uzene_tofu: 180,
  tunak: 130,
  rajcata_pasirovana: 500,
  hovezi_mlete: 500,
  mlete_mix: 500,
  boruvky: 300,
  spenat: 150,
  chleb: 450,
  sunka: 100,
  balkansky_syr: 200,
};

/**
 * Agreguje identické suroviny ze všech receptů do jedné položky,
 * roztřídí do 5 supermarketových oddělení, spočítá přebytky celých balení
 * a umožňuje vyloučit spížní základy i domácí zásoby.
 */
export function buildShoppingList(
  plan: MealPlan,
  persons: number,
  options: {
    hidePantryStaples?: boolean;
    homeIngredients?: string[];
    homeStock?: Record<string, number>;
    boughtOverrides?: Record<string, number>;
  } = {},
): ShoppingSummary {
  const map = new Map<string, ShoppingItem>();
  let consumption = 0;

  for (const day of plan.days) {
    for (const meal of day.meals) {
      consumption += meal.cost;
      for (const ing of meal.ingredients) {
        const cur = map.get(ing.key);
        const addedGrams = ing.grams * persons;
        if (cur) {
          cur.grams += addedGrams;
          // Pokud je akční nabídka a ještě jsme ji neměli, přidej
          if (!cur.deal && ing.deal) {
            cur.deal = ing.deal;
          }
        } else {
          const dbItem = NUTRITION_DB[ing.key];
          map.set(ing.key, {
            key: ing.key,
            name: dbItem?.name ?? ing.name,
            grams: addedGrams,
            boughtGrams: addedGrams,
            leftoverGrams: 0,
            amountLabel: '',
            department: dbItem?.department ?? 'pantry',
            category: ing.shopCategory,
            isPantryStaple: dbItem?.isPantryStaple ?? false,
            deal: ing.deal,
            price: 0,
            savings: 0,
          });
        }
      }
    }
  }

  // Suroviny prodávané v supermarketech na váhu (cena v letáku je za 1 kg váženého zboží na pultu / chladicím tácku)
  const WEIGHED_ITEMS = new Set([
    // Čerstvé maso a ryby
    'kureci_prsa',
    'kureci_stehna',
    'kruti_prsa',
    'veprova_panenka',
    'veprova_krkovice',
    'veprova_kyta',
    'losos',
    'treska',
    // Zelenina a ovoce na váhu
    'banan',
    'jablko',
    'cibule',
    'mrkev',
    'paprika',
    'rajcata',
    'batata',
    'cuketa',
    'brambory',
  ]);

  const homeSet = new Set(options.homeIngredients ?? []);
  const homeStock = options.homeStock ?? {};
  const boughtOverrides = options.boughtOverrides ?? {};
  let homeExcludedCount = 0;

  let rawItems = [...map.values()]
    .map((it) => {
      const stockGrams = homeStock[it.key];
      if (stockGrams !== undefined && stockGrams > 0) {
        const remaining = it.grams - stockGrams;
        if (remaining <= 0) {
          homeExcludedCount++;
          return null;
        }
        return { ...it, grams: remaining, homeUsedGrams: Math.round(stockGrams) };
      }
      if (homeSet.has(it.key) && stockGrams === undefined) {
        homeExcludedCount++;
        return null;
      }
      return it;
    })
    .filter((it): it is ShoppingItem => it !== null)
    .map((it) => {
      const customBought = boughtOverrides[it.key];
      const hasCustomBought = customBought !== undefined && customBought > 0;
      const minLeftover = NUTRITION_DB[it.key]?.pieceGrams ?? 15;

      const calcLeftover = (bought: number) => {
        const diff = Math.round(bought - it.grams);
        return diff >= minLeftover ? diff : 0;
      };

      if (it.deal) {
        const isWeighedDeal = WEIGHED_ITEMS.has(it.key) && it.deal.packGrams === 1000;
        if (isWeighedDeal) {
          const boughtGrams = hasCustomBought ? Math.max(Math.round(it.grams), Math.round(customBought)) : Math.round(it.grams);
          const weightKg = boughtGrams / 1000;
          const price = Math.round(weightKg * it.deal.price * 10) / 10;
          const savings = it.deal.originalPrice
            ? Math.round(weightKg * (it.deal.originalPrice - it.deal.price) * 10) / 10
            : 0;
          const leftoverGrams = calcLeftover(boughtGrams);
          const amountLabel = formatShopAmount(it.key, boughtGrams);
          return {
            ...it,
            amountLabel,
            boughtGrams,
            leftoverGrams,
            isBoughtCustom: hasCustomBought,
            packs: undefined,
            price,
            savings,
          };
        }

        const defaultPacks = Math.max(1, Math.ceil(it.grams / it.deal.packGrams - 0.05));
        const defaultBought = defaultPacks * it.deal.packGrams;
        const targetBought = hasCustomBought ? Math.max(Math.round(it.grams), Math.round(customBought)) : defaultBought;
        const packs = hasCustomBought
          ? Math.max(1, Math.ceil(targetBought / it.deal.packGrams - 0.05))
          : defaultPacks;
        const boughtGrams = hasCustomBought ? packs * it.deal.packGrams : defaultBought;
        const price = Math.round(packs * it.deal.price * 10) / 10;
        const savings = it.deal.originalPrice
          ? Math.round(packs * (it.deal.originalPrice - it.deal.price) * 10) / 10
          : 0;
        const leftoverGrams = calcLeftover(boughtGrams);
        const amountLabel = `${packs}× ${formatUnitLabelCs(it.deal.unitLabel)}`;
        return {
          ...it,
          amountLabel,
          boughtGrams,
          leftoverGrams,
          isBoughtCustom: hasCustomBought,
          packs,
          price,
          savings,
        };
      }

      const stdPack = STANDARD_PACK_GRAMS[it.key];
      const pieceG = NUTRITION_DB[it.key]?.pieceGrams;
      let defaultBought = Math.round(it.grams);
      if (stdPack) {
        defaultBought = Math.max(1, Math.ceil(it.grams / stdPack - 0.05)) * stdPack;
      } else if (pieceG) {
        defaultBought = Math.max(1, Math.ceil(it.grams / pieceG)) * pieceG;
      }

      const boughtGrams = hasCustomBought ? Math.max(Math.round(it.grams), Math.round(customBought)) : defaultBought;
      const leftoverGrams = calcLeftover(boughtGrams);
      const amountLabel = formatShopAmount(it.key, boughtGrams);
      const ppk = NUTRITION_DB[it.key]?.pricePerKg ?? 80;
      return {
        ...it,
        amountLabel,
        boughtGrams,
        leftoverGrams,
        isBoughtCustom: hasCustomBought,
        price: Math.round(((boughtGrams / 1000) * ppk) * 10) / 10,
      };
    });

  const pantryStaplesCount = rawItems.filter((i) => i.isPantryStaple).length;

  if (options.hidePantryStaples) {
    rawItems = rawItems.filter((i) => !i.isPantryStaple);
  }

  // Třídění podle supermarketových oddělení, následně abecedně
  rawItems.sort((a, b) => {
    const depDiff = DEPARTMENT_ORDER.indexOf(a.department) - DEPARTMENT_ORDER.indexOf(b.department);
    if (depDiff !== 0) return depDiff;
    return a.name.localeCompare(b.name, 'cs');
  });

  const total = rawItems.reduce((s, i) => s + i.price, 0);
  const days = plan.days.length || 1;
  const leftoverItems: LeftoverStockItem[] = rawItems
    .filter((i) => i.leftoverGrams > 0)
    .map((i) => ({ key: i.key, name: i.name, leftoverGrams: i.leftoverGrams }));
  const leftoverStock: Record<string, number> = Object.fromEntries(
    leftoverItems.map((i) => [i.key, i.leftoverGrams]),
  );

  return {
    items: rawItems,
    total,
    savings: rawItems.reduce((s, i) => s + i.savings, 0),
    saleTotal: rawItems.filter((i) => i.deal).reduce((s, i) => s + i.price, 0),
    perPersonPerDay: consumption / days,
    days,
    persons,
    pantryStaplesCount,
    homeExcludedCount,
    leftoverStock,
    leftoverItems,
  };
}

/**
 * Vrátí přebytky z položek, které už uživatel v nákupním seznamu odškrtl do košíku.
 */
export function getCheckedLeftovers(summary: ShoppingSummary, checkedKeys: string[]): LeftoverStockItem[] {
  const checkedSet = new Set(checkedKeys);
  return summary.items
    .filter((item) => checkedSet.has(item.key) && item.leftoverGrams > 0)
    .map((item) => ({ key: item.key, name: item.name, leftoverGrams: item.leftoverGrams }));
}

/**
 * Přičte přebytky z aktuálně odškrtnutých položek do domácích zásob („Co mám doma“)
 * BEZ odečítání spotřeby rozdělaného týdne a bez dvojitého přičtení už uložených položek.
 */
export function addCheckedLeftoversToStock(
  profile: UserProfile,
  summary: ShoppingSummary,
  checkedKeys: string[],
  alreadyAppliedKeys: string[] = [],
): {
  homeStock: Record<string, number>;
  homeIngredients: string[];
  appliedKeys: string[];
  addedLeftovers: LeftoverStockItem[];
} {
  const alreadySet = new Set(alreadyAppliedKeys);
  const unappliedChecked = checkedKeys.filter((k) => !alreadySet.has(k));
  const addedLeftovers = getCheckedLeftovers(summary, unappliedChecked);

  const nextStock: Record<string, number> = { ...(profile.homeStock ?? {}) };
  for (const item of addedLeftovers) {
    nextStock[item.key] = Math.round((nextStock[item.key] ?? 0) + item.leftoverGrams);
    alreadySet.add(item.key);
  }

  const homeIngredients = Array.from(
    new Set([...(profile.homeIngredients ?? []), ...Object.keys(nextStock)]),
  );

  return {
    homeStock: nextStock,
    homeIngredients,
    appliedKeys: Array.from(alreadySet),
    addedLeftovers,
  };
}

/**
 * Přepočítá stav zásob doma („Co mám doma“) na další období:
 * 1) Odečte to, co se v aktuálním jídelníčku spotřebovalo z předchozích domácích zásob
 *    (kromě klíčů z `alreadyAppliedKeys`, u kterých už je uložen čistý přebytek po spotřebě).
 * 2) Přičte přebytky z dosud nepřičtených odškrtnutých položek nákupu.
 */
export function computeRolloverHomeStock(
  plan: MealPlan,
  profile: UserProfile,
  summary: ShoppingSummary,
  checkedKeys: string[],
  alreadyAppliedKeys: string[] = [],
): {
  homeStock: Record<string, number>;
  homeIngredients: string[];
  addedLeftovers: LeftoverStockItem[];
} {
  const alreadySet = new Set(alreadyAppliedKeys);
  const consumedByKey = new Map<string, number>();
  for (const day of plan.days) {
    for (const meal of day.meals) {
      for (const ing of meal.ingredients) {
        consumedByKey.set(ing.key, (consumedByKey.get(ing.key) ?? 0) + ing.grams * profile.persons);
      }
    }
  }

  const nextStock: Record<string, number> = {};
  for (const [key, curGrams] of Object.entries(profile.homeStock ?? {})) {
    if (curGrams <= 0) continue;
    if (alreadySet.has(key)) {
      nextStock[key] = Math.round(curGrams);
      continue;
    }
    const used = consumedByKey.get(key) ?? 0;
    const left = Math.round(curGrams - used);
    const minKeep = NUTRITION_DB[key]?.pieceGrams ?? 15;
    if (left >= minKeep) {
      nextStock[key] = left;
    }
  }

  const unappliedChecked = checkedKeys.filter((k) => !alreadySet.has(k));
  const addedLeftovers = getCheckedLeftovers(summary, unappliedChecked);
  for (const item of addedLeftovers) {
    nextStock[item.key] = Math.round((nextStock[item.key] ?? 0) + item.leftoverGrams);
  }

  // Zachovej pouze zbývající zásoby nebo ručně označené položky bez číselné hodnoty, které se nespotřebovaly
  const remainingUnquantified = (profile.homeIngredients ?? []).filter(
    (key) => (profile.homeStock ?? {})[key] === undefined && (!consumedByKey.has(key) || alreadySet.has(key)),
  );
  const homeIngredients = Array.from(
    new Set([...remainingUnquantified, ...Object.keys(nextStock)]),
  );

  return {
    homeStock: nextStock,
    homeIngredients,
    addedLeftovers,
  };
}

export interface StoreCategoryGroup {
  department: ShopDepartment;
  title: string;
  emoji: string;
  items: ShoppingItem[];
}

export interface StoreShoppingGroup {
  store: string;
  isDealStore: boolean;
  itemCount: number;
  totalPrice: number;
  totalSavings: number;
  departments: StoreCategoryGroup[];
}

/**
 * Rozdělí položky nákupního seznamu primárně podle jednotlivých obchodů (např. Lidl, Kaufland, Albert)
 * a uvnitř každého obchodu sekundárně podle 5 supermarketových oddělení (ovoce/zelenina, maso, mléčné...).
 * Volitelný parametr `storeOrder` zafixuje pořadí obchodů, aby sekce během odškrtávání nepřeskakovaly.
 */
export function groupShoppingByStoreAndDepartment(
  items: ShoppingItem[],
  storeOrder?: string[],
): StoreShoppingGroup[] {
  const storeMap = new Map<string, ShoppingItem[]>();

  for (const item of items) {
    const store = item.deal?.store ?? 'Běžný nákup (kdekoliv)';
    if (!storeMap.has(store)) storeMap.set(store, []);
    storeMap.get(store)!.push(item);
  }

  const orderIndex = storeOrder ? new Map(storeOrder.map((s, idx) => [s, idx])) : null;

  // Seřadíme obchody: pokud máme stabilní pořadí z celého seznamu, držíme ho; jinak podle počtu položek
  const storeNames = Array.from(storeMap.keys()).sort((a, b) => {
    const aIsCommon = a.startsWith('Běžný nákup');
    const bIsCommon = b.startsWith('Běžný nákup');
    if (aIsCommon && !bIsCommon) return 1;
    if (!aIsCommon && bIsCommon) return -1;
    if (orderIndex) {
      const aIdx = orderIndex.get(a);
      const bIdx = orderIndex.get(b);
      if (aIdx !== undefined && bIdx !== undefined && aIdx !== bIdx) return aIdx - bIdx;
    }
    const aCount = storeMap.get(a)!.length;
    const bCount = storeMap.get(b)!.length;
    if (bCount !== aCount) return bCount - aCount;
    return a.localeCompare(b, 'cs');
  });

  return storeNames.map((store) => {
    const storeItems = storeMap.get(store)!;
    const isDealStore = !store.startsWith('Běžný nákup');
    const totalPrice = Math.round(storeItems.reduce((s, i) => s + i.price, 0) * 10) / 10;
    const totalSavings = Math.round(storeItems.reduce((s, i) => s + i.savings, 0) * 10) / 10;

    const departments: StoreCategoryGroup[] = DEPARTMENT_ORDER.map((dep) => {
      const conf = DEPARTMENT_CONFIG[dep];
      const deptItems = storeItems
        .filter((i) => i.department === dep)
        .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
      return {
        department: dep,
        title: conf.title,
        emoji: conf.emoji,
        items: deptItems,
      };
    }).filter((d) => d.items.length > 0);

    return {
      store,
      isDealStore,
      itemCount: storeItems.length,
      totalPrice,
      totalSavings,
      departments,
    };
  });
}

/**
 * Export nákupního seznamu jako naformátovaný čistý text optimalizovaný
 * pro rychlé odeslání přes WhatsApp nebo uložení do Apple / Google Poznámek,
 * rozdělený přehledně podle obchodů a kategorií.
 */
export function shoppingListToText(s: ShoppingSummary): string {
  const lines: string[] = [
    `🛒 ŠETŘÍLEK – NÁKUPNÍ SEZNAM DLE OBCHODŮ`,
    `📅 Období: ${s.days} ${s.days === 1 ? 'den' : s.days < 5 ? 'dny' : 'dní'} | 👥 ${s.persons} ${s.persons === 1 ? 'osoba' : s.persons < 5 ? 'osoby' : 'osob'}`,
    `💰 Celková cena nákupu: ~${Math.round(s.total)} Kč (Úspora ze slev: ~${Math.round(s.savings)} Kč)`,
    '',
  ];

  const storeGroups = groupShoppingByStoreAndDepartment(s.items);

  for (const sg of storeGroups) {
    const storeHeader = sg.isDealStore
      ? `🏪 ${sg.store.toUpperCase()} (${sg.itemCount} položek • ~${Math.round(sg.totalPrice)} Kč${sg.totalSavings > 0 ? ` • úspora ~${Math.round(sg.totalSavings)} Kč` : ''})`
      : `🛒 ${sg.store.toUpperCase()} (${sg.itemCount} položek • ~${Math.round(sg.totalPrice)} Kč)`;

    lines.push('═'.repeat(Math.min(50, storeHeader.length + 2)));
    lines.push(storeHeader);
    lines.push('═'.repeat(Math.min(50, storeHeader.length + 2)));

    for (const dep of sg.departments) {
      lines.push(`\n${dep.title.toUpperCase()}`);
      for (const item of dep.items) {
        let line = `[ ] ${item.name}: ${item.amountLabel}`;
        if (item.deal) {
          line += ` 👉 AKCE ${item.deal.store} (${Math.round(item.deal.price)} Kč / ${item.deal.unitLabel})`;
        }
        lines.push(line);
      }
    }
    lines.push('');
  }

  lines.push('Vygenerováno chytrou aplikací Šetřílek ze slev');
  return lines.join('\n');
}

/**
 * Vygeneruje několik deterministických kandidátů jídelníčku a automaticky vybere
 * validní variantu s nejnižší reálnou cenou nákupu u pokladny (včetně započtení
 * domácích zásob, celých balení a spotřeby).
 */
export function generateCheapestMealPlan(
  profile: UserProfile,
  deals: Deal[],
  opts: { baseSeed?: number; candidates?: number; hidePantryStaples?: boolean } = {},
): MealPlan {
  const baseSeed = opts.baseSeed ?? 101;
  const count = Math.max(1, Math.min(16, opts.candidates ?? 8));
  let bestPlan: MealPlan | null = null;
  let bestErrors = Infinity;
  let bestScore = Infinity;

  for (let i = 0; i < count; i++) {
    const candidate = generateMealPlan(profile, deals, { seed: baseSeed + i * 17 });
    const errors = candidate.issues.filter((iss) => iss.level === 'error').length;
    const shop = buildShoppingList(candidate, profile.persons, {
      hidePantryStaples: opts.hidePantryStaples,
      homeIngredients: profile.homeIngredients,
      homeStock: profile.homeStock,
    });
    const consumption = candidate.days.reduce((s, d) => s + d.cost, 0) * profile.persons;
    const compositeCost = shop.total + consumption * 0.35;

    if (errors < bestErrors || (errors === bestErrors && compositeCost < bestScore)) {
      bestPlan = candidate;
      bestErrors = errors;
      bestScore = compositeCost;
    }
  }

  return bestPlan ?? generateMealPlan(profile, deals, { seed: baseSeed });
}
