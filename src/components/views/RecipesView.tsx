import {
  Apple,
  BookOpen,
  ChevronRight,
  Clock,
  Coffee,
  Flame,
  Heart,
  RotateCcw,
  Search,
  Tag,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { INGREDIENTS } from '../../data/ingredients';
import { NUTRITION_DB } from '../../data/nutritionDb';
import { RECIPES } from '../../data/recipes';
import type { Deal, PlannedMeal, Recipe, UserProfile } from '../../types';
import { cx, num } from '../../lib/format';
import { haptic, staggerDelay } from '../../lib/motion';
import { buildDealIndex, recipeNutrition, recipeToPlannedMeal, saleCoverage } from '../../lib/planner';
import { DishMedallion } from '../DishMedallion';
import { FavoriteHeart } from '../FavoriteHeart';
import { RecipeModal } from '../RecipeModal';

const TYPE_LABELS: Record<'breakfast' | 'main' | 'snack', string> = {
  breakfast: 'Snídaně',
  main: 'Hlavní jídlo',
  snack: 'Svačina',
};

export function RecipesView({
  profile,
  deals,
  onProfile,
  onToggleFavorite,
  onToggleHide,
  onNavigatePlan,
}: {
  profile: UserProfile;
  deals: Deal[];
  onProfile: (patch: Partial<UserProfile>) => void;
  onToggleFavorite?: (recipeId: string) => void;
  onToggleHide?: (recipeId: string) => void;
  onAddCustomRecipe?: (recipe: Recipe) => void;
  onRemoveCustomRecipe?: (recipeId: string) => void;
  onNavigatePlan?: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'breakfast' | 'main' | 'snack' | 'favorites' | 'deleted'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'custom' | 'kucharka' | 'curated' | 'base'>('all');
  const [onlySale, setOnlySale] = useState(false);
  const [selectedMealModal, setSelectedMealModal] = useState<PlannedMeal | null>(null);

  const dealIndex = useMemo(() => {
    const allowed =
      profile.stores && profile.stores.length > 0 ? deals.filter((d) => profile.stores.includes(d.store)) : deals;
    return buildDealIndex(allowed);
  }, [deals, profile.stores]);

  const allCatalog = useMemo(() => [...(profile.customRecipes ?? []), ...RECIPES], [profile.customRecipes]);
  const favSet = useMemo(() => new Set(profile.favoriteRecipeIds ?? []), [profile.favoriteRecipeIds]);
  const hiddenSet = useMemo(() => new Set(profile.hiddenRecipeIds ?? []), [profile.hiddenRecipeIds]);

  const counts = useMemo(() => {
    const active = allCatalog.filter((r) => !hiddenSet.has(r.id));
    return {
      all: active.length,
      breakfast: active.filter((r) => r.type === 'breakfast').length,
      main: active.filter((r) => r.type === 'main').length,
      snack: active.filter((r) => r.type === 'snack').length,
      favorites: active.filter((r) => favSet.has(r.id) || r.isCustom).length,
      deleted: hiddenSet.size,
    };
  }, [allCatalog, hiddenSet, favSet]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCatalog.filter((r) => {
      const isHidden = hiddenSet.has(r.id);
      if (activeTab === 'deleted') {
        if (!isHidden) return false;
      } else {
        if (isHidden) return false;
        if (activeTab === 'favorites' && !favSet.has(r.id) && !r.isCustom) return false;
        if (activeTab !== 'all' && activeTab !== 'favorites' && r.type !== activeTab) return false;
      }

      if (sourceFilter === 'custom' && !r.isCustom) return false;
      if (sourceFilter === 'kucharka' && !r.id.startsWith('kucharka-')) return false;
      if (sourceFilter === 'curated' && !r.id.startsWith('custom-fit-')) return false;
      if (sourceFilter === 'base' && (r.isCustom || r.id.startsWith('kucharka-') || r.id.startsWith('custom-fit-'))) return false;

      if (onlySale) {
        const cov = saleCoverage(r, dealIndex);
        if (cov <= 0.1) return false;
      }

      if (q) {
        const matchName = r.name.toLowerCase().includes(q);
        const matchIng = r.ingredients.some((i) => {
          const item = NUTRITION_DB[i.key] ?? INGREDIENTS[i.key];
          return item && item.name.toLowerCase().includes(q);
        });
        if (!matchName && !matchIng) return false;
      }

      return true;
    });
  }, [allCatalog, activeTab, sourceFilter, onlySale, searchQuery, hiddenSet, favSet, dealIndex]);

  const handleToggleHideRecipe = (id: string) => {
    if (onToggleHide) {
      onToggleHide(id);
    } else {
      const cur = profile.hiddenRecipeIds ?? [];
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      onProfile({ hiddenRecipeIds: next });
    }
  };

  const handleToggleFav = (id: string) => {
    if (onToggleFavorite) {
      onToggleFavorite(id);
    } else {
      const cur = profile.favoriteRecipeIds ?? [];
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      onProfile({ favoriteRecipeIds: next });
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-main)] sm:text-2xl">
            Databáze receptů
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)] sm:text-sm">
            Knihovna <strong className="tabular-nums text-[var(--text-main)]">{allCatalog.length}</strong> receptů · oblíbená jídla i vyřazení z plánu
          </p>
        </div>

        {onNavigatePlan && (
          <button
            type="button"
            onClick={onNavigatePlan}
            className="btn-primary h-10 min-h-[40px] px-5 text-xs shrink-0"
          >
            Zpět na Jídelníček
          </button>
        )}
      </header>

      {/* Zaoblený ovládací panel bez fotek */}
      <section className="card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Hledat recept nebo surovinu…"
              className="input rounded-full pl-10 pr-9 text-xs sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Vymazat hledání"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)] hover:text-[var(--text-main)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Zdroj receptů"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as typeof sourceFilter)}
              className="input w-auto rounded-full px-4 py-2 text-xs font-semibold"
            >
              <option value="all">Všechny zdroje ({allCatalog.length})</option>
              <option value="kucharka">Kuchařka (43)</option>
              <option value="curated">Fitness výběr (21)</option>
              <option value="base">Základní nabídka (37)</option>
              {profile.customRecipes && profile.customRecipes.length > 0 && (
                <option value="custom">Moje vlastní ({profile.customRecipes.length})</option>
              )}
            </select>

            <button
              type="button"
              onClick={() => setOnlySale((v) => !v)}
              aria-pressed={onlySale}
              className={cx(
                'inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition active:scale-95',
                onlySale
                  ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]',
              )}
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Jen v akci</span>
            </button>
          </div>
        </div>

        {/* Čisté zaoblené pastelové pilulky kategorií s plynulým indikátorem */}
        <div className="flex items-center gap-2 overflow-x-auto border-t border-[var(--border-hairline)] pt-3.5 pb-0.5 no-scrollbar">
          {(
            [
              { tab: 'all', label: 'Vše', count: counts.all, Icon: BookOpen, tint: 'var(--brand-50)', fg: 'var(--brand-700)' },
              { tab: 'breakfast', label: 'Snídaně', count: counts.breakfast, Icon: Coffee, tint: 'var(--accent-amber-bg)', fg: 'var(--accent-amber-fg)' },
              { tab: 'main', label: 'Hlavní', count: counts.main, Icon: Utensils, tint: 'var(--accent-mint-bg)', fg: 'var(--accent-mint-fg)' },
              { tab: 'snack', label: 'Svačiny', count: counts.snack, Icon: Apple, tint: 'var(--accent-coral-bg)', fg: 'var(--accent-coral-fg)' },
              { tab: 'favorites', label: 'Oblíbené', count: counts.favorites, Icon: Heart, tint: 'var(--accent-rose-bg)', fg: 'var(--accent-rose-fg)' },
              { tab: 'deleted', label: 'Skryté', count: counts.deleted, Icon: Trash2, tint: 'var(--bg-subtle)', fg: 'var(--text-muted)' },
            ] as const
          ).map(({ tab, label, count, Icon, tint, fg }) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                style={!active ? { backgroundColor: tint } : undefined}
                className={cx(
                  'relative inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-95',
                  active ? 'text-white shadow-xs' : 'text-[var(--text-main)] hover:opacity-90',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="recipes-cat-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--brand-600)]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <Icon
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: active ? '#ffffff' : fg }}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                  <span className={cx('tabular-nums opacity-75', active && 'text-white/90')}>({count})</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Grid čistých zaoblených karet receptů */}
      {filteredRecipes.length === 0 ? (
        <div className="card flex flex-col items-center p-10 text-center space-y-3">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-faint)]">
            <Search className="h-5 w-5" />
          </span>
          <h3 className="text-base font-bold text-[var(--text-main)]">Nenalezeny žádné recepty</h3>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
            {activeTab === 'deleted'
              ? 'V koši nemáte žádné vyřazené recepty.'
              : 'Zkuste změnit hledaný výraz nebo přepnout filtr kategorií.'}
          </p>
          {(searchQuery || activeTab !== 'all' || sourceFilter !== 'all' || onlySale) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveTab('all');
                setSourceFilter('all');
                setOnlySale(false);
              }}
              className="btn-soft text-xs"
            >
              Resetovat filtry
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRecipes.map((r, idx) => {
            const isFav = favSet.has(r.id) || !!r.isCustom;
            const isHidden = hiddenSet.has(r.id);
            const cov = Math.round(saleCoverage(r, dealIndex) * 100);
            const n = recipeNutrition(r);
            const sourceLabel = r.isCustom
              ? 'Vlastní'
              : r.id.startsWith('kucharka-')
                ? 'Kuchařka'
                : r.id.startsWith('custom-fit-')
                  ? 'Fitness'
                  : 'Základní';

            const ingNames = r.ingredients
              .map((i) => NUTRITION_DB[i.key]?.name ?? INGREDIENTS[i.key]?.name ?? i.key)
              .join(', ');

            const isSelected = selectedMealModal?.recipeId === r.id;

            return (
              <motion.article
                key={r.id}
                layout="position"
                layoutId={!isSelected && typeof window !== 'undefined' && window.innerWidth >= 768 ? `db-recipe-${r.id}` : undefined}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1], delay: staggerDelay(idx, 0.03, 9) }}
                onClick={() => {
                  haptic(6);
                  setSelectedMealModal(recipeToPlannedMeal(r, deals));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedMealModal(recipeToPlannedMeal(r, deals));
                  }
                }}
                role="button"
                tabIndex={0}
                className={cx(
                  'card card-interactive group flex cursor-pointer flex-col justify-between p-4.5 sm:p-5 text-left outline-none',
                  isHidden && 'opacity-70',
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <DishMedallion name={r.name} slot={r.type} size="md" />
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                        <span className="text-[var(--text-main)]">{TYPE_LABELS[r.type]}</span>
                        <span className="opacity-45">·</span>
                        <span className="inline-flex items-center gap-0.5">
                          <Clock className="h-3 w-3" /> {r.prepMinutes} min
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <FavoriteHeart
                        active={isFav}
                        onToggle={() => handleToggleFav(r.id)}
                        className="h-8 w-8"
                        iconClassName="h-3.5 w-3.5"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          haptic(6);
                          handleToggleHideRecipe(r.id);
                        }}
                        aria-label={isHidden ? 'Obnovit recept' : 'Vyřadit recept'}
                        className={cx(
                          'grid h-8 w-8 place-items-center rounded-full transition active:scale-90',
                          isHidden
                            ? 'bg-[var(--brand-600)] text-white'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-faint)] hover:bg-[var(--accent-rose-bg)] hover:text-[var(--accent-rose-fg)]',
                        )}
                      >
                        {isHidden ? <RotateCcw className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  <h3 className="mt-3 text-[15px] font-bold leading-snug text-[var(--text-main)] line-clamp-2">
                    {r.name}
                  </h3>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)] line-clamp-1">{ingNames}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-coral-bg)] px-2.5 py-0.5 text-[var(--accent-coral-fg)]">
                      <Flame className="h-3 w-3" aria-hidden="true" />
                      {num(n.kcal)} kcal
                    </span>
                    <span className="rounded-full bg-[var(--accent-rose-bg)] px-2 py-0.5 text-[var(--accent-rose-fg)]">
                      B {num(n.protein)} g
                    </span>
                    <span className="rounded-full bg-[var(--accent-mint-bg)] px-2 py-0.5 text-[var(--accent-mint-fg)]">
                      S {num(n.carbs)} g
                    </span>
                    <span className="rounded-full bg-[var(--accent-amber-bg)] px-2 py-0.5 text-[var(--accent-amber-fg)]">
                      T {num(n.fat)} g
                    </span>
                    {cov > 0 && (
                      <span className="rounded-full bg-[var(--brand-50)] px-2 py-0.5 text-[var(--brand-700)]">
                        {cov} % akce
                      </span>
                    )}
                  </div>
                </div>

                <footer className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    {sourceLabel} · {r.ingredients.length} surovin
                  </span>
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--brand-50)] px-3 text-[11px] font-bold text-[var(--brand-700)] transition group-hover:bg-[var(--brand-600)] group-hover:text-white"
                  >
                    <span>Recept</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </footer>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Modal s celým receptem s AnimatePresence a layoutId */}
      <AnimatePresence>
        {selectedMealModal && (
          <RecipeModal
            meal={selectedMealModal}
            persons={profile.persons}
            isFavorite={favSet.has(selectedMealModal.recipeId) || !!allCatalog.find((x) => x.id === selectedMealModal.recipeId)?.isCustom}
            isHidden={hiddenSet.has(selectedMealModal.recipeId)}
            layoutId={typeof window !== 'undefined' && window.innerWidth >= 768 ? `db-recipe-${selectedMealModal.recipeId}` : undefined}
            onToggleFavorite={handleToggleFav}
            onToggleHide={handleToggleHideRecipe}
            onClose={() => setSelectedMealModal(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
