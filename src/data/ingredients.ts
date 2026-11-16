import type { Ingredient, Nutrition, ShopCategory } from '../types';

type Macro = [kcal: number, protein: number, carbs: number, fat: number];

function ing(
  key: string,
  name: string,
  [kcal, protein, carbs, fat]: Macro,
  pricePerKg: number,
  shopCategory: ShopCategory,
  tags: string[] = [],
  synonyms: string[] = [],
  pieceGrams?: number,
): Ingredient {
  const per100: Nutrition = { kcal, protein, carbs, fat };
  return { key, name, per100, pricePerKg, shopCategory, tags, synonyms: [name, ...synonyms], pieceGrams };
}

/**
 * Databáze surovin (nutriční hodnoty / 100 g, orientační běžné ceny Kč/kg).
 * Tagy slouží pro blacklist – alergeny i kategorie (maso, ryby, mléčné…).
 */
export const INGREDIENT_LIST: Ingredient[] = [
  // --- Maso & ryby ---
  ing('kureci_prsa', 'Kuřecí prsa', [110, 23, 0, 1.5], 199, 'maso', ['maso', 'drůbež', 'kuřecí'], ['kuřecí prsní', 'kuřecí řízky', 'kuřecí filet']),
  ing('kureci_stehna', 'Kuřecí stehna bez kosti', [180, 18, 0, 12], 169, 'maso', ['maso', 'drůbež', 'kuřecí'], ['kuřecí stehna', 'kuřecí horní stehna']),
  ing('kruti_prsa', 'Krůtí prsa', [105, 24, 0, 1], 249, 'maso', ['maso', 'drůbež'], ['krůtí prsní', 'krůtí řízky', 'krůtí maso']),
  ing('hovezi_mlete', 'Hovězí mleté maso', [220, 19, 0, 16], 249, 'maso', ['maso', 'hovězí maso'], ['mleté hovězí', 'hovězí mleté']),
  ing('veprova_panenka', 'Vepřová panenka', [140, 21, 0, 6], 239, 'maso', ['maso', 'vepřové maso'], ['panenka']),
  ing('veprova_krkovice', 'Vepřová krkovice', [250, 17, 0, 20], 179, 'maso', ['maso', 'vepřové maso'], ['krkovice']),
  ing('losos', 'Losos filet', [200, 20, 0, 13], 549, 'ryby', ['ryby'], ['losos', 'lososový filet']),
  ing('treska', 'Treska filet', [80, 18, 0, 0.7], 329, 'ryby', ['ryby'], ['treska', 'tresčí filé', 'aljašská treska']),
  ing('krevety', 'Krevety', [85, 18, 0, 1], 549, 'ryby', ['mořské plody', 'korýši'], ['krevety', 'krevetky']),
  ing('tunak', 'Tuňák ve vlastní šťávě', [115, 26, 0, 1], 260, 'ryby', ['ryby'], ['tuňák']),

  // --- Mléčné & vejce ---
  ing('vejce', 'Vejce', [140, 12.5, 0.7, 10], 83, 'vejce', ['vejce'], ['vejce m', 'vejce l', 'slepičí vejce'], 60),
  ing('tvaroh', 'Tvaroh polotučný', [105, 13, 3.5, 4.5], 99, 'mlecne', ['laktóza', 'mléčné'], ['tvaroh', 'měkký tvaroh']),
  ing('tvaroh_light', 'Tvaroh odtučněný', [68, 12, 4, 0.5], 99, 'mlecne', ['laktóza', 'mléčné'], ['odtučněný tvaroh', 'tvaroh light']),
  ing('skyr', 'Skyr bílý', [63, 11, 4, 0.2], 119, 'mlecne', ['laktóza', 'mléčné'], ['skyr', 'islandský jogurt', 'řecký jogurt', 'bílý jogurt']),
  ing('cottage', 'Cottage sýr', [100, 12, 3, 4.5], 139, 'mlecne', ['laktóza', 'mléčné'], ['cottage', 'cottage cheese', 'žervé']),
  ing('eidam', 'Eidam 30 %', [260, 30, 1, 16], 179, 'mlecne', ['laktóza', 'mléčné'], ['eidam', 'sýr eidam', 'gouda']),
  ing('mleko', 'Mléko polotučné', [47, 3.4, 4.8, 1.5], 20, 'mlecne', ['laktóza', 'mléčné'], ['mléko', 'trvanlivé mléko']),
  ing('maslo', 'Máslo', [740, 0.7, 0.6, 82], 280, 'tuky', ['laktóza', 'mléčné'], ['máslo', 'čerstvé máslo']),
  ing('tofu', 'Tofu natural', [125, 13, 2, 7], 166, 'lusteniny', ['sója'], ['tofu']),

  // --- Přílohy & pečivo ---
  ing('ryze', 'Rýže basmati', [350, 7.5, 78, 0.6], 70, 'prilohy', [], ['rýže', 'rýže jasmínová', 'basmati']),
  ing('testoviny', 'Těstoviny semolinové', [355, 12, 72, 1.5], 50, 'prilohy', ['lepek'], ['těstoviny', 'penne', 'špagety', 'fusilli']),
  ing('brambory', 'Brambory', [77, 2, 17, 0.1], 20, 'zelenina', [], ['brambory', 'konzumní brambory']),
  ing('batata', 'Batáty', [86, 1.6, 20, 0.1], 60, 'zelenina', [], ['batáty', 'sladké brambory']),
  ing('vlocky', 'Ovesné vločky', [370, 13, 60, 7], 56, 'prilohy', ['lepek'], ['ovesné vločky', 'vločky']),
  ing('chleb', 'Žitný chléb', [240, 8, 45, 2], 70, 'pecivo', ['lepek'], ['chléb', 'žitný chléb', 'kváskový chléb']),
  ing('tortilla', 'Pšeničná tortilla', [310, 8, 52, 7.5], 120, 'pecivo', ['lepek'], ['tortilla', 'tortilly', 'wrap']),
  ing('kuskus', 'Kuskus', [360, 12, 72, 1], 70, 'prilohy', ['lepek'], ['kuskus']),
  ing('quinoa', 'Quinoa', [368, 14, 64, 6], 199, 'prilohy', [], ['quinoa', 'merlík']),
  ing('cocka', 'Červená čočka', [340, 24, 50, 1.5], 70, 'lusteniny', [], ['čočka', 'červená čočka']),
  ing('cizrna', 'Cizrna (sterilovaná)', [120, 7, 16, 2.5], 60, 'lusteniny', [], ['cizrna']),

  // --- Zelenina & ovoce ---
  ing('brokolice', 'Brokolice', [34, 2.8, 7, 0.4], 70, 'zelenina', [], ['brokolice']),
  ing('paprika', 'Paprika', [30, 1, 6, 0.3], 80, 'zelenina', [], ['paprika', 'papriky', 'paprika mix']),
  ing('rajcata', 'Rajčata', [18, 0.9, 3.9, 0.2], 60, 'zelenina', [], ['rajčata', 'cherry rajčata', 'rajče']),
  ing('rajcata_pasirovana', 'Pasírovaná rajčata', [30, 1.5, 5, 0.2], 50, 'ostatni', [], ['pasírovaná rajčata', 'drcená rajčata', 'passata']),
  ing('okurka', 'Okurka salátová', [15, 0.7, 3.6, 0.1], 50, 'zelenina', [], ['okurka', 'okurky']),
  ing('spenat', 'Baby špenát', [23, 2.9, 3.6, 0.4], 200, 'zelenina', [], ['špenát', 'baby špenát']),
  ing('cuketa', 'Cuketa', [17, 1.2, 3.1, 0.3], 50, 'zelenina', [], ['cuketa', 'cukety']),
  ing('zampiony', 'Žampiony', [22, 3.1, 3.3, 0.3], 110, 'zelenina', ['houby'], ['žampiony', 'houby']),
  ing('cibule', 'Cibule', [40, 1.1, 9, 0.1], 25, 'zelenina', [], ['cibule']),
  ing('cesnek', 'Česnek', [149, 6.4, 33, 0.5], 150, 'zelenina', [], ['česnek']),
  ing('mrkev', 'Mrkev', [41, 0.9, 10, 0.2], 25, 'zelenina', [], ['mrkev']),
  ing('fazolky', 'Fazolové lusky', [31, 1.8, 7, 0.2], 90, 'zelenina', [], ['fazolové lusky', 'fazolky', 'zelené fazolky']),
  ing('koriandr', 'Koriandr čerstvý', [23, 2.1, 3.7, 0.5], 600, 'zelenina', ['koriandr', 'bylinky'], ['koriandr']),
  ing('banan', 'Banán', [89, 1.1, 23, 0.3], 32, 'ovoce', [], ['banány', 'banán']),
  ing('jablko', 'Jablko', [52, 0.3, 14, 0.2], 35, 'ovoce', [], ['jablka', 'jablko']),
  ing('boruvky', 'Borůvky (mražené)', [57, 0.7, 14, 0.3], 230, 'ovoce', [], ['borůvky', 'lesní ovoce']),
  ing('avokado', 'Avokádo', [160, 2, 9, 15], 180, 'ovoce', [], ['avokádo']),

  // --- Tuky & ostatní ---
  ing('olivovy_olej', 'Olivový olej', [884, 0, 0, 100], 300, 'tuky', [], ['olivový olej', 'olej extra panenský']),
  ing('arasidove_maslo', 'Arašídové máslo', [600, 25, 15, 50], 200, 'tuky', ['arašídy', 'ořechy'], ['arašídové máslo', 'arašídový krém']),
  ing('vlasske_orechy', 'Vlašské ořechy', [654, 15, 14, 65], 380, 'tuky', ['ořechy'], ['vlašské ořechy', 'ořechy']),
  ing('med', 'Med', [304, 0.3, 82, 0], 220, 'ostatni', ['med'], ['med', 'květový med']),
  ing('kokosove_mleko', 'Kokosové mléko', [180, 1.8, 3, 18], 120, 'ostatni', [], ['kokosové mléko']),
  ing('sojova_omacka', 'Sójová omáčka', [60, 8, 6, 0], 150, 'ostatni', ['sója', 'lepek'], ['sójová omáčka']),
  ing('pesto', 'Pesto bazalkové', [450, 5, 6, 45], 450, 'ostatni', ['ořechy', 'laktóza', 'mléčné'], ['pesto']),
];

export const INGREDIENTS: Record<string, Ingredient> = Object.fromEntries(
  INGREDIENT_LIST.map((i) => [i.key, i]),
);

export function getIngredient(key: string): Ingredient {
  const found = INGREDIENTS[key];
  if (!found) throw new Error(`Neznámá surovina: ${key}`);
  return found;
}
