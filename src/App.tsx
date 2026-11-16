import { RotateCcw } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { SEED_DEALS } from './data/seedDeals';
import type { Deal, MealPlan, MealSlot, Recipe, UserProfile } from './types';
import { BrandMark } from './components/DishMedallion';
import { NAV_ITEMS, Sidebar, type Page } from './components/Sidebar';
import { ThemeQuickToggle } from './components/ThemeSwitch';
import { DealsView, PlanView, ProfileView, RecipesView, ShoppingView } from './components/Views';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useTheme } from './hooks/useTheme';
import { cx, czk } from './lib/format';
import { haptic, springBouncy } from './lib/motion';
import { requestMealPlan } from './lib/llm/client';
import { generateMealPlan, swapMeal } from './lib/planner';
import { ALL_STORES, DEFAULT_PROFILE } from './lib/presets';
import { buildShoppingList } from './lib/shopping';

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
  const { mode: themeMode, setMode: setThemeMode, resolvedTheme, systemTheme, toggleComfort } = useTheme();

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
  const [hidePantryStaples, setHidePantryStaples] = useLocalStorage<boolean>('setrilek:hide_pantry:v8', false);

  const [seed, setSeed] = useState<number>(() => 101);
  const [plan, setPlan] = useLocalStorage<MealPlan>(
    'setrilek:plan:v9',
    generateMealPlan(DEFAULT_PROFILE, SEED_DEALS, { seed: 101 }),
  );
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    setPlan(generateMealPlan(profile, deals, { seed }));
  }, [profile, deals, seed]);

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

  const handleGenerate = async () => {
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    setGenerating(true);
    try {
      const nextPlan = await requestMealPlan(profile, deals, nextSeed);
      setPlan(nextPlan);
      setPage('plan');
    } finally {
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
    setDeals((prev) => [...newDeals, ...prev]);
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

  const shopSummary = useMemo(
    () =>
      buildShoppingList(plan, profile.persons, {
        hidePantryStaples,
        homeIngredients: profile.homeIngredients,
        homeStock: profile.homeStock,
      }),
    [plan, profile.persons, hidePantryStaples, profile.homeIngredients, profile.homeStock],
  );

  const remainingShoppingCount = useMemo(
    () => shopSummary.items.filter((i) => !checkedKeys.includes(i.key)).length,
    [shopSummary.items, checkedKeys],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh text-[var(--text-main)] md:grid md:grid-cols-[248px_1fr]">
        {/* Mobilní Liquid Glass hlavička */}
        <header className="glass-bar sticky top-0 z-30 flex items-center justify-between border-b px-4 py-2.5 md:hidden">
          <button
            type="button"
            onClick={() => setPage('plan')}
            className="flex items-center gap-2.5 text-left"
          >
            <BrandMark size="sm" />
            <span className="text-[15px] font-bold tracking-tight text-[var(--text-main)]">Šetřílek</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage('shopping')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--brand-50)] px-3 py-1 text-xs font-semibold text-[var(--brand-700)] transition active:scale-95 tabular-nums"
              title="Přejít na nákupní seznam"
            >
              <span>{czk(shopSummary.total)}</span>
              {shopSummary.savings > 0 && (
                <>
                  <span className="opacity-40">·</span>
                  <span>−{czk(shopSummary.savings)}</span>
                </>
              )}
            </button>
            <ThemeQuickToggle resolvedTheme={resolvedTheme} onToggle={toggleComfort} />
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              aria-label="Přegenerovat jídelníček"
              title="Přegenerovat jídelníček"
              className="grid h-9 w-9 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-main)] transition hover:opacity-85 active:scale-95 disabled:opacity-50"
            >
              <RotateCcw className={cx('h-4 w-4', generating && 'animate-spin')} />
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

        {/* Hlavní obsah se směrovým přechodem podle pořadí tabů */}
        <main className="mx-auto w-full min-w-0 max-w-6xl p-4 pb-28 sm:p-6 sm:pb-28 md:p-8 md:pb-10">
          <AnimatePresence mode="wait" initial={false} custom={navDir}>
            <motion.div
              key={page}
              custom={navDir}
              variants={{
                enter: (dir: number) => ({ opacity: 0, x: dir * 18, y: 6, scale: 0.992 }),
                center: { opacity: 1, x: 0, y: 0, scale: 1 },
                exit: (dir: number) => ({ opacity: 0, x: dir * -14, y: -4, scale: 0.992 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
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
                  systemTheme={systemTheme}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobilní plovoucí tmavá kapsle spodní navigace */}
        <nav
          aria-label="Mobilní navigace"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-safe md:hidden"
        >
          <div className="dock-capsule pointer-events-auto mx-auto mb-3 grid max-w-md grid-cols-5 rounded-full p-1.5">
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
                    'relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[10px] font-semibold transition-colors active:scale-95',
                    active ? 'text-white' : 'text-white/65 hover:text-white',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#3D7B5A] shadow-sm"
                    />
                  )}
                  <motion.span
                    className="relative z-10 flex items-center justify-center"
                    animate={
                      active
                        ? { scale: [1, 1.24, 0.94, 1], y: [0, -2.5, 0], rotate: [0, -8, 4, 0] }
                        : { scale: 1, y: 0, rotate: 0 }
                    }
                    transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    {badge !== null && (
                      <motion.span
                        key={badge}
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={springBouncy}
                        className={cx(
                          'absolute -top-1.5 -right-2.5 rounded-full px-1.5 py-px text-[9px] font-bold leading-tight tabular-nums',
                          active ? 'bg-white text-[#25573D]' : 'bg-[#EA580C] text-white',
                        )}
                      >
                        {badge}
                      </motion.span>
                    )}
                  </motion.span>
                  <span className={cx('relative z-10 truncate', active && 'font-bold')}>{shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </MotionConfig>
  );
}
