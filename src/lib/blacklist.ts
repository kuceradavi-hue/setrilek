import { NUTRITION_DB_LIST } from '../data/nutritionDb';
import type { DietType, Ingredient } from '../types';

/** Lowercase + odstranění diakritiky. */
export const normalize = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

export const DIET_CONFIG: Record<DietType, { label: string; description: string; exclusions: string[] }> = {
  omnivore: {
    label: 'Klasická',
    description: 'Pestrá strava včetně masa a ryb',
    exclusions: [],
  },
  vegetarian: {
    label: 'Vegetarián',
    description: 'Bez masa, ryb a mořských plodů',
    exclusions: ['maso', 'ryby', 'mořské plody'],
  },
  vegan: {
    label: 'Vegan',
    description: 'Čistě rostlinná strava bez masa, ryb, vajec, mléka a medu',
    exclusions: ['maso', 'ryby', 'mořské plody', 'vejce', 'laktóza', 'med'],
  },
};

export function getEffectiveBlacklist(diet: DietType | undefined, blacklist: string[]): string[] {
  const autoExclusions = diet ? DIET_CONFIG[diet]?.exclusions ?? [] : [];
  return Array.from(new Set([...autoExclusions, ...blacklist]));
}

/** Rychlé volby pro blacklist (zobrazují se jako chipy). */
export const QUICK_BLACKLIST = [
  'houby',
  'koriandr',
  'mořské plody',
  'vepřové maso',
  'laktóza',
  'lepek',
  'ořechy',
  'vejce',
  'ryby',
  'sója',
];

/** Mapování běžných výrazů na interní tagy surovin (normalizované). */
const ALIASES: Record<string, string[]> = {
  laktoza: ['laktoza'],
  mleko: ['laktoza', 'mlecne'],
  'mlecne vyrobky': ['mlecne'],
  mlecne: ['mlecne'],
  syr: ['mlecne'],
  veprove: ['veprove maso'],
  veprovina: ['veprove maso'],
  'veprove maso': ['veprove maso'],
  hovezi: ['hovezi maso'],
  'hovezi maso': ['hovezi maso'],
  maso: ['maso'],
  drubez: ['drubez'],
  'morske plody': ['morske plody'],
  korysi: ['morske plody', 'korysi'],
  gluten: ['lepek'],
  lepek: ['lepek'],
  orechy: ['orechy'],
  arasidy: ['arasidy'],
  soja: ['soja'],
  ryby: ['ryby'],
  ryba: ['ryby'],
  houby: ['houby'],
  vejce: ['vejce'],
  koriandr: ['koriandr'],
};

interface Matchable {
  name: string;
  tags?: string[];
  synonyms?: string[];
}

interface NormalizedMatchable {
  tags: string[];
  texts: string[];
  words: string[];
}

const MATCHABLE_CACHE = new WeakMap<Matchable, NormalizedMatchable>();

function getNormalizedMatchable(item: Matchable): NormalizedMatchable {
  let cached = MATCHABLE_CACHE.get(item);
  if (!cached) {
    const tags = (item.tags ?? []).map(normalize);
    const texts = [item.name, ...(item.synonyms ?? [])].map(normalize);
    const words: string[] = [];
    for (const t of texts) {
      for (const w of t.split(/[\s,()/-]+/)) {
        if (w.length > 0) words.push(w);
      }
    }
    cached = { tags, texts, words };
    MATCHABLE_CACHE.set(item, cached);
  }
  return cached;
}

/** Odpovídá surovina danému výrazu z blacklistu? (tagy, aliasy, názvy i synonyma) */
export function ingredientMatchesTerm(item: Matchable, rawTerm: string): boolean {
  const term = normalize(rawTerm);
  if (!term) return false;

  const { tags, texts, words } = getNormalizedMatchable(item);
  const aliasTags = ALIASES[term] ?? [term];
  if (tags.some((t) => aliasTags.includes(t))) return true;

  // jednoduchý "stemming" pro volné výrazy (rajčata -> rajca…, kuřecí -> kurec…)
  const stem = term.length > 5 ? term.slice(0, -2) : term;
  return texts.some((t) => t.includes(term)) || words.some((w) => w.startsWith(stem));
}

export function isBlacklisted(item: Matchable, blacklist: string[]): boolean {
  return blacklist.some((term) => ingredientMatchesTerm(item, term));
}

/** Vrátí výraz z blacklistu, který danou surovinu blokuje (pro hlášení chyb). */
export function blockingTerm(item: Matchable, blacklist: string[]): string | undefined {
  return blacklist.find((term) => ingredientMatchesTerm(item, term));
}

const NORMALIZED_SYNONYMS: { ing: Ingredient; synonyms: string[] }[] = NUTRITION_DB_LIST.map((ing) => ({
  ing,
  synonyms: ing.synonyms.map(normalize).filter(Boolean),
}));

/**
 * Spáruje volný název (z letáku) se surovinou v databázi.
 * Vybírá nejdelší shodu synonyma, aby "kuřecí stehna" nevyhrálo nad "kuřecí prsa".
 */
export function matchIngredient(name: string): Ingredient | undefined {
  const n = normalize(name);
  let best: { ing: Ingredient; len: number } | undefined;
  for (const entry of NORMALIZED_SYNONYMS) {
    for (const s of entry.synonyms) {
      if (n.includes(s) && (!best || s.length > best.len)) best = { ing: entry.ing, len: s.length };
    }
  }
  return best?.ing;
}

/** Přidá výraz do blacklistu bez duplicit (porovnání bez diakritiky). */
export function addTerm(list: string[], term: string): string[] {
  const t = term.trim();
  if (!t) return list;
  if (list.some((x) => normalize(x) === normalize(t))) return list;
  return [...list, t];
}
