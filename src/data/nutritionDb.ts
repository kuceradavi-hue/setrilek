import type { Nutrition, ShopCategory } from '../types';

export type ShopDepartment = 'veg' | 'meat' | 'dairy' | 'bakery' | 'pantry';

export type ScalingRole = 'carb_side' | 'protein_source' | 'fat_source' | 'veg' | 'pantry';

export interface NutritionItem {
  key: string;
  name: string;
  per100: Nutrition;
  pricePerKg: number;
  department: ShopDepartment;
  shopCategory: ShopCategory;
  scalingRole: ScalingRole;
  defaultPackGrams: number;
  pieceGrams?: number;
  isPantryStaple: boolean;
  tags: string[];
  synonyms: string[];
}

const DEFAULT_CATEGORY_BY_DEP: Record<ShopDepartment, ShopCategory> = {
  veg: 'zelenina',
  meat: 'maso',
  dairy: 'mlecne',
  bakery: 'pecivo',
  pantry: 'ostatni',
};

const SHOP_CATEGORY_OVERRIDE: Record<string, ShopCategory> = {
  losos: 'ryby',
  treska: 'ryby',
  krevety: 'ryby',
  tunak: 'ryby',
  vejce: 'vejce',
  maslo: 'tuky',
  tofu: 'lusteniny',
  uzene_tofu: 'lusteniny',
  sojove_mleko: 'ostatni',
  banan: 'ovoce',
  jablko: 'ovoce',
  boruvky: 'ovoce',
  avokado: 'ovoce',
  ryze: 'prilohy',
  testoviny: 'prilohy',
  celozrnne_testoviny: 'prilohy',
  ryzove_nudle: 'prilohy',
  vlocky: 'prilohy',
  kuskus: 'prilohy',
  quinoa: 'prilohy',
  cocka: 'lusteniny',
  cizrna: 'lusteniny',
  fazole_cervene: 'lusteniny',
  susena_rajcata: 'zelenina',
  olivovy_olej: 'tuky',
  arasidove_maslo: 'tuky',
  vlasske_orechy: 'tuky',
  chia_seminka: 'tuky',
  bulgur: 'prilohy',
  balkansky_syr: 'mlecne',
};

type Macro = [kcal: number, protein: number, carbs: number, fat: number];

function item(
  key: string,
  name: string,
  [kcal, protein, carbs, fat]: Macro,
  pricePerKg: number,
  department: ShopDepartment,
  scalingRole: ScalingRole,
  defaultPackGrams: number,
  tags: string[] = [],
  synonyms: string[] = [],
  pieceGrams?: number,
  isPantryStaple = false,
): NutritionItem {
  return {
    key,
    name,
    per100: { kcal, protein, carbs, fat },
    pricePerKg,
    department,
    shopCategory: SHOP_CATEGORY_OVERRIDE[key] ?? DEFAULT_CATEGORY_BY_DEP[department],
    scalingRole,
    defaultPackGrams,
    pieceGrams,
    isPantryStaple,
    tags,
    synonyms: [name, ...synonyms],
  };
}

/**
 * Normalizovaný nutriční referenční slovník surovin (hodnoty na 100 g).
 * Obsahuje reálné tabulkové hodnoty, obvyklé velikosti balení pro zero-waste logiku,
 * zařazení do oddělení supermarketu a označení spížních základů.
 */
export const NUTRITION_DB_LIST: NutritionItem[] = [
  // ================= 🥩 MASO, RYBY A UZENINY =================
  item('kureci_prsa', 'Kuřecí prsa', [110, 23, 0, 1.5], 199, 'meat', 'protein_source', 500, ['maso', 'drůbež', 'kuřecí'], ['kuřecí prsní', 'kuřecí řízky', 'kuřecí filet']),
  item('kureci_stehna', 'Kuřecí stehna bez kosti', [180, 18, 0, 12], 169, 'meat', 'protein_source', 600, ['maso', 'drůbež', 'kuřecí'], ['kuřecí stehna', 'kuřecí horní stehna', 'kuřecí stehenní', 'stehenní řízky', 'kuřecí čtvrtky']),
  item('kruti_prsa', 'Krůtí prsa', [105, 24, 0, 1], 249, 'meat', 'protein_source', 500, ['maso', 'drůbež'], ['krůtí prsní', 'krůtí řízky', 'krůtí maso']),
  item('hovezi_mlete', 'Hovězí mleté maso', [220, 19, 0, 16], 249, 'meat', 'protein_source', 500, ['maso', 'hovězí maso'], ['mleté hovězí', 'hovězí mleté', 'mleté maso hovězí']),
  item('mlete_mix', 'Mleté maso mix (hovězí a vepřové)', [250, 18, 0, 19], 179, 'meat', 'protein_source', 500, ['maso', 'hovězí maso', 'vepřové maso'], ['mleté maso mix', 'mix mleté maso', 'mleté vepřovo-hovězí', 'mleté maso směs', 'mělněné maso mix']),
  item('veprova_panenka', 'Vepřová panenka', [140, 21, 0, 6], 239, 'meat', 'protein_source', 600, ['maso', 'vepřové maso'], ['panenka']),
  item('veprova_kyta', 'Vepřová kýta', [145, 21, 0, 6.5], 169, 'meat', 'protein_source', 600, ['maso', 'vepřové maso'], ['vepřová kýta', 'kýta', 'vepřová pečeně', 'vepřová plec']),
  item('sunka', 'Šunka nejvyšší jakosti', [105, 19, 1, 2.5], 249, 'meat', 'protein_source', 100, ['maso', 'vepřové maso'], ['šunka', 'šunka nejvyšší jakosti', 'dušená šunka', 'krůtí šunka']),
  item('veprova_krkovice', 'Vepřová krkovice', [250, 17, 0, 20], 179, 'meat', 'protein_source', 1000, ['maso', 'vepřové maso'], ['krkovice']),
  item('losos', 'Losos filet', [200, 20, 0, 13], 549, 'meat', 'protein_source', 250, ['ryby'], ['losos', 'lososový filet']),
  item('treska', 'Treska filet', [80, 18, 0, 0.7], 329, 'meat', 'protein_source', 400, ['ryby'], ['treska', 'tresčí filé', 'aljašská treska']),
  item('krevety', 'Krevety', [85, 18, 0, 1], 549, 'meat', 'protein_source', 200, ['mořské plody', 'korýši'], ['krevety', 'krevetky']),
  item('tunak', 'Tuňák ve vlastní šťávě', [115, 26, 0, 1], 260, 'meat', 'protein_source', 130, ['ryby'], ['tuňák']),

  // ================= 🧀 MLÉČNÉ VÝROBKY A VEJCE =================
  item('vejce', 'Vejce', [140, 12.5, 0.7, 10], 83, 'dairy', 'protein_source', 600, ['vejce'], ['vejce m', 'vejce l', 'slepičí vejce', 'čerstvá vejce'], 60),
  item('tvaroh', 'Tvaroh polotučný', [105, 13, 3.5, 4.5], 99, 'dairy', 'protein_source', 250, ['laktóza', 'mléčné'], ['tvaroh', 'měkký tvaroh']),
  item('tvaroh_light', 'Tvaroh odtučněný', [68, 12, 4, 0.5], 99, 'dairy', 'protein_source', 250, ['laktóza', 'mléčné'], ['odtučněný tvaroh', 'tvaroh light']),
  item('skyr', 'Skyr bílý', [63, 11, 4, 0.2], 119, 'dairy', 'protein_source', 400, ['laktóza', 'mléčné'], ['skyr', 'islandský jogurt', 'řecký jogurt', 'jogurt řecký', 'bílý jogurt', 'jogurt bílý']),
  item('cottage', 'Cottage sýr', [100, 12, 3, 4.5], 139, 'dairy', 'protein_source', 180, ['laktóza', 'mléčné'], ['cottage', 'cottage cheese', 'žervé']),
  item('eidam', 'Eidam 30 %', [260, 30, 1, 16], 179, 'dairy', 'protein_source', 200, ['laktóza', 'mléčné'], ['eidam', 'sýr eidam', 'gouda', 'ementál']),
  item('balkansky_syr', 'Balkánský sýr', [250, 14, 1.5, 21], 220, 'dairy', 'protein_source', 200, ['laktóza', 'mléčné'], ['balkánský sýr', 'feta', 'sýr feta']),
  item('mleko', 'Mléko polotučné', [47, 3.4, 4.8, 1.5], 20, 'dairy', 'protein_source', 1000, ['laktóza', 'mléčné'], ['mléko', 'trvanlivé mléko']),
  item('maslo', 'Máslo', [740, 0.7, 0.6, 82], 280, 'dairy', 'fat_source', 250, ['laktóza', 'mléčné'], ['máslo', 'čerstvé máslo'], undefined, true),
  item('tofu', 'Tofu natural', [125, 13, 2, 7], 166, 'dairy', 'protein_source', 180, ['sója'], ['tofu']),
  item('uzene_tofu', 'Tofu uzené', [145, 16, 2, 8], 175, 'dairy', 'protein_source', 180, ['sója'], ['uzené tofu', 'tofu uzené', 'tofu']),
  item('sojove_mleko', 'Sójový nápoj neslazený', [33, 3.3, 1.2, 1.8], 30, 'dairy', 'protein_source', 1000, ['sója'], ['sójový nápoj', 'sójové mléko']),

  // ================= 🍞 PEČIVO =================
  item('chleb', 'Žitný chléb', [240, 8, 45, 2], 70, 'bakery', 'carb_side', 500, ['lepek'], ['chléb', 'žitný chléb', 'kváskový chléb', 'toustový chléb', 'celozrnný chléb', 'kaiserka cereální', 'kaiserka', 'bageta']),
  item('tortilla', 'Pšeničná tortilla', [310, 8, 52, 7.5], 120, 'bakery', 'carb_side', 350, ['lepek'], ['tortilla', 'tortilly', 'wrap'], 60),

  // ================= 🍏 OVOCE A ZELENINA =================
  item('brambory', 'Brambory', [77, 2, 17, 0.1], 20, 'veg', 'carb_side', 2000, [], ['brambory', 'konzumní brambory']),
  item('batata', 'Batáty', [86, 1.6, 20, 0.1], 60, 'veg', 'carb_side', 1000, [], ['batáty', 'sladké brambory']),
  item('brokolice', 'Brokolice', [34, 2.8, 7, 0.4], 70, 'veg', 'veg', 500, [], ['brokolice']),
  item('paprika', 'Paprika', [30, 1, 6, 0.3], 80, 'veg', 'veg', 500, [], ['paprika', 'papriky', 'paprika mix']),
  item('rajcata', 'Rajčata', [18, 0.9, 3.9, 0.2], 60, 'veg', 'veg', 500, [], ['rajčata', 'cherry rajčata', 'rajče']),
  item('okurka', 'Okurka salátová', [15, 0.7, 3.6, 0.1], 50, 'veg', 'veg', 400, [], ['okurka', 'okurky']),
  item('spenat', 'Baby špenát', [23, 2.9, 3.6, 0.4], 200, 'veg', 'veg', 150, [], ['špenát', 'baby špenát']),
  item('cuketa', 'Cuketa', [17, 1.2, 3.1, 0.3], 50, 'veg', 'veg', 500, [], ['cuketa', 'cukety']),
  item('zampiony', 'Žampiony', [22, 3.1, 3.3, 0.3], 110, 'veg', 'veg', 400, ['houby'], ['žampiony', 'houby']),
  item('cibule', 'Cibule', [40, 1.1, 9, 0.1], 25, 'veg', 'veg', 1000, [], ['cibule'], undefined, true),
  item('cesnek', 'Česnek', [149, 6.4, 33, 0.5], 150, 'veg', 'veg', 200, [], ['česnek'], undefined, true),
  item('mrkev', 'Mrkev', [41, 0.9, 10, 0.2], 25, 'veg', 'veg', 1000, [], ['mrkev']),
  item('hrasek', 'Hrášek (mražený)', [81, 5.4, 14, 0.4], 75, 'veg', 'veg', 350, [], ['hrášek', 'zelený hrášek', 'mražený hrášek']),
  item('fazolky', 'Fazolové lusky', [31, 1.8, 7, 0.2], 90, 'veg', 'veg', 450, [], ['fazolové lusky', 'fazolky', 'zelené fazolky']),
  item('koriandr', 'Koriandr čerstvý', [23, 2.1, 3.7, 0.5], 600, 'veg', 'veg', 30, ['koriandr', 'bylinky'], ['koriandr']),
  item('banan', 'Banán', [89, 1.1, 23, 0.3], 32, 'veg', 'veg', 1000, [], ['banány', 'banán'], 120),
  item('jablko', 'Jablko', [52, 0.3, 14, 0.2], 35, 'veg', 'veg', 1000, [], ['jablka', 'jablko'], 150),
  item('boruvky', 'Borůvky (mražené)', [57, 0.7, 14, 0.3], 230, 'veg', 'veg', 300, [], ['borůvky', 'lesní ovoce', 'jahody', 'maliny']),
  item('avokado', 'Avokádo', [160, 2, 9, 15], 180, 'veg', 'fat_source', 170, [], ['avokádo'], 150),

  // ================= 🥫 TRVANLIVÉ POTRAVINY A SPÍŽ =================
  item('ryze', 'Rýže basmati', [350, 7.5, 78, 0.6], 70, 'pantry', 'carb_side', 1000, [], ['rýže', 'rýže jasmínová', 'rýže dlouhozrnná', 'rýže parboiled', 'basmati']),
  item('testoviny', 'Těstoviny semolinové', [355, 12, 72, 1.5], 50, 'pantry', 'carb_side', 500, ['lepek'], ['těstoviny', 'penne', 'špagety', 'fusilli']),
  item('celozrnne_testoviny', 'Celozrnné těstoviny', [345, 13, 66, 2.5], 65, 'pantry', 'carb_side', 500, ['lepek'], ['celozrnné těstoviny', 'těstoviny']),
  item('ryzove_nudle', 'Rýžové nudle', [355, 6, 81, 0.5], 140, 'pantry', 'carb_side', 250, [], ['rýžové nudle', 'nudle rýžové']),
  item('vlocky', 'Ovesné vločky', [370, 13, 60, 7], 56, 'pantry', 'carb_side', 500, ['lepek'], ['ovesné vločky', 'vločky']),
  item('kuskus', 'Kuskus', [360, 12, 72, 1], 70, 'pantry', 'carb_side', 500, ['lepek'], ['kuskus']),
  item('quinoa', 'Quinoa', [368, 14, 64, 6], 199, 'pantry', 'carb_side', 300, [], ['quinoa', 'merlík']),
  item('bulgur', 'Bulgur pšeničný', [342, 12, 76, 1.3], 75, 'pantry', 'carb_side', 500, ['lepek'], ['bulgur']),
  item('cocka', 'Červená čočka', [340, 24, 50, 1.5], 70, 'pantry', 'protein_source', 500, [], ['čočka', 'červená čočka']),
  item('cizrna', 'Cizrna (sterilovaná)', [120, 7, 16, 2.5], 60, 'pantry', 'protein_source', 400, [], ['cizrna']),
  item('fazole_cervene', 'Červené fazole (konzerva)', [112, 8.2, 16, 0.6], 72, 'pantry', 'protein_source', 400, ['luštěniny'], ['červené fazole', 'fazole', 'kidney fazole']),
  item('kukurice', 'Kukuřice sladká (konzerva)', [92, 3.2, 18, 1.2], 68, 'veg', 'veg', 340, [], ['kukuřice', 'sladká kukuřice']),
  item('susena_rajcata', 'Sušená rajčata', [230, 5.5, 24, 11], 250, 'pantry', 'fat_source', 200, [], ['sušená rajčata']),
  item('rajcata_pasirovana', 'Pasírovaná rajčata', [30, 1.5, 5, 0.2], 50, 'pantry', 'pantry', 500, [], ['pasírovaná rajčata', 'drcená rajčata', 'passata']),
  item('olivovy_olej', 'Olivový olej', [884, 0, 0, 100], 300, 'pantry', 'fat_source', 500, [], ['olivový olej', 'olej extra panenský'], undefined, true),
  item('arasidove_maslo', 'Arašídové máslo', [600, 25, 15, 50], 200, 'pantry', 'fat_source', 350, ['arašídy', 'ořechy'], ['arašídové máslo', 'arašídový krém']),
  item('vlasske_orechy', 'Vlašské ořechy', [654, 15, 14, 65], 380, 'pantry', 'fat_source', 200, ['ořechy'], ['vlašské ořechy', 'ořechy']),
  item('chia_seminka', 'Chia semínka', [486, 17, 42, 31], 250, 'pantry', 'fat_source', 200, [], ['chia', 'chia semínka']),
  item('med', 'Med', [304, 0.3, 82, 0], 220, 'pantry', 'pantry', 500, ['med'], ['med', 'květový med'], undefined, true),
  item('kokosove_mleko', 'Kokosové mléko', [180, 1.8, 3, 18], 120, 'pantry', 'fat_source', 400, [], ['kokosové mléko']),
  item('sojova_omacka', 'Sójová omáčka', [60, 8, 6, 0], 150, 'pantry', 'pantry', 150, ['sója', 'lepek'], ['sójová omáčka'], undefined, true),
  item('pesto', 'Pesto bazalkové', [450, 5, 6, 45], 450, 'pantry', 'fat_source', 190, ['ořechy', 'laktóza', 'mléčné'], ['pesto']),
];

export const NUTRITION_DB: Record<string, NutritionItem> = Object.fromEntries(
  NUTRITION_DB_LIST.map((i) => [i.key, i]),
);

export function getNutritionItem(key: string): NutritionItem {
  const found = NUTRITION_DB[key];
  if (!found) throw new Error(`Neznámá surovina v nutriční databázi: ${key}`);
  return found;
}
