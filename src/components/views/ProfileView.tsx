import {
  BookOpen,
  CalendarPlus,
  Check,
  ChevronRight,
  Dumbbell,
  Flame,
  Heart,
  Home,
  Leaf,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Sprout,
  Tag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { NUTRITION_DB, NUTRITION_DB_LIST } from '../../data/nutritionDb';
import { RECIPES } from '../../data/recipes';
import type { CookingMode, Deal, GoalPreset, MealPrepSlot, Recipe, RecipeIngredient, UserProfile } from '../../types';
import type { ThemeMode } from '../../hooks/useTheme';
import { DIET_CONFIG, QUICK_BLACKLIST } from '../../lib/blacklist';
import { cx } from '../../lib/format';
import { haptic } from '../../lib/motion';
import { buildDealIndex, recipeNutrition, saleCoverage } from '../../lib/planner';
import {
  getNotificationPermission,
  requestDealsNotificationPermission,
  sendDealsNotification,
} from '../../lib/notifications';
import {
  ALL_MEAL_PREP_SLOTS,
  ALL_STORES,
  GOAL_PRESETS,
  KCAL_PRESETS,
  SLOT_CONFIG,
  SLOT_LABEL,
  resolveCookingMode,
  resolveMealPrepDays,
  resolveMealPrepSlots,
} from '../../lib/presets';
import { DishMedallion, SetrilekMascot } from '../DishMedallion';
import { FavoriteHeart } from '../FavoriteHeart';
import { Sheet } from '../Sheet';
import { TagInput } from '../TagInput';
import { ThemeSegmented } from '../ThemeSwitch';

const TYPE_LABELS: Record<'breakfast' | 'main' | 'snack', string> = {
  breakfast: 'Snídaně',
  main: 'Hlavní jídlo',
  snack: 'Svačina',
};

const GOAL_CARDS: { id: Exclude<GoalPreset, 'custom'>; label: string; subtitle: string }[] = [
  { id: 'loss', label: 'Dieta (hubnutí)', subtitle: 'Více bílkovin pro sytost při nižších kaloriích' },
  { id: 'maintain', label: 'Udržování', subtitle: 'Vyvážený poměr bílkovin, příloh i tuků' },
  { id: 'gain', label: 'Nabírání svalů', subtitle: 'Více bílkovin a energie na trénink' },
];

const QUICK_HOME_STAPLES = [
  'kureci_prsa',
  'hovezi_mlete',
  'mlete_mix',
  'vejce',
  'tvaroh',
  'ryze',
  'brambory',
  'testoviny',
  'cibule',
  'cesnek',
  'eidam',
  'tunak',
  'vlocky',
];

export function ProfileView({
  profile,
  deals,
  onProfile,
  onToggleFavorite,
  onToggleHide,
  onAddCustomRecipe,
  onRemoveCustomRecipe,
  onNavigateRecipes,
  onGenerate,
  themeMode = 'system',
  onThemeMode,
  reduceMotion = false,
  onReduceMotion,
  dealsNotifyEnabled = false,
  onDealsNotify,
  pendingLeftovers = [],
  onApplyPendingLeftovers,
  generating = false,
  onOpenOnboarding,
}: {
  profile: UserProfile;
  deals: Deal[];
  onProfile: (patch: Partial<UserProfile>) => void;
  onToggleFavorite?: (recipeId: string) => void;
  onToggleHide?: (recipeId: string) => void;
  onAddCustomRecipe?: (recipe: Recipe) => void;
  onRemoveCustomRecipe?: (recipeId: string) => void;
  onNavigateRecipes?: () => void;
  onGenerate: () => void;
  themeMode?: ThemeMode;
  onThemeMode?: (next: ThemeMode) => void;
  reduceMotion?: boolean;
  onReduceMotion?: (val: boolean) => void;
  dealsNotifyEnabled?: boolean;
  onDealsNotify?: (val: boolean) => void;
  pendingLeftovers?: { key: string; name: string; leftoverGrams: number }[];
  onApplyPendingLeftovers?: () => void;
  generating?: boolean;
  onOpenOnboarding?: () => void;
}) {
  const dealIndex = useMemo(() => buildDealIndex(deals, profile.stores), [deals, profile.stores]);

  const [kcalDraft, setKcalDraft] = useState(() => String(profile.dailyKcal));
  useEffect(() => {
    setKcalDraft(String(profile.dailyKcal));
  }, [profile.dailyKcal]);

  const commitKcalDraft = () => {
    const parsed = Number(kcalDraft.trim());
    if (kcalDraft.trim() === '' || !Number.isFinite(parsed) || parsed <= 0) {
      setKcalDraft(String(profile.dailyKcal));
      return;
    }
    const clamped = Math.min(5000, Math.max(1200, Math.round(parsed)));
    setKcalDraft(String(clamped));
    if (clamped !== profile.dailyKcal) {
      onProfile({ dailyKcal: clamped });
    }
  };

  const favSet = useMemo(() => new Set(profile.favoriteRecipeIds ?? []), [profile.favoriteRecipeIds]);
  const hiddenSet = useMemo(() => new Set(profile.hiddenRecipeIds ?? []), [profile.hiddenRecipeIds]);
  const allRecipes = useMemo(() => [...(profile.customRecipes ?? []), ...RECIPES], [profile.customRecipes]);

  const favoriteRecipes = useMemo(
    () => allRecipes.filter((r) => !hiddenSet.has(r.id) && (favSet.has(r.id) || r.isCustom)),
    [allRecipes, favSet, hiddenSet],
  );

  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogType, setCatalogType] = useState<'all' | 'breakfast' | 'main' | 'snack'>('all');
  const [showCatalog, setShowCatalog] = useState(false);
  const [showLegal, setShowLegal] = useState(false);
  const [notifyStatusMsg, setNotifyStatusMsg] = useState<string | null>(null);

  const [homeSearch, setHomeSearch] = useState('');
  const homeStock = profile.homeStock ?? {};
  const homeIngredients = useMemo(() => {
    const keys = new Set([
      ...(profile.homeIngredients ?? []),
      ...Object.entries(homeStock)
        .filter(([, g]) => g > 0)
        .map(([k]) => k),
    ]);
    return Array.from(keys);
  }, [profile.homeIngredients, homeStock]);

  const getDefaultHomeGrams = (key: string) => {
    const db = NUTRITION_DB[key];
    if (db?.pieceGrams) {
      return (key === 'vejce' ? 6 : 2) * db.pieceGrams;
    }
    if (key === 'tvaroh' || key === 'eidam' || key === 'tunak') return 250;
    return 500;
  };

  const setHomeGrams = (key: string, grams: number) => {
    const nextStock = { ...homeStock };
    if (grams <= 0) {
      delete nextStock[key];
      onProfile({
        homeStock: nextStock,
        homeIngredients: (profile.homeIngredients ?? []).filter((k) => k !== key),
      });
    } else {
      nextStock[key] = Math.round(grams);
      const nextIngs = Array.from(new Set([...(profile.homeIngredients ?? []), key]));
      onProfile({ homeStock: nextStock, homeIngredients: nextIngs });
    }
  };

  const toggleHomeIngredient = (key: string) => {
    if (homeIngredients.includes(key)) {
      setHomeGrams(key, 0);
    } else {
      setHomeGrams(key, getDefaultHomeGrams(key));
    }
  };

  const homeSearchResults = useMemo(() => {
    const q = homeSearch.trim().toLowerCase();
    if (!q) return [];
    return NUTRITION_DB_LIST.filter(
      (item) => item.name.toLowerCase().includes(q) && !homeIngredients.includes(item.key),
    ).slice(0, 8);
  }, [homeSearch, homeIngredients]);

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customType, setCustomType] = useState<'breakfast' | 'main' | 'snack'>('main');
  const [customPrep, setCustomPrep] = useState(20);
  const [customIngredients, setCustomIngredients] = useState<RecipeIngredient[]>([
    { key: 'kureci_prsa', grams: 150 },
    { key: 'ryze', grams: 80 },
    { key: 'brokolice', grams: 120 },
  ]);
  const [customIngSearch, setCustomIngSearch] = useState('');
  const [customFilterSaleOnly, setCustomFilterSaleOnly] = useState(false);
  const [customStepText, setCustomStepText] = useState('');

  const filteredIngredients = useMemo(() => {
    const q = customIngSearch.trim().toLowerCase();
    return NUTRITION_DB_LIST.filter((item) => {
      const hasDeal = dealIndex.has(item.key);
      if (customFilterSaleOnly && !hasDeal) return false;
      if (!q) return true;
      const matchName = item.name.toLowerCase().includes(q);
      const matchSyn = item.synonyms.some((s) => s.toLowerCase().includes(q));
      const matchTags = item.tags.some((t) => t.toLowerCase().includes(q));
      return matchName || matchSyn || matchTags;
    });
  }, [customIngSearch, customFilterSaleOnly, dealIndex]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return RECIPES.filter((r) => {
      if (catalogType !== 'all' && r.type !== catalogType) return false;
      if (q && !r.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [catalogSearch, catalogType]);

  const toggleFav = (recipeId: string) => {
    if (onToggleFavorite) {
      onToggleFavorite(recipeId);
      return;
    }
    const cur = profile.favoriteRecipeIds ?? [];
    const next = cur.includes(recipeId) ? cur.filter((id) => id !== recipeId) : [...cur, recipeId];
    onProfile({ favoriteRecipeIds: next });
  };

  const toggleHide = (recipeId: string) => {
    if (onToggleHide) {
      onToggleHide(recipeId);
      return;
    }
    const cur = profile.hiddenRecipeIds ?? [];
    const next = cur.includes(recipeId) ? cur.filter((id) => id !== recipeId) : [...cur, recipeId];
    onProfile({ hiddenRecipeIds: next });
  };

  const addIngredientDirect = (key: string, grams?: number) => {
    const db = NUTRITION_DB[key];
    const defaultG = grams ?? db?.pieceGrams ?? (db?.scalingRole === 'carb_side' ? 80 : 120);
    setCustomIngredients((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, grams: i.grams + defaultG } : i));
      }
      return [...prev, { key, grams: defaultG }];
    });
    setCustomIngSearch('');
  };

  const updateCustomIngGrams = (key: string, grams: number) => {
    setCustomIngredients((prev) =>
      prev.map((i) => (i.key === key ? { ...i, grams: Math.max(5, grams) } : i)),
    );
  };

  const removeCustomIng = (key: string) => {
    setCustomIngredients((prev) => prev.filter((i) => i.key !== key));
  };

  const handleSaveCustomRecipe = () => {
    if (!customName.trim() || customIngredients.length === 0) return;
    const id = `custom-${Date.now()}`;
    const steps = customStepText.trim()
      ? customStepText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean)
      : [
          `Připravte a odvažte všechny suroviny pro pokrm „${customName.trim()}“.`,
          'Tepelně upravte hlavní surovinu a přílohu dle běžného postupu a dochuťte solí, pepřem a bylinkami.',
          'Naservírujte na talíř. Gramáže se v jídelníčku upraví podle vašeho kalorického cíle.',
        ];

    const newRecipe: Recipe = {
      id,
      name: customName.trim(),
      type: customType,
      prepMinutes: Math.max(5, Number(customPrep) || 20),
      ingredients: customIngredients,
      seasoning: ['sůl', 'čerstvě mletý pepř', 'oblíbené bylinky'],
      chefTip: 'Vlastní recept s automatickým přepočtem porcí.',
      steps,
      isCustom: true,
    };

    if (onAddCustomRecipe) {
      onAddCustomRecipe(newRecipe);
    } else {
      const nextCustom = [newRecipe, ...(profile.customRecipes ?? [])];
      const nextFavs = Array.from(new Set([id, ...(profile.favoriteRecipeIds ?? [])]));
      onProfile({ customRecipes: nextCustom, favoriteRecipeIds: nextFavs });
    }

    setCustomName('');
    setCustomStepText('');
    setShowCustomForm(false);
  };

  const customPreviewNutrition = useMemo(() => {
    const tempRecipe: Recipe = {
      id: 'preview',
      name: customName || 'Vlastní jídlo',
      type: customType,
      prepMinutes: customPrep,
      ingredients: customIngredients,
      steps: [],
    };
    return recipeNutrition(tempRecipe);
  }, [customName, customType, customPrep, customIngredients]);

  const customPreviewSaleCount = useMemo(
    () => customIngredients.filter((i) => dealIndex.has(i.key)).length,
    [customIngredients, dealIndex],
  );

  return (
    <div className="space-y-6">
      {/* Hlavička */}
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-main)] sm:text-2xl">
          Osobní profil a nastavení
        </h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)] sm:text-sm">
          Pro koho nakupujete, oblíbené supermarkety, velikost porcí a domácí zásoby
        </p>
      </header>

      {/* Vzhled a aplikace (Apple Settings Grouped Section) */}
      {(onThemeMode || onOpenOnboarding) && (
        <section className="space-y-2">
          <h2 className="label px-1">Aplikace a vzhled</h2>
          <div className="grouped-list">
            {onThemeMode && (
              <div className="p-4">
                <ThemeSegmented mode={themeMode} onChange={onThemeMode} />
              </div>
            )}
            {onReduceMotion && (
              <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3.5 hover:bg-[var(--bg-elevated)]">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-main)]">Plynulé animace</div>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Plynulé přechody karet, klouzavé záložky a přepočet cen
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={!reduceMotion}
                  onChange={(e) => onReduceMotion(!e.target.checked)}
                  className="h-5 w-5 shrink-0 rounded-md accent-[var(--brand-600)]"
                />
              </label>
            )}
            {onDealsNotify && (
              <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3.5 hover:bg-[var(--bg-elevated)]">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-main)]">Upozornění na nové letáky</div>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {notifyStatusMsg ??
                      (getNotificationPermission() === 'denied'
                        ? 'Oznámení v prohlížeči jsou vypnutá – v aplikaci se ukáže pruh s novými akcemi'
                        : 'Když po otevření načteme pondělní, středeční nebo čtvrteční leták, ukáže se upozornění')}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={dealsNotifyEnabled}
                  onChange={async (e) => {
                    const want = e.target.checked;
                    if (!want) {
                      onDealsNotify(false);
                      setNotifyStatusMsg(null);
                      return;
                    }
                    const perm = await requestDealsNotificationPermission();
                    if (perm === 'granted') {
                      onDealsNotify(true);
                      setNotifyStatusMsg('Oznámení zapnuto');
                      void sendDealsNotification(
                        'Šetřílek: upozornění jsou aktivní',
                        'Dáme vědět, jakmile do aplikace dorazí nové slevy z Kupi.cz.',
                      );
                    } else if (perm === 'denied') {
                      onDealsNotify(false);
                      setNotifyStatusMsg('Prohlížeč oznámení zablokoval – povolte je v nastavení webu');
                    } else {
                      onDealsNotify(true);
                      setNotifyStatusMsg('V aplikaci se při nových slevách vždy ukáže informační pruh');
                    }
                  }}
                  className="h-5 w-5 shrink-0 rounded-md accent-[var(--brand-600)]"
                />
              </label>
            )}
            {onOpenOnboarding && (
              <button
                type="button"
                onClick={() => {
                  haptic(6);
                  onOpenOnboarding();
                }}
                className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--bg-elevated)] active:bg-[var(--bg-subtle)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--brand-50)] text-[var(--brand-700)]">
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-main)]">Úvodní návod aplikace</div>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      Spustit znovu průvodce z prvního otevření Šetřílka
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-faint)]" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* 1. Denní příjem (kolik kcal) a cíl */}
      <section className="space-y-2">
        <h2 className="label px-1">1. Kolik kcal denně a jaký máte cíl</h2>
        <div className="grouped-list">
          {/* Kolik kcal + velikost porcí */}
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-amber-bg)] text-[var(--accent-amber-fg)]">
                  <Flame className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <label htmlFor="p-kcal" className="block text-sm font-semibold text-[var(--text-main)]">
                    Denní energie (kcal)
                  </label>
                  <p className="text-xs text-[var(--text-muted)]">Gramáže surovin v receptech upravíme automaticky</p>
                </div>
              </div>
              <div className="relative w-32 shrink-0">
                <input
                  id="p-kcal"
                  type="number"
                  min={1200}
                  max={5000}
                  step={50}
                  value={kcalDraft}
                  onChange={(e) => setKcalDraft(e.target.value)}
                  onBlur={commitKcalDraft}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitKcalDraft();
                    }
                  }}
                  className="input rounded-2xl pr-11 font-semibold tabular-nums text-sm"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[var(--text-faint)]">
                  kcal
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {KCAL_PRESETS.map((k) => {
                const active = profile.dailyKcal === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      haptic(6);
                      onProfile({ dailyKcal: k });
                    }}
                    className={cx(
                      'min-h-[36px] rounded-full px-3.5 py-1 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-95 tabular-nums',
                      active
                        ? 'bg-[var(--brand-600)] text-white shadow-2xs'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]',
                    )}
                  >
                    {k} kcal
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cíl: Dieta / Udržování / Nabírání svalů */}
          <div className="p-4 sm:p-5 space-y-2.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Cíl jídelníčku (poměr živin)</span>
            <div className="grid gap-2 sm:grid-cols-3">
              {GOAL_CARDS.map(({ id, label, subtitle }) => {
                const active = profile.goal === id;
                const Icon = id === 'loss' ? Flame : id === 'maintain' ? Scale : Dumbbell;
                const split = GOAL_PRESETS[id].macros;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      haptic(6);
                      onProfile({ goal: id, macros: split });
                    }}
                    className={cx(
                      'rounded-2xl border p-3.5 text-left transition-[transform,border-color,background-color] duration-150 active:scale-[0.97]',
                      active
                        ? 'border-[var(--brand-600)] bg-[var(--brand-50)] ring-1 ring-inset ring-[var(--brand-600)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)]',
                    )}
                  >
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-main)]">
                      <Icon
                        className={cx('h-4 w-4 shrink-0 transition-colors', active ? 'text-[var(--brand-700)]' : 'text-[var(--text-faint)]')}
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                    </div>
                    <div className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">{subtitle}</div>
                    <div className="mt-1.5 text-[11px] font-medium text-[var(--brand-700)] tabular-nums">
                      {split.protein} % B · {split.carbs} % S · {split.fat} % T
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Stravování, počet osob a oblíbené supermarkety */}
      <section className="space-y-2">
        <h2 className="label px-1">2. Pro koho vaříte a kde nakupujete</h2>
        <div className="grouped-list">
          {/* Typ stravy */}
          <div className="p-4 sm:p-5 space-y-2.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Způsob stravování</span>
            <div className="grid gap-2 sm:grid-cols-3">
              {(['omnivore', 'vegetarian', 'vegan'] as const).map((d) => {
                const conf = DIET_CONFIG[d];
                const active = (profile.diet ?? 'omnivore') === d;
                const Icon = d === 'omnivore' ? UtensilsCrossed : d === 'vegetarian' ? Leaf : Sprout;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      haptic(6);
                      onProfile({ diet: d });
                    }}
                    className={cx(
                      'rounded-2xl border p-3.5 text-left transition-[transform,border-color,background-color] duration-150 active:scale-[0.97]',
                      active
                        ? 'border-[var(--brand-600)] bg-[var(--brand-50)] ring-1 ring-inset ring-[var(--brand-600)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)]',
                    )}
                  >
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-main)]">
                      <Icon className={cx('h-4 w-4 shrink-0 transition-colors', active ? 'text-[var(--brand-700)]' : 'text-[var(--text-faint)]')} aria-hidden="true" />
                      <span>{conf.label}</span>
                    </div>
                    <div className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">{conf.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Počet osob */}
          <div className="p-4 sm:p-5 space-y-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Počet osob v domácnosti</span>
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((p) => {
                const active = profile.persons === p;
                const unit = p === 1 ? 'osoba' : 'osoby';
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      haptic(6);
                      onProfile({ persons: p });
                    }}
                    className={cx(
                      'min-h-[40px] rounded-xl text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-95 tabular-nums',
                      active ? 'bg-[var(--brand-600)] text-white shadow-2xs' : 'bg-[var(--bg-subtle)] text-[var(--text-main)]',
                    )}
                  >
                    {p} {unit}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Počet jídel a dní – posuvné bary */}
          <div className="grid gap-5 p-4 sm:grid-cols-2 sm:p-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="p-meals" className="text-xs font-semibold text-[var(--text-muted)]">
                  Počet jídel denně
                </label>
                <span className="rounded-full bg-[var(--brand-50)] px-2.5 py-0.5 text-xs font-bold text-[var(--brand-700)] tabular-nums">
                  {profile.mealsPerDay}{' '}
                  {profile.mealsPerDay === 1 ? 'jídlo' : profile.mealsPerDay < 5 ? 'jídla' : 'jídel'}
                </span>
              </div>
              <input
                id="p-meals"
                type="range"
                min={1}
                max={5}
                step={1}
                value={profile.mealsPerDay}
                onChange={(e) => {
                  const next = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                  haptic(6);
                  onProfile({ mealsPerDay: next });
                }}
                className="w-full cursor-pointer accent-[var(--brand-600)]"
              />
              <div className="flex justify-between px-0.5 text-[11px] font-semibold text-[var(--text-faint)] tabular-nums">
                {([1, 2, 3, 4, 5] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      haptic(6);
                      onProfile({ mealsPerDay: n });
                    }}
                    className={cx(
                      'min-w-[24px] rounded-full py-0.5 text-center transition-colors',
                      profile.mealsPerDay === n ? 'text-[var(--brand-700)] font-bold' : 'hover:text-[var(--text-main)]',
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[var(--text-faint)]">
                {(SLOT_CONFIG[profile.mealsPerDay] ?? SLOT_CONFIG[4])
                  .map((s) => `${SLOT_LABEL[s.slot]} (${Math.round(s.share * 100)} %)`)
                  .join(' · ')}
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="p-days" className="text-xs font-semibold text-[var(--text-muted)]">
                  Na kolik dní plánujeme
                </label>
                <span className="rounded-full bg-[var(--brand-50)] px-2.5 py-0.5 text-xs font-bold text-[var(--brand-700)] tabular-nums">
                  {profile.days} {profile.days === 1 ? 'den' : profile.days < 5 ? 'dny' : 'dní'}
                </span>
              </div>
              <input
                id="p-days"
                type="range"
                min={1}
                max={7}
                step={1}
                value={profile.days}
                onChange={(e) => {
                  haptic(6);
                  onProfile({ days: Number(e.target.value) });
                }}
                className="w-full cursor-pointer accent-[var(--brand-600)]"
              />
              <div className="flex justify-between px-0.5 text-[11px] font-semibold text-[var(--text-faint)] tabular-nums">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      haptic(6);
                      onProfile({ days: d });
                    }}
                    className={cx(
                      'min-w-[24px] rounded-full py-0.5 text-center transition-colors',
                      profile.days === d ? 'text-[var(--brand-700)] font-bold' : 'hover:text-[var(--text-main)]',
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Režim vaření: Denně čerstvé / Na 2 dny / Meal prep do krabiček */}
          <div id="cooking-mode-section" className="p-4 sm:p-5 space-y-3">
            <div>
              <span className="text-xs font-semibold text-[var(--text-muted)]">Režim vaření a krabičkování</span>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Zvolte, jestli chcete každý den vařit čerstvé jídlo, nebo si připravit krabičky dopředu
              </p>
            </div>

            {(() => {
              const activeMode = resolveCookingMode(profile);
              const prepDays = resolveMealPrepDays(profile);
              const prepSlots = resolveMealPrepSlots(profile);
              const modeCards: { id: CookingMode; label: string; desc: string }[] = [
                { id: 'fresh', label: 'Denně čerstvé', desc: 'Každý den jiné jídlo podle slev' },
                { id: 'cook-once', label: 'Vařit na 2 dny', desc: 'Dvojitý oběd v lichých dnech' },
                { id: 'meal-prep', label: 'Meal prep (krabičky)', desc: 'Celá várka jídel na 2–5 dní' },
              ];
              const slotChoices: { id: MealPrepSlot; label: string }[] = [
                { id: 'breakfast', label: 'Snídaně' },
                { id: 'lunch', label: 'Oběd' },
                { id: 'dinner', label: 'Večeře' },
              ];

              const setMode = (nextMode: CookingMode) => {
                haptic(6);
                onProfile({
                  cookingMode: nextMode,
                  cookOnceEatTwice: nextMode === 'cook-once',
                  ...(nextMode === 'meal-prep'
                    ? { mealPrepDays: prepDays, mealPrepSlots: prepSlots }
                    : {}),
                });
              };

              const togglePrepSlot = (slotId: MealPrepSlot) => {
                haptic(6);
                const exists = prepSlots.includes(slotId);
                const next = exists ? prepSlots.filter((s) => s !== slotId) : [...prepSlots, slotId];
                if (next.length === 0) return;
                const ordered = ALL_MEAL_PREP_SLOTS.filter((s) => next.includes(s));
                onProfile({ mealPrepSlots: ordered });
              };

              return (
                <>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {modeCards.map((card) => {
                      const active = activeMode === card.id;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setMode(card.id)}
                          className={cx(
                            'rounded-2xl border p-3.5 text-left transition-[transform,border-color,background-color] duration-150 active:scale-[0.97]',
                            active
                              ? 'border-[var(--brand-600)] bg-[var(--brand-50)] ring-1 ring-inset ring-[var(--brand-600)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)]',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 text-sm font-semibold text-[var(--text-main)]">
                            <span>{card.label}</span>
                            {card.id === 'meal-prep' && (
                              <PackageCheck
                                className={cx('h-4 w-4 shrink-0', active ? 'text-[var(--brand-700)]' : 'text-[var(--text-faint)]')}
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">{card.desc}</p>
                        </button>
                      );
                    })}
                  </div>

                  {activeMode === 'meal-prep' && (
                    <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 space-y-4">
                      <div className="space-y-2">
                        <span className="block text-xs font-semibold text-[var(--text-main)]">
                          Počet dní jedné várky
                        </span>
                        <div className="grid grid-cols-4 gap-1.5">
                          {([2, 3, 4, 5] as const).map((daysCount) => {
                            const selected = prepDays === daysCount;
                            return (
                              <button
                                key={daysCount}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => {
                                  haptic(6);
                                  onProfile({ mealPrepDays: daysCount });
                                }}
                                className={cx(
                                  'min-h-[44px] rounded-xl text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-95 tabular-nums',
                                  selected
                                    ? 'bg-[var(--brand-600)] text-white shadow-2xs'
                                    : 'bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-hairline)]',
                                )}
                              >
                                {daysCount} {daysCount < 5 ? 'dny' : 'dní'}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <span className="block text-xs font-semibold text-[var(--text-main)]">
                          Která jídla připravovat do krabiček
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {slotChoices.map(({ id, label }) => {
                            const checked = prepSlots.includes(id);
                            return (
                              <button
                                key={id}
                                type="button"
                                aria-pressed={checked}
                                onClick={() => togglePrepSlot(id)}
                                className={cx(
                                  'inline-flex min-h-[44px] flex-1 basis-[92px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 active:scale-95',
                                  checked
                                    ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)]',
                                )}
                              >
                                {checked && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                                <span>{label}</span>
                              </button>
                            );
                          })}
                        </div>
                        {prepSlots.includes('breakfast') && profile.mealsPerDay < 3 && (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Při {profile.mealsPerDay} {profile.mealsPerDay === 1 ? 'jídle' : 'jídlech'} denně plán neobsahuje snídani – krabičkují se jen zobrazené chody.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Obchody */}
          <div className="p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-muted)]">Oblíbené supermarkety</span>
              <button
                type="button"
                onClick={() => onProfile({ stores: profile.stores?.length === ALL_STORES.length ? ['Lidl'] : [...ALL_STORES] })}
                className="text-xs font-semibold text-[var(--brand-700)] hover:underline"
              >
                {profile.stores?.length === ALL_STORES.length ? 'Zrušit vše kromě 1' : 'Vybrat všechny'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_STORES.map((s) => {
                const active = (profile.stores ?? ALL_STORES).includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      const cur = profile.stores ?? ALL_STORES;
                      const next = active ? cur.filter((x) => x !== s) : [...cur, s];
                      if (next.length > 0) onProfile({ stores: next });
                    }}
                    className={cx(
                      'inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95',
                      active
                        ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)]',
                    )}
                  >
                    {active ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Blacklist */}
          <div className="p-4 sm:p-5 space-y-2">
            <label htmlFor="p-blacklist" className="text-xs font-semibold text-[var(--text-muted)] block">
              Co nejíte nebo na co máte alergii
            </label>
            <TagInput
              id="p-blacklist"
              value={profile.blacklist}
              onChange={(blacklist) => onProfile({ blacklist })}
              suggestions={QUICK_BLACKLIST}
              placeholder="Napište surovinu (např. brokolice, rajčata) a stiskněte Enter…"
            />
          </div>

          {/* Co mám doma */}
          <div className="p-4 sm:p-5 space-y-3 bg-[var(--bg-elevated)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Home className="h-4 w-4 text-[var(--brand-700)]" />
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-main)]">Co mám zrovna doma</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Recepty s těmito surovinami dostanou přednost a odečtou se z nákupu.
                  </p>
                </div>
              </div>
              {homeIngredients.length > 0 && (
                <button
                  type="button"
                  onClick={() => onProfile({ homeIngredients: [], homeStock: {} })}
                  className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] underline"
                >
                  Vyčistit ({homeIngredients.length})
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_HOME_STAPLES.map((key) => {
                const dbItem = NUTRITION_DB[key];
                if (!dbItem) return null;
                const active = homeIngredients.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleHomeIngredient(key)}
                    className={cx(
                      'inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95',
                      active
                        ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)]',
                    )}
                  >
                    {active ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                    {dbItem.name}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
              <input
                type="text"
                value={homeSearch}
                onChange={(e) => setHomeSearch(e.target.value)}
                placeholder="Přidat další surovinu z domova…"
                className="input pl-10"
              />
            </div>

            {homeSearchResults.length > 0 && (
              <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2">
                {homeSearchResults.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      toggleHomeIngredient(item.key);
                      setHomeSearch('');
                    }}
                    className="rounded-full bg-[var(--brand-50)] px-3 py-1 text-xs font-semibold text-[var(--brand-700)] hover:brightness-95"
                  >
                    + {item.name}
                  </button>
                ))}
              </div>
            )}

            {pendingLeftovers.length > 0 && (
              <div className="rounded-2xl border border-[var(--brand-200)] bg-[var(--brand-50)] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--brand-700)]">
                    Zbyde z nákupního košíku na příště (přidá se při dalším plánu):
                  </span>
                  {onApplyPendingLeftovers && (
                    <button
                      type="button"
                      onClick={onApplyPendingLeftovers}
                      className="rounded-full bg-[var(--brand-600)] px-3 py-1 text-[11px] font-semibold text-white transition hover:brightness-105 active:scale-95"
                    >
                      Přičíst do zásob hned
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {pendingLeftovers.map((item) => (
                    <span
                      key={item.key}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-700)] ring-1 ring-inset ring-[var(--brand-200)] tabular-nums"
                    >
                      + {item.name}: {item.leftoverGrams >= 1000 ? `${(item.leftoverGrams / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 2 })} kg` : `${item.leftoverGrams} g`}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {homeIngredients.length > 0 && (
              <div className="grouped-list">
                {homeIngredients.map((key) => {
                  const dbItem = NUTRITION_DB[key];
                  const pieceG = dbItem?.pieceGrams;
                  const currentGrams = homeStock[key] ?? getDefaultHomeGrams(key);
                  const step = pieceG ?? 50;
                  const displayVal = pieceG ? Math.max(1, Math.round(currentGrams / pieceG)) : currentGrams;
                  const unitLabel = pieceG ? 'ks' : 'g';

                  return (
                    <div
                      key={key}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-[var(--text-main)]">{dbItem?.name ?? key}</span>
                        {pieceG && (
                          <span className="ml-1.5 text-[11px] text-[var(--text-faint)]">({currentGrams} g)</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setHomeGrams(key, Math.max(step, currentGrams - step))}
                          className="grid h-8 w-8 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-main)]"
                          aria-label="Snížit množství"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          step={pieceG ? 1 : 10}
                          value={displayVal}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            setHomeGrams(key, pieceG ? val * pieceG : val);
                          }}
                          className="w-16 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 text-center text-xs font-semibold text-[var(--text-main)] tabular-nums"
                        />
                        <span className="w-5 text-xs font-semibold text-[var(--text-muted)]">{unitLabel}</span>
                        <button
                          type="button"
                          onClick={() => setHomeGrams(key, currentGrams + step)}
                          className="grid h-8 w-8 place-items-center rounded-full bg-[var(--brand-50)] text-[var(--brand-700)]"
                          aria-label="Zvýšit množství"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setHomeGrams(key, 0)}
                          className="ml-1 grid h-8 w-8 place-items-center rounded-full text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
                          aria-label="Odebrat surovinu"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Oblíbená jídla a vlastní recepty */}
      <section className="space-y-2">
        <h2 className="label px-1">3. Oblíbená a vlastní jídla ({favoriteRecipes.length})</h2>
        <div className="card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-muted)]">
              Tato jídla dostanou v jídelníčku přednost a spojí se se slevami.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCustomForm((v) => !v)}
                className="btn-primary h-9 min-h-[36px] px-3.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{showCustomForm ? 'Skrýt formulář' : 'Přidat vlastní jídlo'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCatalog((v) => !v)}
                className="btn-ghost h-9 min-h-[36px] px-3.5 text-xs"
              >
                <Heart className="h-3.5 w-3.5 text-[var(--accent-rose-fg)]" />
                <span>{showCatalog ? 'Skrýt výběr' : `Vybrat z katalogu (${RECIPES.length})`}</span>
              </button>
              {onNavigateRecipes && (
                <button
                  type="button"
                  onClick={onNavigateRecipes}
                  className="btn-soft h-9 min-h-[36px] px-3.5 text-xs"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[var(--brand-700)]" />
                  <span>Všechny recepty →</span>
                </button>
              )}
            </div>
          </div>

          <AnimatePresence initial={false}>
            {showCustomForm && (
              <motion.div
                key="custom-form"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="card-subtle p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--text-main)]">Nové vlastní jídlo</h3>
                    <button
                      type="button"
                      onClick={() => setShowCustomForm(false)}
                      aria-label="Zavřít formulář"
                      className="grid h-8 w-8 place-items-center rounded-full text-[var(--text-faint)] hover:bg-[var(--bg-card)]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-3">
                    <div>
                      <label htmlFor="custom-meal-name" className="label">Název jídla</label>
                      <input
                        id="custom-meal-name"
                        type="text"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="např. Kuřecí čína s rýží…"
                        className="input"
                      />
                    </div>
                    <div>
                      <label htmlFor="custom-meal-type" className="label">Kategorie</label>
                      <select
                        id="custom-meal-type"
                        value={customType}
                        onChange={(e) => setCustomType(e.target.value as 'breakfast' | 'main' | 'snack')}
                        className="input"
                      >
                        <option value="main">Oběd nebo večeře</option>
                        <option value="breakfast">Snídaně</option>
                        <option value="snack">Svačina</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="custom-meal-prep" className="label">Příprava (min)</label>
                      <input
                        id="custom-meal-prep"
                        type="number"
                        min={5}
                        max={120}
                        step={5}
                        value={customPrep}
                        onChange={(e) => setCustomPrep(Number(e.target.value) || 20)}
                        className="input tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="label mb-0">Suroviny</span>
                      <button
                        type="button"
                        onClick={() => setCustomFilterSaleOnly((v) => !v)}
                        className={cx(
                          'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition',
                          customFilterSaleOnly
                            ? 'bg-[var(--brand-50)] text-[var(--brand-700)]'
                            : 'bg-[var(--bg-card)] text-[var(--text-muted)]',
                        )}
                      >
                        <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{customFilterSaleOnly ? 'Pouze v akci' : 'Filtrovat: Jen v akci'}</span>
                      </button>
                    </div>

                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
                      <input
                        id="custom-ing-search-input"
                        type="text"
                        value={customIngSearch}
                        onChange={(e) => setCustomIngSearch(e.target.value)}
                        placeholder="Hledat surovinu…"
                        className="input pl-10"
                      />
                    </div>

                    <div className="grid max-h-44 gap-1.5 overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredIngredients.length === 0 ? (
                        <div className="col-span-full py-4 text-center text-xs text-[var(--text-faint)]">
                          Žádná surovina neodpovídá zadání „{customIngSearch}“.
                        </div>
                      ) : (
                        filteredIngredients.slice(0, 18).map((item) => {
                          const deal = dealIndex.get(item.key);
                          const isAlreadyAdded = customIngredients.some((i) => i.key === item.key);
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => addIngredientDirect(item.key)}
                              className={cx(
                                'flex items-center justify-between rounded-xl border px-3 py-1.5 text-left text-xs transition',
                                isAlreadyAdded
                                  ? 'border-[var(--brand-200)] bg-[var(--brand-50)] text-[var(--text-main)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-main)] hover:bg-[var(--bg-subtle)]',
                              )}
                            >
                              <div className="min-w-0 flex-1">
                                <span className="font-semibold">{item.name}</span>
                                {deal ? (
                                  <span className="ml-1.5 inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold bg-[var(--accent-amber-bg)] text-[var(--accent-amber-fg)]">
                                    {deal.store} ({deal.price} Kč)
                                  </span>
                                ) : (
                                  <span className="ml-1 text-[11px] text-[var(--text-faint)]">
                                    ~{item.pricePerKg} Kč/kg
                                  </span>
                                )}
                              </div>
                              <Plus className="h-3.5 w-3.5 shrink-0 ml-1 text-[var(--brand-700)]" />
                            </button>
                          );
                        })
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {customIngredients.map((ing) => {
                        const db = NUTRITION_DB[ing.key];
                        const deal = dealIndex.get(ing.key);
                        return (
                          <div
                            key={ing.key}
                            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1 text-xs"
                          >
                            <span className="font-semibold text-[var(--text-main)]">{db?.name ?? ing.key}</span>
                            <input
                              type="number"
                              min={5}
                              max={1000}
                              step={5}
                              value={ing.grams}
                              onChange={(e) => updateCustomIngGrams(ing.key, Number(e.target.value) || 50)}
                              className="w-14 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-center font-semibold tabular-nums text-[var(--text-main)]"
                            />
                            <span className="text-[var(--text-faint)]">g</span>
                            {deal && (
                              <span className="text-[11px] font-semibold text-[var(--accent-amber-fg)]">{deal.store}</span>
                            )}
                            <button
                              type="button"
                              onClick={() => removeCustomIng(ing.key)}
                              aria-label={`Odebrat ${db?.name ?? ing.key}`}
                              className="text-[var(--text-faint)] hover:text-[var(--accent-rose-fg)]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="custom-meal-steps" className="label">Postup přípravy (volitelné)</label>
                    <textarea
                      id="custom-meal-steps"
                      rows={2}
                      value={customStepText}
                      onChange={(e) => setCustomStepText(e.target.value)}
                      placeholder="Každý krok na nový řádek…"
                      className="input text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
                    <div className="text-xs text-[var(--text-muted)] tabular-nums">
                      Základ: <strong className="text-[var(--text-main)]">{Math.round(customPreviewNutrition.kcal)} kcal</strong>{' '}
                      ({Math.round(customPreviewNutrition.protein)}B · {Math.round(customPreviewNutrition.carbs)}S ·{' '}
                      {Math.round(customPreviewNutrition.fat)}T) ·{' '}
                      <strong className="text-[var(--brand-700)]">
                        {customPreviewSaleCount}/{customIngredients.length} v akci
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveCustomRecipe}
                      disabled={!customName.trim() || customIngredients.length === 0}
                      className="btn-primary h-10 min-h-[40px] px-4 text-xs"
                    >
                      <Check className="h-4 w-4" />
                      Uložit jídlo
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Seznam oblíbených a vlastních */}
          {favoriteRecipes.length === 0 ? (
            <div className="card-subtle flex flex-col items-center gap-3 p-6 text-center">
              <SetrilekMascot size="md" />
              <div>
                <p className="text-sm font-semibold text-[var(--text-main)]">
                  Zatím nemáte vybrané žádné oblíbené jídlo
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Přidejte vlastní jídlo nebo označte srdíčkem libovolný recept v jídelníčku.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {favoriteRecipes.map((r) => {
                const nutr = recipeNutrition(r);
                const saleCov = Math.round(saleCoverage(r, dealIndex) * 100);
                return (
                  <div
                    key={r.id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="chip bg-[var(--bg-card)] text-[var(--text-muted)] text-[11px]">
                          {TYPE_LABELS[r.type]}
                        </span>
                        <div className="flex items-center gap-1">
                          {r.isCustom && (
                            <span className="chip bg-[var(--accent-sky-bg)] text-[var(--accent-sky-fg)] text-[11px]">
                              Vlastní
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (r.isCustom && onRemoveCustomRecipe) {
                                onRemoveCustomRecipe(r.id);
                              } else {
                                toggleFav(r.id);
                              }
                            }}
                            aria-label="Odebrat z oblíbených"
                            className="grid h-8 w-8 place-items-center rounded-full text-[var(--accent-rose-fg)] hover:bg-[var(--accent-rose-bg)]"
                          >
                            <Heart className="h-4 w-4 fill-current" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <DishMedallion name={r.name} slot={r.type} size="sm" />
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold leading-snug text-[var(--text-main)] line-clamp-2">{r.name}</h3>
                          <p className="mt-0.5 text-[11px] text-[var(--text-muted)] line-clamp-1">
                            {r.ingredients.map((i) => NUTRITION_DB[i.key]?.name ?? i.key).slice(0, 4).join(', ')}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2 text-[11px]">
                      <span className="font-semibold text-[var(--text-muted)] tabular-nums">
                        ~{Math.round(nutr.kcal)} kcal · B {Math.round(nutr.protein)} g
                      </span>
                      <span className="font-semibold text-[var(--brand-700)] tabular-nums">
                        {saleCov} % v akci
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Rozbalovací katalog receptů */}
          <AnimatePresence initial={false}>
            {showCatalog && (
              <motion.div
                key="catalog-picker"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="card-subtle p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          ['all', 'Všechna'],
                          ['breakfast', 'Snídaně'],
                          ['main', 'Obědy a večeře'],
                          ['snack', 'Svačiny'],
                        ] as const
                      ).map(([t, label]) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setCatalogType(t)}
                          className={cx(
                            'rounded-full px-3 py-1 text-xs font-semibold transition',
                            catalogType === t
                              ? 'bg-[var(--brand-600)] text-white'
                              : 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-hairline)]',
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="relative min-w-[200px] flex-1 max-w-xs">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-faint)]" />
                      <input
                        type="text"
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                        placeholder="Hledat recept…"
                        className="input pl-8 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredCatalog.map((r) => {
                      const isFav = favSet.has(r.id);
                      const isHidden = hiddenSet.has(r.id);
                      const cov = Math.round(saleCoverage(r, dealIndex) * 100);
                      return (
                        <div
                          key={r.id}
                          className={cx(
                            'flex items-start justify-between gap-2 rounded-2xl border p-3.5 transition',
                            isHidden
                              ? 'border-[var(--accent-rose-fg)]/30 bg-[var(--accent-rose-bg)] opacity-70'
                              : isFav
                                ? 'border-[var(--brand-600)] bg-[var(--brand-50)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-card)]',
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-[var(--text-main)] line-clamp-2">{r.name}</div>
                            <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                              <span>{TYPE_LABELS[r.type]}</span>
                              <span>·</span>
                              <span className="font-semibold text-[var(--brand-700)] tabular-nums">{cov} % v akci</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <FavoriteHeart
                              active={isFav}
                              onToggle={() => toggleFav(r.id)}
                              className="h-8 w-8"
                              inactiveClassName="text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-rose-fg)]"
                            />
                            <button
                              type="button"
                              onClick={() => toggleHide(r.id)}
                              aria-label={isHidden ? 'Obnovit' : 'Skrýt'}
                              className="grid h-8 w-8 place-items-center rounded-full hover:bg-[var(--bg-subtle)]"
                            >
                              {isHidden ? (
                                <RotateCcw className="h-3.5 w-3.5 text-[var(--brand-700)]" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5 text-[var(--text-faint)] hover:text-[var(--accent-rose-fg)]" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Spodní CTA */}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3.5">
          <SetrilekMascot size="sm" />
          <div>
            <h3 className="text-base font-semibold text-[var(--text-main)]">Všechno připraveno</h3>
            <p className="text-xs text-[var(--text-muted)] sm:text-sm">
              {DIET_CONFIG[profile.diet ?? 'omnivore'].label} · {profile.persons}{' '}
              {profile.persons === 1 ? 'osoba' : profile.persons < 5 ? 'osoby' : 'osob'} ·{' '}
              {(profile.stores ?? ALL_STORES).length} obchodů · {profile.dailyKcal} kcal/den
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={generating}
          className="btn-primary px-6 py-3 text-sm font-semibold"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          <span>{generating ? 'Sestavuji jídelníček…' : 'Vytvořit jídelníček podle slev'}</span>
        </button>
      </div>

      {/* Právní minimum a verze aplikace */}
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-1 pb-2 text-center">
        <button
          type="button"
          onClick={() => setShowLegal(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-[var(--text-faint)] touch-manipulation transition hover:text-[var(--text-muted)]"
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="underline decoration-[var(--border-strong)] underline-offset-4">
            O aplikaci, podmínky použití a ochrana údajů
          </span>
          <span aria-hidden="true">·</span>
          <span>v1.0</span>
        </button>
      </div>

      <AnimatePresence>
        {showLegal && (
          <Sheet
            onClose={() => setShowLegal(false)}
            labelledBy="legal-dialog-title"
            maxWidthClass="md:max-w-xl"
            header={
              <header className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
                    <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 id="legal-dialog-title" className="text-base font-bold text-[var(--text-main)] sm:text-lg">
                      Ochrana údajů a podmínky
                    </h2>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      Šetřílek v1.0 · Chytrý jídelníček ze slev
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLegal(false)}
                  aria-label="Zavřít okno s podmínkami"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </header>
            }
            bodyClassName="px-4 py-3.5 sm:px-5 sm:py-4 space-y-2.5 text-xs leading-relaxed text-[var(--text-muted)] sm:text-[13px]"
            footer={
              <footer className="flex justify-end border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-5 py-3">
                <button
                  type="button"
                  onClick={() => setShowLegal(false)}
                  className="btn-primary px-5 py-2 text-xs font-semibold"
                >
                  Rozumím
                </button>
              </footer>
            }
          >
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
              <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">
                1. Ukládání dat v zařízení
              </h3>
              <p>
                Aplikace nevyžaduje registraci. Veškerá nastavení (počet osob, typ stravy, vyloučené suroviny, jídelníček, domácí zásoby i nákupní seznam) se ukládají výhradně lokálně v paměti prohlížeče (<code className="text-[11px]">localStorage</code>) a neodesílají se na žádné externí servery.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
              <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">
                2. Anonymní měření návštěvnosti
              </h3>
              <p>
                Aplikace nepoužívá reklamní ani sledovací cookies; pro základní přehled návštěvnosti využívá pouze anonymizovanou agregovanou analytiku bez ukládání cookies.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
              <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">
                3. Orientační ceny a akční nabídky
              </h3>
              <p>
                Zobrazené ceny a slevy vycházejí z veřejně dostupných akčních letáků a jsou orientační — dostupnost zboží a konečná cena se mohou v konkrétní prodejně lišit.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
              <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">
                4. Výživové hodnoty
              </h3>
              <p>
                Kalorie a makroživiny jsou vypočítány orientačně ze standardních nutričních tabulek surovin a slouží pouze pro informaci.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
              <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">
                5. Kontakt na autora
              </h3>
              <p>
                Máte dotaz nebo zpětnou vazbu k aplikaci? Napište nám na{' '}
                <a
                  href="mailto:podpora@setrilek.cz"
                  className="font-semibold text-[var(--brand-700)] underline underline-offset-2 hover:opacity-80"
                >
                  podpora@setrilek.cz
                </a>
                .
              </p>
            </div>
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
}
