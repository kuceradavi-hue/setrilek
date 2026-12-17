import { Bell, RotateCcw, X } from 'lucide-react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { Suspense, lazy, memo, startTransition, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SEED_DEALS } from './data/seedDeals';
import type { Deal, MealPlan, MealSlot, Recipe, UserProfile } from './types';
import { BrandMark } from './components/DishMedallion';
import { NAV_ITEMS, Sidebar, type Page } from './components/Sidebar';
import { ThemeQuickToggle } from './components/ThemeSwitch';
import { PlanView } from './components/views/PlanView';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useTheme } from './hooks/useTheme';
import { trackAppVisitOnce, trackEvent } from './lib/analytics';
import { cx } from './lib/format';
import { haptic } from './lib/motion';
import { formatDealsDateCs, getLatestDealsDate, sendDealsNotification } from './lib/notifications';
import { generateMealPlan, swapMeal } from './lib/planner';
import { ALL_STORES, DEFAULT_PROFILE } from './lib/presets';
import {
  addCheckedLeftoversToStock,
  buildShoppingList,
  computeRolloverHomeStock,
  getCheckedLeftovers,
} from './lib/shopping';

const ShoppingView = lazy(() =>
  import('./components/views/ShoppingView').then((m) => ({ default: m.ShoppingView })),
);
const DealsView = lazy(() =>
  import('./components/views/DealsView').then((m) => ({ default: m.DealsView })),
);
const RecipesView = lazy(() =>
  import('./components/views/RecipesView').then((m) => ({ default: m.RecipesView })),
);
const ProfileView = lazy(() =>
  import('./components/views/ProfileView').then((m) => ({ default: m.ProfileView })),
);
const OnboardingModal = lazy(() =>
  import('./components/OnboardingModal').then((m) => ({ default: m.OnboardingModal })),
);

export function migrateLegacyDeals(
  storage: Pick<Storage, 'getItem' | 'removeItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined,
): Deal[] {
  if (!storage) return SEED_DEALS;
  try {
    const legacy = storage.getItem('setrilek:deals:v8');
    if (legacy !== null) {
      storage.removeItem('setrilek:deals:v8');
      const parsed: unknown = JSON.parse(legacy);
      if (Array.isArray(parsed)) {
        const uploaded = parsed.filter(
          (d): d is Deal => Boolean(d) && typeof d === 'object' && (d as Deal).source === 'upload',
        );
        if (uploaded.length > 0) return [...SEED_DEALS, ...uploaded];
      }
    }
  } catch {
    /* ignore legacy read errors */
  }
  return SEED_DEALS;
}

const isDealArray = (v: unknown): v is Deal[] => Array.isArray(v);

/** Skryté keep-alive záložky se nepřekreslují při klikání v aktivní záložce. */
const FrozenPanel = memo(
  function FrozenPanel({ active, children }: { active: boolean; children: ReactNode }) {
    return <div className={active ? 'block' : 'hidden'}>{children}</div>;
  },
  (prev, next) => !prev.active && !next.active,
);

export default function App() {
  const [page, setPageState] = useState<Page>('plan');
  const [mountedPages, setMountedPages] = useState<Set<Page>>(() => new Set([page]));
  const { mode: themeMode, setMode: setThemeMode, resolvedTheme, toggleComfort } = useTheme();

  const setPage = (nextPage: Page) => {
    setMountedPages((prev) => {
      if (prev.has(nextPage)) return prev;
      const next = new Set(prev);
      next.add(nextPage);
      return next;
    });
    setPageState((prev) => {
      if (prev === nextPage) return prev;
      if (nextPage === 'shopping') trackEvent('shopping_opened');
      haptic(6);
      window.scrollTo({ top: 0, behavior: 'auto' });
      return nextPage;
    });
  };

  const [profile, setProfile] = useLocalStorage<UserProfile>('setrilek:profile:v8', DEFAULT_PROFILE);
  const [deals, setDeals] = useLocalStorage<Deal[]>('setrilek:deals:v9', () => migrateLegacyDeals(), isDealArray);
  const [checkedKeys, setCheckedKeys] = useLocalStorage<string[]>('setrilek:checked_shopping:v8', []);
  const [appliedLeftoverKeys, setAppliedLeftoverKeys] = useLocalStorage<string[]>('setrilek:applied_leftovers:v1', []);
  const [boughtOverrides, setBoughtOverrides] = useLocalStorage<Record<string, number>>('setrilek:bought_overrides:v1', {});
  const [hidePantryStaples, setHidePantryStaples] = useLocalStorage<boolean>('setrilek:hide_pantry:v8', false);
  const [reduceMotion, setReduceMotion] = useLocalStorage<boolean>('setrilek:reduce_motion:v1', false);
  const latestSeedDate = useMemo(() => getLatestDealsDate(SEED_DEALS), []);
  const [dealsNotifyEnabled, setDealsNotifyEnabled] = useLocalStorage<boolean>('setrilek:deals_notify:v1', false);
  const [seenDealsDate, setSeenDealsDate] = useLocalStorage<string>('setrilek:seen_deals_date:v1', latestSeedDate);
  const [dealsUpdateBanner, setDealsUpdateBanner] = useState<{ date: string; count: number } | null>(null);
  const [onboardingSeen, setOnboardingSeen] = useLocalStorage<boolean>('setrilek:onboarding_seen:v1', false);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !onboardingSeen);

  useEffect(() => {
    if (!latestSeedDate) return;
    const currentDealsDate = getLatestDealsDate(deals);
    const hasNewerFeed = currentDealsDate < latestSeedDate || (seenDealsDate !== '' && seenDealsDate < latestSeedDate);
    if (!hasNewerFeed) return;

    if (currentDealsDate < latestSeedDate) {
      setDeals((prev) => {
        const uploaded = prev.filter((d) => d.source === 'upload');
        return [...SEED_DEALS, ...uploaded];
      });
    }
    setDealsUpdateBanner({ date: latestSeedDate, count: SEED_DEALS.length });

    if (dealsNotifyEnabled) {
      void sendDealsNotification(
        `Nové slevy z letáků (${formatDealsDateCs(latestSeedDate)})`,
        `Načetli jsme ${SEED_DEALS.length} aktuálních akcí. Otevřete Šetřílka pro čerstvý jídelníček ze slev.`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestSeedDate]);

  const dismissDealsBanner = () => {
    if (latestSeedDate) setSeenDealsDate(latestSeedDate);
    setDealsUpdateBanner(null);
  };

  const handleCloseOnboarding = (targetPage?: Page) => {
    setOnboardingSeen(true);
    setShowOnboarding(false);
    if (targetPage) {
      setPage(targetPage);
    }
  };

  useEffect(() => {
    trackAppVisitOnce();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = reduceMotion ? 'true' : 'false';
  }, [reduceMotion]);

  const [seed, setSeed] = useState<number>(() => 101);
  const [plan, setPlan] = useLocalStorage<MealPlan>(
    'setrilek:plan:v9',
    () => generateMealPlan(profile, deals, { seed: 101 }),
    (v): v is MealPlan =>
      typeof v === 'object' &&
      v !== null &&
      !Array.isArray(v) &&
      Array.isArray((v as MealPlan).days) &&
      (v as MealPlan).days.length > 0 &&
      typeof (v as MealPlan).targets === 'object' &&
      (v as MealPlan).targets !== null &&
      Array.isArray((v as MealPlan).issues),
  );
  const [generating, setGenerating] = useState(false);

  // Změna oblíbených (srdíčko) ani lokality nesmí přegenerovat stávající jídelníček
  const planStructureKey = useMemo(
    () =>
      JSON.stringify({
        dailyKcal: profile.dailyKcal,
        goal: profile.goal,
        macros: profile.macros,
        mealsPerDay: profile.mealsPerDay,
        days: profile.days,
        diet: profile.diet,
        cookOnceEatTwice: profile.cookOnceEatTwice,
        cookingMode: profile.cookingMode,
        mealPrepDays: profile.mealPrepDays,
        mealPrepSlots: profile.mealPrepSlots,
        blacklist: profile.blacklist,
        stores: profile.stores,
        homeIngredients: profile.homeIngredients,
        homeStock: profile.homeStock,
        hiddenRecipeIds: profile.hiddenRecipeIds,
        pinnedRecipes: profile.pinnedRecipes,
        customRecipes: profile.customRecipes,
        deals,
      }),
    [
      profile.dailyKcal,
      profile.goal,
      profile.macros,
      profile.mealsPerDay,
      profile.days,
      profile.diet,
      profile.cookOnceEatTwice,
      profile.cookingMode,
      profile.mealPrepDays,
      profile.mealPrepSlots,
      profile.blacklist,
      profile.stores,
      profile.homeIngredients,
      profile.homeStock,
      profile.hiddenRecipeIds,
      profile.pinnedRecipes,
      profile.customRecipes,
      deals,
    ],
  );
  const prevStructureKeyRef = useRef(planStructureKey);
  const skipNextStructureEffectRef = useRef(false);
  const generatingRef = useRef(false);

  useEffect(() => {
    if (prevStructureKeyRef.current === planStructureKey) {
      return;
    }
    prevStructureKeyRef.current = planStructureKey;
    if (skipNextStructureEffectRef.current) {
      skipNextStructureEffectRef.current = false;
      return;
    }
    setCheckedKeys([]);
    setAppliedLeftoverKeys([]);
    setBoughtOverrides({});
    startTransition(() => {
      setPlan(generateMealPlan(profile, deals, { seed }));
    });
  }, [planStructureKey]);

  const updateProfile = (patch: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleFavorite = (recipeId: string) => {
    setProfile((prev) => {
      const cur = prev.favoriteRecipeIds ?? [];
      const next = cur.includes(recipeId) ? cur.filter((id) => id !== recipeId) : [...cur, recipeId];
      return { ...prev, favoriteRecipeIds: next };
    });
  };

  const handleToggleHideRecipe = (recipeId: string) => {
    setProfile((prev) => {
      const cur = prev.hiddenRecipeIds ?? [];
      const next = cur.includes(recipeId) ? cur.filter((id) => id !== recipeId) : [...cur, recipeId];
      return { ...prev, hiddenRecipeIds: next };
    });
  };

  const handleTogglePinRecipe = (slot: MealSlot, recipeId: string) => {
    setProfile((prev) => {
      const cur = { ...(prev.pinnedRecipes ?? {}) };
      if (cur[slot] === recipeId) {
        delete cur[slot];
      } else {
        cur[slot] = recipeId;
        trackEvent('meal_pinned', slot);
      }
      return { ...prev, pinnedRecipes: cur };
    });
  };

  const handleAddCustomRecipe = (recipe: Recipe) => {
    setProfile((prev) => {
      const nextCustom = [recipe, ...(prev.customRecipes ?? [])];
      const nextFavs = Array.from(new Set([recipe.id, ...(prev.favoriteRecipeIds ?? [])]));
      return {
        ...prev,
        customRecipes: nextCustom,
        favoriteRecipeIds: nextFavs,
      };
    });
  };

  const handleRemoveCustomRecipe = (recipeId: string) => {
    setProfile((prev) => {
      const nextPinned = prev.pinnedRecipes ? { ...prev.pinnedRecipes } : undefined;
      if (nextPinned) {
        for (const [slot, pinnedId] of Object.entries(nextPinned)) {
          if (pinnedId === recipeId) delete nextPinned[slot as MealSlot];
        }
      }
      return {
        ...prev,
        customRecipes: (prev.customRecipes ?? []).filter((r) => r.id !== recipeId),
        favoriteRecipeIds: (prev.favoriteRecipeIds ?? []).filter((id) => id !== recipeId),
        pinnedRecipes: nextPinned,
      };
    });
  };

  const shopSummary = useMemo(
    () =>
      buildShoppingList(plan, profile.persons, {
        hidePantryStaples,
        homeIngredients: profile.homeIngredients,
        homeStock: profile.homeStock,
        boughtOverrides,
      }),
    [plan, profile.persons, hidePantryStaples, profile.homeIngredients, profile.homeStock, boughtOverrides],
  );

  const pendingLeftovers = useMemo(() => {
    const appliedSet = new Set(appliedLeftoverKeys);
    return getCheckedLeftovers(shopSummary, checkedKeys).filter((l) => !appliedSet.has(l.key));
  }, [shopSummary, checkedKeys, appliedLeftoverKeys]);

  const handleSetBoughtOverride = (key: string, grams: number | null) => {
    setBoughtOverrides((prev) => {
      const next = { ...prev };
      if (grams === null || grams <= 0) delete next[key];
      else next[key] = Math.round(grams);
      return next;
    });
  };

  const handleApplyPendingLeftovers = () => {
    const result = addCheckedLeftoversToStock(profile, shopSummary, checkedKeys, appliedLeftoverKeys);
    if (result.addedLeftovers.length === 0) return;
    skipNextStructureEffectRef.current = true;
    setProfile((prev) => ({
      ...prev,
      homeStock: result.homeStock,
      homeIngredients: result.homeIngredients,
    }));
    setAppliedLeftoverKeys(result.appliedKeys);
  };

  const handleGenerate = (options?: { rollover?: boolean }) => {
    if (generatingRef.current) return;
    generatingRef.current = true;
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    setGenerating(true);

    let effectiveProfile = profile;
    if (options?.rollover && checkedKeys.length > 0) {
      const rollover = computeRolloverHomeStock(plan, profile, shopSummary, checkedKeys, appliedLeftoverKeys);
      const nextProfile: UserProfile = {
        ...profile,
        homeStock: rollover.homeStock,
        homeIngredients: rollover.homeIngredients,
      };
      const stockChanged =
        JSON.stringify(rollover.homeStock) !== JSON.stringify(profile.homeStock ?? {}) ||
        JSON.stringify(rollover.homeIngredients) !== JSON.stringify(profile.homeIngredients ?? []);
      if (stockChanged) {
        skipNextStructureEffectRef.current = true;
        setProfile(nextProfile);
      }
      effectiveProfile = nextProfile;
      setCheckedKeys([]);
      setAppliedLeftoverKeys([]);
      setBoughtOverrides({});
    }

    try {
      const nextPlan = generateMealPlan(effectiveProfile, deals, { seed: nextSeed });
      if (!options?.rollover) {
        setCheckedKeys([]);
        setAppliedLeftoverKeys([]);
        setBoughtOverrides({});
      }
      setPlan(nextPlan);
      setPage('plan');
      trackEvent('plan_regenerated');
    } finally {
      generatingRef.current = false;
      setGenerating(false);
    }
  };

  const handleSwapMeal = (dayNum: number, slot: MealSlot) => {
    trackEvent('meal_swapped', slot);
    setPlan((prevPlan) => {
      if (!prevPlan) return prevPlan;
      return swapMeal(prevPlan, dayNum, slot, profile, deals);
    });
  };

  const handleToggleShoppingKey = (key: string) => {
    setCheckedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleRemoveDeal = (id: string) => {
    setDeals((prev) => prev.filter((d) => d.id !== id));
  };

  const handleResetFilters = () => {
    setProfile((prev) => ({
      ...prev,
      blacklist: [],
      stores: ALL_STORES,
      diet: 'omnivore',
    }));
  };

  const remainingShoppingCount = useMemo(
    () => shopSummary.items.filter((i) => !checkedKeys.includes(i.key)).length,
    [shopSummary.items, checkedKeys],
  );

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <div className="min-h-dvh w-full max-w-full overflow-x-clip text-[var(--text-main)] md:grid md:grid-cols-[248px_1fr]">
        {/* Mobilní kompaktní hlavička navržená i pro 360px Android displeje */}
        <header className="glass-bar sticky top-0 z-30 flex w-full max-w-full items-center justify-between gap-2 overflow-x-clip border-b px-3.5 py-2.5 sm:px-4 md:hidden">
          <button
            type="button"
            onClick={() => setPage('plan')}
            className="flex min-w-0 shrink-0 items-center gap-2.5 text-left"
          >
            <BrandMark size="sm" />
            <div className="min-w-0">
              <div className="font-display text-[17px] font-bold leading-none text-[var(--text-main)]">Šetřílek</div>
              <div className="mt-0.5 text-[11px] font-medium text-[var(--text-faint)] tabular-nums">
                {profile.days} {profile.days === 1 ? 'den' : profile.days < 5 ? 'dny' : 'dní'} · {profile.persons}{' '}
                {profile.persons === 1 ? 'osoba' : profile.persons < 5 ? 'osoby' : 'osob'}
              </div>
            </div>
          </button>

          <div className="flex min-w-0 items-center gap-1.5">
            <ThemeQuickToggle resolvedTheme={resolvedTheme} onToggle={toggleComfort} />
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={generating}
              aria-label="Přegenerovat jídelníček"
              title="Přegenerovat jídelníček"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-main)] transition hover:opacity-85 active:scale-95 disabled:opacity-50"
            >
              <RotateCcw className={cx('h-4 w-4 transition-opacity', generating && 'animate-pulse opacity-60')} />
            </button>
          </div>
        </header>

        {/* Desktop boční Liquid Glass navigace */}
        <div className="hidden md:block">
          <Sidebar
            page={page}
            onNavigate={setPage}
            profile={profile}
            dealCount={deals.length}
            shoppingCount={remainingShoppingCount}
            resolvedTheme={resolvedTheme}
            onToggleTheme={toggleComfort}
          />
        </div>

        {/* Hlavní obsah s okamžitým přepínáním bez znovuvytváření (keep-alive přes CSS hidden) */}
        <main className="mx-auto w-full min-w-0 max-w-6xl overflow-x-clip p-4 pb-28 sm:p-6 sm:pb-28 md:p-8 md:pb-10">
          {dealsUpdateBanner && (
            <div
              role="status"
              className="mb-4 flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--brand-200)] bg-[var(--brand-50)] px-3.5 py-2.5 text-xs text-[var(--brand-700)]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate font-medium">
                  Nové slevy ({formatDealsDateCs(dealsUpdateBanner.date).replace(/\s/g, '')})
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    dismissDealsBanner();
                    setPage('deals');
                  }}
                  className="min-h-[36px] rounded-full bg-[var(--brand-600)] px-3 text-xs font-semibold text-white transition hover:brightness-105 active:scale-95"
                >
                  Zobrazit
                </button>
                <button
                  type="button"
                  onClick={dismissDealsBanner}
                  aria-label="Zavřít oznámení o nových letácích"
                  className="grid h-9 w-9 place-items-center rounded-full text-[var(--brand-700)] transition hover:bg-black/5"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
          {mountedPages.has('plan') && (
            <FrozenPanel active={page === 'plan'}>
              <PlanView
                plan={plan}
                profile={profile}
                deals={deals}
                seed={seed}
                isActive={page === 'plan'}
                hidePantryStaples={hidePantryStaples}
                onRegenerate={() => handleGenerate()}
                onSwapMeal={handleSwapMeal}
                onToggleFavorite={handleToggleFavorite}
                onTogglePin={handleTogglePinRecipe}
                onToggleHide={handleToggleHideRecipe}
                onSelectStores={(stores) => updateProfile({ stores })}
                onResetFilters={handleResetFilters}
                onNavigateShopping={() => setPage('shopping')}
                onNavigateProfile={() => {
                  setPage('profile');
                  window.setTimeout(() => {
                    document.getElementById('cooking-mode-section')?.scrollIntoView({
                      behavior: reduceMotion ? 'auto' : 'smooth',
                      block: 'center',
                    });
                  }, 80);
                }}
                shopSummary={shopSummary}
                generating={generating}
              />
            </FrozenPanel>
          )}
          {mountedPages.has('recipes') && (
            <FrozenPanel active={page === 'recipes'}>
              <Suspense fallback={null}>
                <RecipesView
                  profile={profile}
                  deals={deals}
                  onProfile={updateProfile}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleHide={handleToggleHideRecipe}
                  onNavigatePlan={() => setPage('plan')}
                />
              </Suspense>
            </FrozenPanel>
          )}
          {mountedPages.has('shopping') && (
            <FrozenPanel active={page === 'shopping'}>
              <Suspense fallback={null}>
                <ShoppingView
                  summary={shopSummary}
                  persons={profile.persons}
                  checkedKeys={checkedKeys}
                  onToggleKey={handleToggleShoppingKey}
                  hidePantryStaples={hidePantryStaples}
                  onTogglePantryStaples={setHidePantryStaples}
                  homeIngredients={profile.homeIngredients ?? []}
                  homeStock={profile.homeStock ?? {}}
                  onSetBoughtOverride={handleSetBoughtOverride}
                  pendingLeftovers={pendingLeftovers}
                  onApplyLeftoversAndNextPlan={() => void handleGenerate({ rollover: true })}
                  onApplyLeftoversOnly={handleApplyPendingLeftovers}
                  onOpenProfile={() => setPage('profile')}
                />
              </Suspense>
            </FrozenPanel>
          )}
          {mountedPages.has('deals') && (
            <FrozenPanel active={page === 'deals'}>
              <Suspense fallback={null}>
                <DealsView
                  deals={deals}
                  onRemoveDeal={handleRemoveDeal}
                  onResetDeals={() => {
                    setDeals(SEED_DEALS);
                    dismissDealsBanner();
                  }}
                />
              </Suspense>
            </FrozenPanel>
          )}
          {mountedPages.has('profile') && (
            <FrozenPanel active={page === 'profile'}>
              <Suspense fallback={null}>
                <ProfileView
                  profile={profile}
                  deals={deals}
                  onProfile={updateProfile}
                  onToggleFavorite={handleToggleFavorite}
                  onAddCustomRecipe={handleAddCustomRecipe}
                  onRemoveCustomRecipe={handleRemoveCustomRecipe}
                  onNavigateRecipes={() => setPage('recipes')}
                  onGenerate={() => void handleGenerate()}
                  themeMode={themeMode}
                  onThemeMode={setThemeMode}
                  reduceMotion={reduceMotion}
                  onReduceMotion={setReduceMotion}
                  dealsNotifyEnabled={dealsNotifyEnabled}
                  onDealsNotify={setDealsNotifyEnabled}
                  pendingLeftovers={pendingLeftovers}
                  onApplyPendingLeftovers={handleApplyPendingLeftovers}
                  generating={generating}
                  onOpenOnboarding={() => setShowOnboarding(true)}
                />
              </Suspense>
            </FrozenPanel>
          )}
        </main>

        <Suspense fallback={null}>
          <AnimatePresence>
            {showOnboarding && <OnboardingModal onFinish={handleCloseOnboarding} />}
          </AnimatePresence>
        </Suspense>

        {/* Mobilní spodní navigace: 98% krytí bez blur, centrovaná na 100% šířky displeje */}
        <nav
          aria-label="Mobilní navigace"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center overflow-x-clip px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
        >
          <div className="dock-capsule pointer-events-auto flex w-full max-w-md items-center overflow-hidden rounded-full p-1">
            {NAV_ITEMS.map(({ id, shortLabel, icon: Icon }) => {
              const active = page === id;
              const badge = id === 'shopping' && remainingShoppingCount > 0 ? remainingShoppingCount : null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPage(id)}
                  aria-current={active ? 'page' : undefined}
                  className={cx(
                    'relative flex flex-1 min-h-[54px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[11px] font-semibold touch-manipulation select-none transition-[colors,transform] duration-100 active:scale-95 active:duration-75',
                    active
                      ? 'bg-[var(--dock-pill)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                      : 'text-white/70 hover:text-white',
                  )}
                >
                  <span className="relative flex items-center justify-center">
                    <Icon
                      className={cx('h-4 w-4 transition-transform duration-100', active && 'scale-110')}
                      aria-hidden="true"
                    />
                    {badge !== null && (
                      <span className="absolute -top-1.5 -right-3 rounded-full bg-[var(--badge-alert)] px-1.5 py-px text-[10px] font-bold leading-tight text-[var(--badge-alert-fg)] tabular-nums">
                        {badge}
                      </span>
                    )}
                  </span>
                  <span className={cx('truncate', active && 'font-semibold')}>{shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </MotionConfig>
  );
}
