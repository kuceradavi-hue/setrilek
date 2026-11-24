import type { DayPlan, Deal, MealPlan, MealSlot, PlannedMeal, UserProfile } from '../../types';
import { matchIngredient } from '../blacklist';
import { buildDealIndex, generateMealPlan, sumNutrition, validatePlan } from '../planner';
import { SLOT_LABEL, computeTargets } from '../presets';
import {
  type FlyerParseResult,
  type ParseProgress,
  type RawFlyerDeal,
  PARSE_STAGES,
  detectStore,
  mockParseFlyer,
  normalizeFlyerDeals,
} from './flyer';
import { FLYER_SCHEMA, MEAL_PLAN_SCHEMA, buildFlyerPrompt, buildMealPlanPrompt } from './prompts';

/**
 * Konfigurace multimodálního LLM backendu.
 * Když VITE_LLM_ENDPOINT chybí (nebo má nebezpečné URL schéma), běží aplikace v mock režimu
 * (lokální algoritmus + simulovaný parsing letáků).
 */
function resolveSafeEndpoint(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/\/$/, '');
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    return isHttps || isLocalHttp ? trimmed : undefined;
  } catch {
    return undefined;
  }
}

const ENDPOINT = resolveSafeEndpoint(import.meta.env.VITE_LLM_ENDPOINT as string | undefined);
export const LLM_MODE: 'remote' | 'mock' = ENDPOINT ? 'remote' : 'mock';

export const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
export const MAX_FILE_MB = 20;

export function validateFlyerFile(file: File): string | undefined {
  if (!file || file.size <= 0) return 'Soubor je prázdný.';
  const okType = ACCEPTED_TYPES.includes(file.type) || /\.(pdf|jpe?g|png)$/i.test(file.name);
  if (!okType) return 'Nepodporovaný formát. Nahrajte PDF, JPG nebo PNG.';
  if (file.size > MAX_FILE_MB * 1024 * 1024) return `Soubor je větší než ${MAX_FILE_MB} MB.`;
  return undefined;
}

/**
 * Kontrola binární hlavičky (magic bytes) nahraného souboru, aby nebylo možné
 * podvrhnout HTML/SVG/spustitelný soubor přejmenováním přípony na .png nebo .pdf.
 */
export async function verifyFlyerMagicBytes(file: File): Promise<string | undefined> {
  const basicErr = validateFlyerFile(file);
  if (basicErr) return basicErr;
  try {
    const buf = await file.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length < 4) return 'Soubor je poškozený nebo neúplný.';

    // PDF: %PDF- (25 50 44 46 2D)
    const isPdf =
      bytes.length >= 5 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d;

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    const isPng =
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;

    // JPEG: FF D8 FF
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

    const expectsPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const expectsPng = file.type === 'image/png' || /\.png$/i.test(file.name);
    const expectsJpeg = file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name);

    const matchesExpected =
      (expectsPdf && isPdf) || (expectsPng && isPng) || (expectsJpeg && isJpeg);

    if (!matchesExpected) {
      return 'Obsah souboru neodpovídá platnému PDF, JPG ani PNG.';
    }
    return undefined;
  } catch {
    return 'Nepodařilo se ověřit integritu souboru.';
  }
}

// ---------------------------------------------------------------------------
// Leták → JSON se slevami
// ---------------------------------------------------------------------------

export async function parseFlyer(file: File, onProgress: (p: ParseProgress) => void, signal?: AbortSignal): Promise<FlyerParseResult> {
  const fileErr = await verifyFlyerMagicBytes(file);
  if (fileErr) throw new Error(fileErr);

  if (!ENDPOINT) return mockParseFlyer(file, onProgress, signal);

  const prompt = buildFlyerPrompt(file.name);
  const form = new FormData();
  form.append('file', file);
  form.append('system', prompt.system);
  form.append('prompt', prompt.user);
  form.append('responseSchema', JSON.stringify(FLYER_SCHEMA));

  onProgress({ stageIndex: 0, percent: 10 });
  const res = await fetch(`${ENDPOINT}/parse-flyer`, { method: 'POST', body: form, signal });
  onProgress({ stageIndex: 2, percent: 70 });
  if (!res.ok) throw new Error(`LLM endpoint vrátil ${res.status} ${res.statusText}`);
  const json = (await res.json()) as { store?: string; validUntil?: string; deals?: RawFlyerDeal[] };
  onProgress({ stageIndex: PARSE_STAGES.length - 1, percent: 100 });

  const store = json.store || detectStore(file.name) || 'Neznámý obchod';
  return { store, validUntil: json.validUntil, deals: normalizeFlyerDeals(json.deals ?? [], store, json.validUntil), mode: 'remote' };
}

// ---------------------------------------------------------------------------
// Profil + slevy → jídelníček
// ---------------------------------------------------------------------------

interface LLMMealPlanResponse {
  days: {
    day: number;
    meals: {
      slot: MealSlot;
      name: string;
      prepMinutes: number;
      kcal: number;
      protein: number;
      carbs: number;
      fat: number;
      ingredients: { name: string; grams: number; dealId?: string }[];
      steps: string[];
    }[];
  }[];
}

/** Převede odpověď LLM na MealPlan (dopočítá ceny a vazby na akce). */
export function fromLLMResponse(json: LLMMealPlanResponse, profile: UserProfile, deals: Deal[]): MealPlan {
  if (!json || !Array.isArray(json.days) || json.days.length !== profile.days) {
    throw new Error(`Neplatná odpověď LLM (očekáváno ${profile.days} dnů, přišlo ${Array.isArray(json?.days) ? json.days.length : 0}).`);
  }

  const allowedDeals =
    profile.stores && profile.stores.length > 0 ? deals.filter((d) => profile.stores.includes(d.store)) : deals;
  const dealById = new Map(allowedDeals.map((d) => [d.id, d]));
  const dealIndex = buildDealIndex(deals, profile.stores);
  const days: DayPlan[] = json.days.map((d) => {
    const meals: PlannedMeal[] = (Array.isArray(d.meals) ? d.meals : []).map((m) => {
      if (
        !Number.isFinite(m.kcal) ||
        !Number.isFinite(m.protein) ||
        !Number.isFinite(m.carbs) ||
        !Number.isFinite(m.fat)
      ) {
        throw new Error(`Neplatné nutriční hodnoty u chodu „${m.name ?? m.slot}“ v odpovědi LLM.`);
      }
      const ingredients = (Array.isArray(m.ingredients) ? m.ingredients : []).map((ri) => {
        if (!Number.isFinite(ri.grams) || ri.grams <= 0) {
          throw new Error(`Neplatná gramáž suroviny „${ri.name ?? ''}“ v odpovědi LLM.`);
        }
        const known = matchIngredient(ri.name);
        const deal = (ri.dealId && dealById.get(ri.dealId)) || (known ? dealIndex.get(known.key) : undefined);
        const ppg = deal ? deal.price / deal.packGrams : (known?.pricePerKg ?? 150) / 1000;
        return {
          key: known?.key ?? `llm:${ri.name}`,
          name: ri.name,
          grams: Math.round(ri.grams),
          displayAmount: `${Math.round(ri.grams)} g`,
          shopCategory: known?.shopCategory ?? 'ostatni',
          cost: Math.round(ri.grams * ppg * 100) / 100,
          deal: deal
            ? { id: deal.id, store: deal.store, price: deal.price, originalPrice: deal.originalPrice, packGrams: deal.packGrams, unitLabel: deal.unitLabel }
            : undefined,
        };
      });
      return {
        slot: m.slot,
        slotLabel: SLOT_LABEL[m.slot] ?? m.slot,
        recipeId: `llm-${d.day}-${m.slot}`,
        name: m.name,
        prepMinutes: m.prepMinutes,
        nutrition: { kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat },
        ingredients,
        steps: Array.isArray(m.steps) ? m.steps : [],
        cost: Math.round(ingredients.reduce((s, i) => s + i.cost, 0) * 100) / 100,
      };
    });
    return {
      day: d.day,
      meals,
      totals: sumNutrition(meals.map((m) => m.nutrition)),
      cost: meals.reduce((s, m) => s + m.cost, 0),
    };
  });
  return { createdAt: new Date().toISOString(), source: 'llm', targets: computeTargets(profile), profileSnapshot: profile, days, issues: [] };
}

export async function requestMealPlan(profile: UserProfile, deals: Deal[], seed = Date.now()): Promise<MealPlan> {
  if (!ENDPOINT) {
    // Mock režim – krátká prodleva pro realistické UX
    await new Promise((r) => setTimeout(r, 450));
    return generateMealPlan(profile, deals, { seed });
  }

  try {
    const prompt = buildMealPlanPrompt(profile, deals);
    const res = await fetch(`${ENDPOINT}/meal-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...prompt, responseSchema: MEAL_PLAN_SCHEMA }),
      signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(25000) : undefined,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const plan = fromLLMResponse((await res.json()) as LLMMealPlanResponse, profile, deals);
    const issues = validatePlan(plan, profile);
    // Guardrail: porušení blacklistu nebo kcal tolerance = odpověď zahodíme
    if (issues.some((i) => i.level === 'error')) {
      throw new Error(issues.filter((i) => i.level === 'error').map((i) => i.message).join(' '));
    }
    return { ...plan, issues };
  } catch (err) {
    const fallback = generateMealPlan(profile, deals, { seed });
    return {
      ...fallback,
      issues: [
        { level: 'warning', kind: 'llm', message: `Odpověď LLM byla odmítnuta (${(err as Error).message}). Použit lokální algoritmus.` },
        ...fallback.issues,
      ],
    };
  }
}
