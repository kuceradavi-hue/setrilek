import {
  BookOpen,
  CalendarPlus,
  Check,
  ChevronRight,
  Dumbbell,
  Flame,
  Heart,
  Leaf,
  MessageSquarePlus,
  PackageCheck,
  Plus,
  Scale,
  ShieldCheck,
  Sprout,
  UtensilsCrossed,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { NUTRITION_DB } from '../../data/nutritionDb';
import { RECIPES } from '../../data/recipes';
import type { CookingMode, Deal, GoalPreset, MealPrepSlot, Recipe, UserProfile } from '../../types';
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
import { TagInput } from '../TagInput';
import { ThemeSegmented } from '../ThemeSwitch';
import { CustomRecipeForm } from '../profile/CustomRecipeForm';
import { FeedbackSheet } from '../profile/FeedbackSheet';
import { HomeStockSection } from '../profile/HomeStockSection';
import { LegalSheet } from '../profile/LegalSheet';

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

export function ProfileView({
  profile,
  deals,
  onProfile,
  onToggleFavorite,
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

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [showLegal, setShowLegal] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [notifyStatusMsg, setNotifyStatusMsg] = useState<string | null>(null);

  const toggleFav = (recipeId: string) => {
    if (onToggleFavorite) {
      onToggleFavorite(recipeId);
      return;
    }
    const cur = profile.favoriteRecipeIds ?? [];
    const next = cur.includes(recipeId) ? cur.filter((id) => id !== recipeId) : [...cur, recipeId];
    onProfile({ favoriteRecipeIds: next });
  };

  const handleSaveCustomRecipe = (newRecipe: Recipe) => {
    if (onAddCustomRecipe) {
      onAddCustomRecipe(newRecipe);
    } else {
      const nextCustom = [newRecipe, ...(profile.customRecipes ?? [])];
      const nextFavs = Array.from(new Set([newRecipe.id, ...(profile.favoriteRecipeIds ?? [])]));
      onProfile({ customRecipes: nextCustom, favoriteRecipeIds: nextFavs });
    }
  };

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

  const setCookingMode = (nextMode: CookingMode) => {
    haptic(6);
    onProfile({
      cookingMode: nextMode,
      cookOnceEatTwice: nextMode === 'cook-once',
      ...(nextMode === 'meal-prep' ? { mealPrepDays: prepDays, mealPrepSlots: prepSlots } : {}),
    });
  };

  const togglePrepSlot = (slotId: MealPrepSlot) => {
    haptic(6);
    const exists = prepSlots.includes(slotId);
    const next = exists ? prepSlots.filter((s) => s !== slotId) : [...prepSlots, slotId];
    if (next.length === 0) return;
    onProfile({ mealPrepSlots: ALL_MEAL_PREP_SLOTS.filter((s) => next.includes(s)) });
  };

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

      {/* Vzhled a aplikace */}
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
                        className={cx(
                          'h-4 w-4 shrink-0 transition-colors',
                          active ? 'text-[var(--brand-700)]' : 'text-[var(--text-faint)]',
                        )}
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

      {/* 2. Stravování, počet osob, supermarkety a domácí zásoby */}
      <section className="space-y-2">
        <h2 className="label px-1">2. Pro koho vaříte a kde nakupujete</h2>
        <div className="grouped-list">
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
                      <Icon
                        className={cx(
                          'h-4 w-4 shrink-0 transition-colors',
                          active ? 'text-[var(--brand-700)]' : 'text-[var(--text-faint)]',
                        )}
                        aria-hidden="true"
                      />
                      <span>{conf.label}</span>
                    </div>
                    <div className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">{conf.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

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
                      active
                        ? 'bg-[var(--brand-600)] text-white shadow-2xs'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-main)]',
                    )}
                  >
                    {p} {unit}
                  </button>
                );
              })}
            </div>
          </div>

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

          <div id="cooking-mode-section" className="p-4 sm:p-5 space-y-3">
            <div>
              <span className="text-xs font-semibold text-[var(--text-muted)]">Režim vaření a krabičkování</span>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Zvolte, jestli chcete každý den vařit čerstvé jídlo, nebo si připravit krabičky dopředu
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {modeCards.map((card) => {
                const active = activeMode === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCookingMode(card.id)}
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
                  <span className="block text-xs font-semibold text-[var(--text-main)]">Počet dní jedné várky</span>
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
                      Při {profile.mealsPerDay} {profile.mealsPerDay === 1 ? 'jídle' : 'jídlech'} denně plán neobsahuje
                      snídani – krabičkují se jen zobrazené chody.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-muted)]">Oblíbené supermarkety</span>
              <button
                type="button"
                onClick={() =>
                  onProfile({ stores: profile.stores?.length === ALL_STORES.length ? ['Lidl'] : [...ALL_STORES] })
                }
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

          <HomeStockSection
            profile={profile}
            onProfile={onProfile}
            pendingLeftovers={pendingLeftovers}
            onApplyPendingLeftovers={onApplyPendingLeftovers}
          />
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
              {onNavigateRecipes && (
                <button
                  type="button"
                  onClick={onNavigateRecipes}
                  className="btn-soft h-9 min-h-[36px] px-3.5 text-xs"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[var(--brand-700)]" />
                  <span>Vybrat z databáze ({RECIPES.length}) →</span>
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
                <CustomRecipeForm
                  dealIndex={dealIndex}
                  onSave={handleSaveCustomRecipe}
                  onClose={() => setShowCustomForm(false)}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {favoriteRecipes.length === 0 ? (
            <div className="card-subtle flex flex-col items-center gap-3 p-6 text-center">
              <SetrilekMascot size="md" />
              <div>
                <p className="text-sm font-semibold text-[var(--text-main)]">
                  Zatím nemáte vybrané žádné oblíbené jídlo
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Přidejte vlastní jídlo nebo označte srdíčkem libovolný recept v jídelníčku či databázi receptů.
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
                          <h3 className="text-sm font-semibold leading-snug text-[var(--text-main)] line-clamp-2">
                            {r.name}
                          </h3>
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
                      <span className="font-semibold text-[var(--brand-700)] tabular-nums">{saleCov} % v akci</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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

      {/* Zpětná vazba, právní minimum a verze aplikace */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-1 pb-2 text-center">
        <button
          type="button"
          onClick={() => setShowFeedback(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] touch-manipulation transition hover:opacity-85 active:scale-95"
        >
          <MessageSquarePlus className="h-3.5 w-3.5 shrink-0 text-[var(--brand-700)]" aria-hidden="true" />
          <span>Napsat zpětnou vazbu</span>
        </button>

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
        {showFeedback && (
          <FeedbackSheet profile={profile} dealsCount={deals.length} onClose={() => setShowFeedback(false)} />
        )}
      </AnimatePresence>
      <AnimatePresence>{showLegal && <LegalSheet onClose={() => setShowLegal(false)} />}</AnimatePresence>
    </div>
  );
}
