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

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Produkty z letáků, které nejsou základní suroviny (pečivo/sladkosti/uzeniny/hotovky). */
export const GLOBAL_DEAL_EXCLUSIONS =
  /(^|[^a-z0-9])(vanock\w*|mazanec|croissant|kolac\w*|susenk\w*|oplatk\w*|cokolad\w*|zmrzlin\w*|pudink\w*|dezert\w*|dort\w*|bucht\w*|tycink\w*|chips\w*|krupk\w*|pomazank\w*|bujon\w*|masox|dresink\w*|tatarsk\w*|majonez\w*|kecup\w*|horcic\w*|polevk\w*|pastik\w*|parek|parky|klobas\w*|salam\w*|vysocin\w*|polican|slanin\w*|skvark\w*|sadl\w*|margarin\w*|flora|rama|hera|perla|praci|avivaz|sampon)(?=$|[^a-z0-9])/;

/** Specifická vyloučení pro konkrétní suroviny (např. kondenzované mléko ≠ mléko, čtvrtky s kostí ≠ vykostěná stehna). */
export const PER_KEY_DEAL_EXCLUSIONS: Record<string, RegExp> = {
  mleko: /(^|[^a-z0-9])(kondenzovan\w*|salko|pikao|piknik|susen\w*|kokosov\w*|sojov\w*|ovesn\w*|mandlov\w*|ryzov\w*|kakaov\w*|ochucen\w*|acidofiln\w*|kefir\w*)(?=$|[^a-z0-9])/,
  maslo: /(^|[^a-z0-9])(arasidov\w*|mandlov\w*|kakaov\w*|bambuck\w*|pomazankov\w*|peciv\w*|rohlik\w*|chleb\w*|baget\w*|toust\w*)(?=$|[^a-z0-9])/,
  kureci_stehna: /(^|[^a-z0-9])(ctvrtk\w*|s kosti)(?=$|[^a-z0-9])/,
  veprova_kyta: /(^|[^a-z0-9])(divocak\w*|jelen\w*|srnc\w*|danci\w*|jehnec\w*|kruti|kureci|hovezi)(?=$|[^a-z0-9])/,
  chleb: /(^|[^a-z0-9])(chlebicek|chlebicky|strouhank\w*|knedlik\w*|krekry|suchar\w*)(?=$|[^a-z0-9])/,
  ryze: /(^|[^a-z0-9])(chlebick\w*|kase|mlek\w*|napoj\w*|nudl\w*|mouk\w*|sirup\w*|ocet)(?=$|[^a-z0-9])/,
  vejce: /(^|[^a-z0-9])(kinder|velikonocn\w*|liker\w*|testovin\w*)(?=$|[^a-z0-9])/,
  brambory: /(^|[^a-z0-9])(knedlik\w*|hranolk\w*|kroket\w*|lupink\w*|kase|salat|plack\w*|bramborak\w*)(?=$|[^a-z0-9])/,
  testoviny: /(^|[^a-z0-9])(salat|omack\w*|lasagn\w*|vajecn\w*|polevk\w*)(?=$|[^a-z0-9])/,
  celozrnne_testoviny: /(^|[^a-z0-9])(salat|omack\w*|lasagn\w*|vajecn\w*|polevk\w*)(?=$|[^a-z0-9])/,
  okurka: /(^|[^a-z0-9])(znojmia|sterilovan\w*|nakladan\w*|kysel\w*|lahudkov\w*|cornichon\w*)(?=$|[^a-z0-9])/,
  jablko: /(^|[^a-z0-9])(granatov\w*|dzus\w*|most\w*|pyre|presnidavk\w*|susen\w*)(?=$|[^a-z0-9])/,
  cibule: /(^|[^a-z0-9])(jarni|lahudkov\w*|smazen\w*|nakladan\w*)(?=$|[^a-z0-9])/,
  tvaroh: /(^|[^a-z0-9])(strudl\w*|knedlik\w*|termix|pribinac\w*|lipanek|tvarohac\w*|ochucen\w*|jahod\w*|vanilk\w*|boruvk\w*)(?=$|[^a-z0-9])/,
  tvaroh_light: /(^|[^a-z0-9])(strudl\w*|knedlik\w*|termix|pribinac\w*|lipanek|tvarohac\w*|ochucen\w*|jahod\w*|vanilk\w*|boruvk\w*)(?=$|[^a-z0-9])/,
  skyr: /(^|[^a-z0-9])(jahod\w*|boruvk\w*|malin\w*|vanilk\w*|broskev|mango|ochucen\w*|ovocn\w*|napoj\w*|drink\w*)(?=$|[^a-z0-9])/,
  sunka: /(^|[^a-z0-9])(pizza|baget\w*|sendvic\w*|toust\w*)(?=$|[^a-z0-9])/,
};

const NORMALIZED_SYNONYMS: { ing: Ingredient; synonyms: { text: string; re: RegExp }[] }[] = NUTRITION_DB_LIST.map(
  (ing) => ({
    ing,
    synonyms: ing.synonyms
      .map(normalize)
      .filter(Boolean)
      .map((text) => ({
        text,
        re: new RegExp(`(^|[^a-z0-9])${escapeRegExp(text)}(?=$|[^a-z0-9])`),
      })),
  }),
);

/**
 * Spáruje volný název (z letáku) se surovinou v databázi.
 * Používá shodu celých slov + vyloučení nevhodných produktů (např. „Vánočka máslová“ ≠ máslo),
 * a vybírá nejdelší shodu synonyma, aby "kuřecí stehna" nevyhrálo nad "kuřecí prsa".
 */
export function matchIngredient(name: string): Ingredient | undefined {
  const n = normalize(name);
  if (!n || GLOBAL_DEAL_EXCLUSIONS.test(n)) return undefined;

  let best: { ing: Ingredient; len: number } | undefined;
  for (const entry of NORMALIZED_SYNONYMS) {
    const keyExcl = PER_KEY_DEAL_EXCLUSIONS[entry.ing.key];
    if (keyExcl?.test(n)) continue;

    for (const s of entry.synonyms) {
      if (s.re.test(n) && (!best || s.text.length > best.len)) {
        best = { ing: entry.ing, len: s.text.length };
      }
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
