import { RotateCcw } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { SEED_DEALS } from './data/seedDeals';
import type { Deal, MealPlan, MealSlot, Recipe, UserProfile } from './types';
import { AnimatedNumber } from './components/AnimatedNumber';
import { BrandMark } from './components/DishMedallion';
import { NAV_ITEMS, Sidebar, type Page } from './components/Sidebar';
import { ThemeQuickToggle } from './components/ThemeSwitch';
import { DealsView, PlanView, ProfileView, RecipesView, ShoppingView } from './components/Views';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useTheme } from './hooks/useTheme';
import { cx, czk } from './lib/format';
import { haptic } from './lib/motion';
import { requestMealPlan } from './lib/llm/client';
import { generateMealPlan, swapMeal } from './lib/planner';
import { ALL_STORES, DEFAULT_PROFILE } from './lib/presets';
import { buildShoppingList, computeRolloverHomeStock, getCheckedLeftovers } from './lib/shopping';

const PAGE_ORDER: Page[] = ['plan', 'shopping', 'recipes', 'deals', 'profile'];

function getInitialPage(): Page {
  try {
    return window.localStorage.getItem('setrilek:profile:v8') !== null ? 'plan' : 'profile';
  } catch {
    return 'profile';
  }
}

export default function App() {
  const [page, setPageState] = useState<Page>(getInitialPage);
  const [navDir, setNavDir] = useState<number>(1);
  const { mode: themeMode, setMode: setThemeMode, resolvedTheme, toggleComfort } = useTheme();

  const setPage = (nextPage: Page) => {
    setPageState((prev) => {
      if (prev === nextPage) return prev;
      const prevIdx = PAGE_ORDER.indexOf(prev);
      const nextIdx = PAGE_ORDER.indexOf(nextPage);
      setNavDir(nextIdx >= prevIdx ? 1 : -1);
      haptic(6);
      return nextPage;
    });
  };

  const [profile, setProfile] = useLocalStorage<UserProfile>('setrilek:profile:v8', DEFAULT_PROFILE);
  const [deals, setDeals, resetDeals] = useLocalStorage<Deal[]>('setrilek:deals:v8', SEED_DEALS);
  const [checkedKeys, setCheckedKeys] = useLocalStorage<string[]>('setrilek:checked_shopping:v8', []);
  const [boughtOverrides, setBoughtOverrides] = useLocalStorage<Record<string, number>>('setrilek:bought_overrides:v1', {});
  const [hidePantryStaples, setHidePantryStaples] = useLocalStorage<boolean>('setrilek:hide_pantry:v8', false);
  const [reduceMotion, setReduceMotion] = useLocalStorage<boolean>('setrilek:reduce_motion:v1', false);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = reduceMotion ? 'true' : 'false';
  }, [reduceMotion]);

  const [seed, setSeed] = useState<number>(() => 101);
  const [plan, setPlan] = useLocalStorage<MealPlan>(
    'setrilek:plan:v9',
    () => generateMealPlan(profile, deals, { seed: 101 }),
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
        blacklist: profile.blacklist,
        stores: profile.stores,
        homeIngredients: profile.homeIngredients,
        homeStock: profile.homeStock,
        hiddenRecipeIds: profile.hiddenRecipeIds,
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
      profile.blacklist,
      profile.stores,
      profile.homeIngredients,
      profile.homeStock,
      profile.hiddenRecipeIds,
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
    setProfile((prev) => ({
      ...prev,
      customRecipes: (prev.customRecipes ?? []).filter((r) => r.id !== recipeId),
      favoriteRecipeIds: (prev.favoriteRecipeIds ?? []).filter((id) => id !== recipeId),
    }));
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

  const pendingLeftovers = useMemo(
    () => getCheckedLeftovers(shopSummary, checkedKeys),
    [shopSummary, checkedKeys],
  );

  const handleSetBoughtOverride = (key: string, grams: number | null) => {
    setBoughtOverrides((prev) => {
      const next = { ...prev };
      if (grams === null || grams <= 0) delete next[key];
      else next[key] = Math.round(grams);
      return next;
    });
  };

  const handleApplyPendingLeftovers = () => {
    const rollover = computeRolloverHomeStock(plan, profile, shopSummary, checkedKeys);
    setProfile((prev) => ({
      ...prev,
      homeStock: rollover.homeStock,
      homeIngredients: rollover.homeIngredients,
    }));
    setCheckedKeys([]);
    setBoughtOverrides({});
  };

  const handleGenerate = async () => {
    if (generatingRef.current) return;
    generatingRef.current = true;
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    setGenerating(true);

    let effectiveProfile = profile;
    if (checkedKeys.length > 0) {
      const rollover = computeRolloverHomeStock(plan, profile, shopSummary, checkedKeys);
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
      setBoughtOverrides({});
    }

    try {
      const nextPlan = await requestMealPlan(effectiveProfile, deals, nextSeed);
      setPlan(nextPlan);
      setPage('plan');
    } finally {
      generatingRef.current = false;
      setGenerating(false);
    }
  };

  const handleSwapMeal = (dayNum: number, slot: MealSlot) => {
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

  const handleAddDeals = (newDeals: Deal[]) => {
    setDeals((prev) => {
      const merged = new Map<string, Deal>();
      for (const d of newDeals) merged.set(d.id, d);
      for (const d of prev) {
        if (!merged.has(d.id)) merged.set(d.id, d);
      }
      return Array.from(merged.values());
    });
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
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'never'}>
      <div className="min-h-dvh text-[var(--text-main)] md:grid md:grid-cols-[248px_1fr]">
        {/* Mobilní Liquid Glass hlavička */}
        <header className="glass-bar sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-3 py-2.5 md:hidden">
          <button
            type="button"
            onClick={() => setPage('plan')}
            className="flex shrink-0 items-center gap-2 text-left"
          >
            <BrandMark size="sm" />
            <span className="text-[15px] font-semibold tracking-tight text-[var(--text-main)]">Šetřílek</span>
          </button>

          <div className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setPage('shopping')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] pl-2.5 pr-1 py-1 text-[11px] font-semibold text-[var(--text-main)] transition active:scale-95 tabular-nums whitespace-nowrap"
              title="Přejít na nákupní seznam"
            >
              <span>
                Nákup <AnimatedNumber value={shopSummary.total} duration={0.25} format={(v) => czk(v)} />
              </span>
              {shopSummary.savings > 0 && (
                <span className="rounded-full bg-[var(--brand-600)] px-2 py-0.5 text-[11px] font-semibold text-white">
                  Úspora <AnimatedNumber value={shopSummary.savings} duration={0.25} format={(v) => czk(v)} />
                </span>
              )}
            </button>
            <ThemeQuickToggle resolvedTheme={resolvedTheme} onToggle={toggleComfort} />
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              aria-label="Přegenerovat jídelníček"
              title="Přegenerovat jídelníček"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-main)] transition hover:opacity-85 active:scale-95 disabled:opacity-50"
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

        {/* Hlavní obsah se směrovým GPU přechodem */}
        <main className="mx-auto w-full min-w-0 max-w-6xl overflow-x-clip p-4 pb-28 sm:p-6 sm:pb-28 md:p-8 md:pb-10">
          <motion.div
            key={page}
            initial={{ opacity: 0, x: navDir * 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
          >
              {page === 'plan' && (
                <PlanView
                  plan={plan}
                  profile={profile}
                  onRegenerate={handleGenerate}
                  onSwapMeal={handleSwapMeal}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleHide={handleToggleHideRecipe}
                  onProfile={updateProfile}
                  onResetFilters={handleResetFilters}
                  onNavigateShopping={() => setPage('shopping')}
                  onNavigateProfile={() => setPage('profile')}
                  shopSummary={shopSummary}
                  hidePantryStaples={hidePantryStaples}
                  boughtOverrides={boughtOverrides}
                  generating={generating}
                />
              )}
              {page === 'recipes' && (
                <RecipesView
                  profile={profile}
                  deals={deals}
                  onProfile={updateProfile}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleHide={handleToggleHideRecipe}
                  onAddCustomRecipe={handleAddCustomRecipe}
                  onRemoveCustomRecipe={handleRemoveCustomRecipe}
                  onNavigatePlan={() => setPage('plan')}
                />
              )}
              {page === 'shopping' && (
                <ShoppingView
                  plan={plan}
                  persons={profile.persons}
                  checkedKeys={checkedKeys}
                  onToggleKey={handleToggleShoppingKey}
                  hidePantryStaples={hidePantryStaples}
                  onTogglePantryStaples={setHidePantryStaples}
                  homeIngredients={profile.homeIngredients ?? []}
                  homeStock={profile.homeStock ?? {}}
                  boughtOverrides={boughtOverrides}
                  onSetBoughtOverride={handleSetBoughtOverride}
                  onApplyLeftoversAndNextPlan={() => void handleGenerate()}
                  onApplyLeftoversOnly={handleApplyPendingLeftovers}
                  onOpenProfile={() => setPage('profile')}
                />
              )}
              {page === 'deals' && (
                <DealsView
                  deals={deals}
                  profile={profile}
                  onProfile={updateProfile}
                  onAddDeals={handleAddDeals}
                  onRemoveDeal={handleRemoveDeal}
                  onResetDeals={resetDeals}
                />
              )}
              {page === 'profile' && (
                <ProfileView
                  profile={profile}
                  deals={deals}
                  onProfile={updateProfile}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleHide={handleToggleHideRecipe}
                  onAddCustomRecipe={handleAddCustomRecipe}
                  onRemoveCustomRecipe={handleRemoveCustomRecipe}
                  onNavigateRecipes={() => setPage('recipes')}
                  onGenerate={handleGenerate}
                  themeMode={themeMode}
                  onThemeMode={setThemeMode}
                  reduceMotion={reduceMotion}
                  onReduceMotion={setReduceMotion}
                  pendingLeftovers={pendingLeftovers}
                  onApplyPendingLeftovers={handleApplyPendingLeftovers}
                  generating={generating}
                />
              )}
            </motion.div>
        </main>

        {/* Mobilní plovoucí tmavá kapsle spodní navigace bez layoutId měření */}
        <nav
          aria-label="Mobilní navigace"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 overflow-x-clip px-3 pb-safe md:hidden"
        >
          <div className="dock-capsule pointer-events-auto mx-auto mb-3 grid max-w-md grid-cols-5 overflow-hidden rounded-full p-1.5">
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
                    'relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[11px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.94]',
                    active ? 'bg-[var(--dock-pill)] text-white shadow-sm' : 'text-white/65 hover:text-white',
                  )}
                >
                  <span className="relative flex items-center justify-center">
                    <Icon
                      className={cx('h-4 w-4 transition-transform duration-150', active && 'scale-110')}
                      aria-hidden="true"
                    />
                    {badge !== null && (
                      <span
                        className={cx(
                          'absolute -top-1.5 -right-3 rounded-full px-1.5 py-px text-[11px] font-semibold leading-none tabular-nums',
                          active ? 'bg-white text-[var(--hero-pill-bg)]' : 'bg-[var(--badge-alert)] text-white',
                        )}
                      >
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
