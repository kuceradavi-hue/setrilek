import type { Deal, NutritionCategory } from '../../types';
import { matchIngredient } from '../blacklist';
import { uid } from '../format';

export interface ParseStage {
  id: 'upload' | 'ocr' | 'extract' | 'match';
  label: string;
}

export const PARSE_STAGES: ParseStage[] = [
  { id: 'upload', label: 'Nahrávám soubor' },
  { id: 'ocr', label: 'Rozpoznávám text a ceny (OCR / vision)' },
  { id: 'extract', label: 'Extrahuji slevy do JSON (LLM)' },
  { id: 'match', label: 'Páruji položky s databází surovin' },
];

export interface ParseProgress {
  stageIndex: number;
  percent: number;
}

/** Surová položka z LLM (dle FLYER_SCHEMA). */
export interface RawFlyerDeal {
  name: string;
  price: number;
  originalPrice?: number;
  packGrams: number;
  unitLabel: string;
  nutritionCategory: NutritionCategory;
}

export interface FlyerParseResult {
  store: string;
  validUntil?: string;
  deals: Deal[];
  mode: 'mock' | 'remote';
}

/** Převede surové položky z LLM na doménové Deal a spáruje je se surovinami. */
export function normalizeFlyerDeals(raw: RawFlyerDeal[], store: string, validUntil?: string): Deal[] {
  return raw
    .filter((r) => r && r.name && Number.isFinite(r.price) && r.price > 0)
    .map((r) => ({
      id: uid('up'),
      store,
      name: r.name.trim(),
      ingredientKey: matchIngredient(r.name)?.key,
      price: Math.round(r.price * 100) / 100,
      originalPrice: r.originalPrice && r.originalPrice > r.price ? r.originalPrice : undefined,
      packGrams: r.packGrams > 0 ? r.packGrams : 1000,
      unitLabel: r.unitLabel || `${r.packGrams} g`,
      nutritionCategory: r.nutritionCategory ?? 'bílkoviny',
      validUntil,
      source: 'upload' as const,
    }));
}

// ---------------------------------------------------------------------------
// Simulovaný parsing (lokální testování bez LLM)
// ---------------------------------------------------------------------------

const MOCK_POOL: RawFlyerDeal[] = [
  { name: 'Kuřecí prsa chlazená', price: 159.9, originalPrice: 219.9, packGrams: 1000, unitLabel: '1 kg', nutritionCategory: 'bílkoviny' },
  { name: 'Tuňák ve vlastní šťávě', price: 34.9, originalPrice: 49.9, packGrams: 130, unitLabel: '160 g (130 g po scezení)', nutritionCategory: 'bílkoviny' },
  { name: 'Eidam 30 % plátky', price: 39.9, originalPrice: 54.9, packGrams: 200, unitLabel: '200 g', nutritionCategory: 'bílkoviny' },
  { name: 'Tvaroh odtučněný', price: 17.9, originalPrice: 26.9, packGrams: 250, unitLabel: '250 g', nutritionCategory: 'bílkoviny' },
  { name: 'Vepřová panenka', price: 129.9, originalPrice: 189.9, packGrams: 600, unitLabel: '600 g', nutritionCategory: 'bílkoviny' },
  { name: 'Cizrna sterilovaná', price: 19.9, originalPrice: 27.9, packGrams: 240, unitLabel: '400 g (240 g po scezení)', nutritionCategory: 'bílkoviny' },
  { name: 'Quinoa bílá', price: 59.9, originalPrice: 79.9, packGrams: 300, unitLabel: '300 g', nutritionCategory: 'sacharidy' },
  { name: 'Kuskus', price: 24.9, originalPrice: 34.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'sacharidy' },
  { name: 'Žitný chléb kváskový', price: 29.9, originalPrice: 39.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'sacharidy' },
  { name: 'Avokádo Hass', price: 19.9, originalPrice: 29.9, packGrams: 170, unitLabel: '1 ks', nutritionCategory: 'tuky' },
  { name: 'Cherry rajčata', price: 29.9, originalPrice: 44.9, packGrams: 500, unitLabel: '500 g', nutritionCategory: 'zelenina/ovoce' },
  { name: 'Cuketa', price: 34.9, originalPrice: 49.9, packGrams: 1000, unitLabel: '1 kg', nutritionCategory: 'zelenina/ovoce' },
  { name: 'Jablka Gala', price: 24.9, originalPrice: 34.9, packGrams: 1000, unitLabel: '1 kg', nutritionCategory: 'zelenina/ovoce' },
  { name: 'Mléko polotučné trvanlivé', price: 16.9, originalPrice: 22.9, packGrams: 1000, unitLabel: '1 l', nutritionCategory: 'bílkoviny' },
  { name: 'Arašídové máslo jemné', price: 54.9, originalPrice: 74.9, packGrams: 350, unitLabel: '350 g', nutritionCategory: 'tuky' },
  { name: 'Fazolové lusky mražené', price: 29.9, originalPrice: 39.9, packGrams: 450, unitLabel: '450 g', nutritionCategory: 'zelenina/ovoce' },
];

const KNOWN_STORES = ['Lidl', 'Kaufland', 'Albert', 'Penny', 'Billa', 'Tesco', 'Globus'];

export function detectStore(fileName: string): string | undefined {
  const n = fileName.toLowerCase();
  return KNOWN_STORES.find((s) => n.includes(s.toLowerCase()));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function mockParseFlyer(file: File, onProgress: (p: ParseProgress) => void, signal?: AbortSignal): Promise<FlyerParseResult> {
  const durations = [600, 1100, 1300, 600];
  for (let s = 0; s < PARSE_STAGES.length; s++) {
    const steps = 8;
    for (let k = 1; k <= steps; k++) {
      if (signal?.aborted) throw new DOMException('Zrušeno', 'AbortError');
      await sleep(durations[s] / steps);
      onProgress({ stageIndex: s, percent: Math.round(((s + k / steps) / PARSE_STAGES.length) * 100) });
    }
  }
  const store = detectStore(file.name) ?? ['Penny', 'Billa', 'Tesco'][file.size % 3];
  // deterministický výběr podle velikosti/jména souboru – stejný soubor = stejné položky
  const seed = [...file.name].reduce((a, c) => a + c.charCodeAt(0), file.size);
  const count = 6 + (seed % 3);
  const picked = [...MOCK_POOL].sort((a, b) => ((a.name.length * seed) % 17) - ((b.name.length * seed) % 17)).slice(0, count);
  return { store, validUntil: '2026-11-17', deals: normalizeFlyerDeals(picked, store, '2026-11-17'), mode: 'mock' };
}
