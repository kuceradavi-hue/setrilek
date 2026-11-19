import { ChevronRight, Clock, RotateCcw, Tag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { PlannedMeal } from '../types';
import { czk, num } from '../lib/format';
import { haptic } from '../lib/motion';
import { DishMedallion } from './DishMedallion';
import { FavoriteHeart } from './FavoriteHeart';
import { RecipeModal } from './RecipeModal';

export function MealCard({
  meal,
  dayNum: _dayNum,
  persons,
  isFavorite,
  onToggleFavorite,
  isHidden,
  onToggleHide,
  onSwap,
}: {
  meal: PlannedMeal;
  dayNum?: number;
  persons: number;
  isFavorite?: boolean;
  onToggleFavorite?: (recipeId: string) => void;
  isHidden?: boolean;
  onToggleHide?: (recipeId: string) => void;
  onSwap?: () => void;
}) {
  const [showRecipeModal, setShowRecipeModal] = useState(false);
  const [swapSpin, setSwapSpin] = useState(0);
  const n = meal.nutrition;
  const fav = isFavorite ?? meal.isFavorite ?? false;

  const portionSavings = meal.ingredients.reduce((acc, i) => {
    if (i.deal && i.deal.originalPrice && i.deal.originalPrice > i.deal.price) {
      const diffPerGram = (i.deal.originalPrice - i.deal.price) / i.deal.packGrams;
      return acc + diffPerGram * i.grams;
    }
    return acc;
  }, 0);

  const roundedSavings = Math.round(portionSavings);
  const regularPortionCost =
    roundedSavings >= 1 && Math.round(meal.cost + portionSavings) > Math.round(meal.cost)
      ? meal.cost + portionSavings
      : null;
  const dealIngredients = meal.ingredients.filter((i) => i.deal);
  const bestDealStore = dealIngredients[0]?.deal?.store;
  const dealNamesPreview = dealIngredients
    .slice(0, 2)
    .map((i) => i.name)
    .join(', ');

  const handleSwapClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    haptic(8);
    setSwapSpin((s) => s - 360);
    onSwap?.();
  };

  return (
    <>
      <article
        onClick={() => setShowRecipeModal(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setShowRecipeModal(true);
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={`${meal.name}, ${meal.slotLabel}, ${num(n.kcal)} kcal, ${czk(meal.cost)}. Otevřít recept`}
        className="card card-interactive group flex w-full cursor-pointer flex-col justify-between p-4 sm:p-5 text-left outline-none"
      >
        <div>
          {/* Horní řádek ve stylu Mealime: medailon, čistý typ jídla/čas, případný Meal prep odznak a srdíčko */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <DishMedallion name={meal.name} slot={meal.slot} size="md" />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-medium text-[var(--text-muted)] tabular-nums">
                  <span className="font-semibold text-[var(--text-main)]">{meal.slotLabel}</span>
                  <span className="opacity-45" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[var(--text-faint)]" aria-hidden="true" />
                    {meal.prepMinutes} min
                  </span>
                </div>
                {(meal.isCookOnceChild || (meal.mealPrepBatchSize && meal.mealPrepBatchSize > 1)) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {meal.isCookOnceChild && (
                      <span className="inline-flex items-center rounded-full bg-[var(--brand-50)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-700)] ring-1 ring-inset ring-[var(--brand-200)]">
                        2. porce
                      </span>
                    )}
                    {meal.mealPrepBatchSize && meal.mealPrepBatchSize > 1 && (
                      <span
                        className={
                          meal.mealPrepDayIndex === 1
                            ? 'inline-flex items-center rounded-full bg-[var(--brand-600)] px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums'
                            : 'inline-flex items-center rounded-full bg-[var(--brand-50)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-700)] ring-1 ring-inset ring-[var(--brand-200)] tabular-nums'
                        }
                      >
                        {meal.mealPrepDayIndex === 1
                          ? `Meal prep · ${meal.mealPrepBatchSize} ${meal.mealPrepBatchSize < 5 ? 'porce' : 'porcí'}`
                          : `Krabička ${meal.mealPrepStartDayName ?? ''} (${meal.mealPrepDayIndex}/${meal.mealPrepBatchSize})`}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {onToggleFavorite && (
              <FavoriteHeart
                active={fav}
                onToggle={() => onToggleFavorite(meal.recipeId)}
                className="h-10 w-10 shrink-0"
                label={{ on: 'Odebrat z oblíbených jídel', off: 'Přidat do oblíbených jídel' }}
              />
            )}
          </div>

          {/* Název jídla – čistá hlavní dominanta */}
          <h3 className="mt-3.5 text-[17px] font-bold leading-[1.3] tracking-[-0.012em] text-[var(--text-main)] line-clamp-2 md:min-h-[2.75rem]">
            {meal.name}
          </h3>

          {/* Čitelný přehled kalorií a bílkovin bez šumu */}
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)] tabular-nums">
            <span className="font-semibold text-[var(--text-main)]">{num(n.kcal)} kcal</span>
            <span className="opacity-45" aria-hidden="true">·</span>
            <span className="font-semibold text-[var(--text-main)]">{num(n.protein)} g bílkovin</span>
            <span className="opacity-45" aria-hidden="true">·</span>
            <span className="text-[var(--text-faint)]">
              S {num(n.carbs)} g · T {num(n.fat)} g
            </span>
          </p>

          {/* Diskrétní řádek akčních surovin v letáku */}
          {dealIngredients.length > 0 && (
            <p className="mt-2 flex items-center gap-1.5 truncate text-xs text-[var(--text-muted)]">
              <Tag className="h-3.5 w-3.5 shrink-0 text-[var(--brand-700)]" aria-hidden="true" />
              <span className="truncate">
                <span className="font-semibold text-[var(--brand-700)]">
                  {bestDealStore ? `${bestDealStore}:` : 'V akci:'}
                </span>{' '}
                {dealNamesPreview}
                {dealIngredients.length > 2 ? ` +${dealIngredients.length - 2}` : ''}
              </span>
            </p>
          )}
        </div>

        {/* Patička ve stylu Rohlík/Wise: reálná cena porce vs. úspora + rychlá výměna */}
        <footer className="mt-4 flex items-center justify-between gap-2.5 border-t border-[var(--border-hairline)] pt-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 tabular-nums">
              <strong className="text-[17px] font-bold tracking-[-0.01em] text-[var(--text-main)]">
                {czk(meal.cost)}
              </strong>
              {regularPortionCost !== null && (
                <span className="text-xs font-medium text-[var(--text-faint)] line-through">
                  {czk(regularPortionCost)}
                </span>
              )}
              <span className="text-xs text-[var(--text-muted)]">/ porce</span>
            </div>
            {roundedSavings >= 1 && (
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--accent-mint-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-mint-fg)] tabular-nums">
                Ušetříš {roundedSavings} Kč
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onSwap && (
              <button
                type="button"
                onClick={handleSwapClick}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition-[transform,opacity] duration-150 hover:opacity-85 active:scale-95"
                title="Vyměnit toto jídlo za jinou variantu ze slev"
              >
                <motion.span
                  animate={{ rotate: swapSpin }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="inline-flex"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                </motion.span>
                <span>Vyměnit</span>
              </button>
            )}
            <span
              aria-hidden="true"
              className="grid h-10 w-10 place-items-center rounded-full bg-[var(--brand-50)] text-[var(--brand-700)] transition group-hover:translate-x-0.5"
            >
              <ChevronRight className="h-4 w-4" />
            </span>
          </div>
        </footer>
      </article>

      <AnimatePresence>
        {showRecipeModal && (
          <RecipeModal
            meal={meal}
            persons={persons}
            isFavorite={fav}
            isHidden={isHidden}
            onToggleFavorite={onToggleFavorite}
            onToggleHide={onToggleHide}
            onClose={() => setShowRecipeModal(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
