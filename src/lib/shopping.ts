import { NUTRITION_DB, type ShopDepartment } from '../data/nutritionDb';
import type { MealPlan, PlannedIngredient, ShopCategory } from '../types';

export interface ShoppingItem {
  key: string;
  name: string;
  grams: number;
  amountLabel: string;
  department: ShopDepartment;
  category: ShopCategory;
  legacyCategory: ShopCategory;
  isPantryStaple: boolean;
  deal?: PlannedIngredient['deal'];
  packs?: number;
  price: number; // Kč za nákup (celá balení u akcí, na váhu u ostatních)
  savings: number;
  homeUsedGrams?: number;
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

/**
 * Lidsky srozumitelné zobrazení množství a kusů:
 * např. "Cibule ~350 g (cca 3–4 ks)", "Vejce 6 ks (360 g)", "Brambory 1,2 kg".
 */
export function formatShopAmount(key: string, grams: number): string {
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

  if (key === 'tofu') {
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

  if (key === 'hovezi_mlete') {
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

/**
 * Agreguje identické suroviny ze všech receptů do jedné položky,
 * roztřídí do 5 supermarketových oddělení a umožňuje vyloučit spížní základy.
 */
export function buildShoppingList(
  plan: MealPlan,
  persons: number,
  options: { hidePantryStaples?: boolean; homeIngredients?: string[]; homeStock?: Record<string, number> } = {},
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
            amountLabel: '',
            department: dbItem?.department ?? 'pantry',
            category: ing.shopCategory,
            legacyCategory: ing.shopCategory,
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
      const amountLabel = formatShopAmount(it.key, it.grams);
      if (it.deal) {
        // Vážené zboží (uvedené v letáku za 1 kg) se v obchodě platí dle skutečně navážené gramáže
        if (WEIGHED_ITEMS.has(it.key) && it.deal.packGrams === 1000) {
          const weightKg = it.grams / 1000;
          const price = Math.round(weightKg * it.deal.price * 10) / 10;
          const savings = it.deal.originalPrice
            ? Math.round(weightKg * (it.deal.originalPrice - it.deal.price) * 10) / 10
            : 0;
          return { ...it, amountLabel, packs: undefined, price, savings };
        }
        const packs = Math.max(1, Math.ceil(it.grams / it.deal.packGrams - 0.05));
        const price = Math.round(packs * it.deal.price * 10) / 10;
        const savings = it.deal.originalPrice
          ? Math.round(packs * (it.deal.originalPrice - it.deal.price) * 10) / 10
          : 0;
        return { ...it, amountLabel, packs, price, savings };
      }
      const ppk = NUTRITION_DB[it.key]?.pricePerKg ?? 80;
      return { ...it, amountLabel, price: Math.round(((it.grams / 1000) * ppk) * 10) / 10 };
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
 */
export function groupShoppingByStoreAndDepartment(items: ShoppingItem[]): StoreShoppingGroup[] {
  const storeMap = new Map<string, ShoppingItem[]>();

  for (const item of items) {
    const store = item.deal?.store ?? 'Běžný nákup (kdekoliv)';
    if (!storeMap.has(store)) storeMap.set(store, []);
    storeMap.get(store)!.push(item);
  }

  // Seřadíme obchody: akční supermarkety s nejvíce položkami nejdříve, běžný nákup na konec
  const storeNames = Array.from(storeMap.keys()).sort((a, b) => {
    const aIsCommon = a.startsWith('Běžný nákup');
    const bIsCommon = b.startsWith('Běžný nákup');
    if (aIsCommon && !bIsCommon) return 1;
    if (!aIsCommon && bIsCommon) return -1;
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
