import { ChevronRight, Clock, Flame, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { PlannedMeal } from '../types';
import { czk, num } from '../lib/format';
import { haptic, springSoft } from '../lib/motion';
import { DishMedallion } from './DishMedallion';
import { FavoriteHeart } from './FavoriteHeart';
import { RecipeModal } from './RecipeModal';

export function MealCard({
  meal,
  dayNum,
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

  const bestDealStore = meal.ingredients.find((i) => i.deal)?.deal?.store;
  const cardLayoutId = `meal-morph-${dayNum ?? 'db'}-${meal.slot}-${meal.recipeId}`;

  const handleSwapClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    haptic(8);
    setSwapSpin((s) => s - 360);
    onSwap?.();
  };

  return (
    <>
      {!showRecipeModal ? (
        <motion.article
          layoutId={cardLayoutId}
          transition={springSoft}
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
          className="card card-interactive group flex w-full cursor-pointer flex-col justify-between p-4.5 sm:p-5 text-left outline-none"
        >
          <div>
            {/* Horní řádek: zaoblená ikona jídla + slot/čas + oblíbené */}
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <DishMedallion name={meal.name} slot={meal.slot} size="md" />
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    <span className="uppercase tracking-wide text-[var(--text-main)]">{meal.slotLabel}</span>
                    <span className="opacity-45" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {meal.prepMinutes} min
                    </span>
                  </span>
                  {meal.isCookOnceChild && (
                    <span className="rounded-full bg-[var(--brand-50)] px-2.5 py-1 text-[10px] font-bold text-[var(--brand-700)]">
                      2. porce
                    </span>
                  )}
                </div>
              </div>

              {onToggleFavorite && (
                <FavoriteHeart
                  active={fav}
                  onToggle={() => onToggleFavorite(meal.recipeId)}
                  className="h-9 w-9"
                  label={{ on: 'Odebrat z oblíbených jídel', off: 'Přidat do oblíbených jídel' }}
                />
              )}
            </div>

            {/* Název pokrmu */}
            <h3 className="mt-3 text-[16px] font-bold leading-snug text-[var(--text-main)] line-clamp-2">
              {meal.name}
            </h3>

            {/* Pastelové štítky: kalorie, makra a sleva */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-coral-bg)] px-2.5 py-1 text-[var(--accent-coral-fg)]">
                <Flame className="h-3 w-3" aria-hidden="true" />
                {num(n.kcal)} kcal
              </span>
              <span className="rounded-full bg-[var(--accent-rose-bg)] px-2.5 py-1 text-[var(--accent-rose-fg)]">
                B {num(n.protein)} g
              </span>
              <span className="rounded-full bg-[var(--accent-mint-bg)] px-2.5 py-1 text-[var(--accent-mint-fg)]">
                S {num(n.carbs)} g
              </span>
              <span className="rounded-full bg-[var(--accent-amber-bg)] px-2.5 py-1 text-[var(--accent-amber-fg)]">
                T {num(n.fat)} g
              </span>
              {portionSavings >= 1 && (
                <span className="rounded-full bg-[var(--brand-50)] px-2.5 py-1 text-[var(--brand-700)]">
                  −{Math.round(portionSavings)} Kč{bestDealStore ? ` · ${bestDealStore}` : ''}
                </span>
              )}
            </div>
          </div>

          {/* Zaoblená patička: cena + vyměnit + detail */}
          <footer className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
            <div className="text-sm text-[var(--text-muted)]">
              <strong className="text-base font-extrabold text-[var(--text-main)] tabular-nums">
                {czk(meal.cost)}
              </strong>
              <span className="ml-1 text-xs">/ porce</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onSwap && (
                <button
                  type="button"
                  onClick={handleSwapClick}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:opacity-85"
                  title="Vyměnit toto jídlo za jinou variantu ze slev"
                >
                  <motion.span
                    animate={{ rotate: swapSpin }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                    className="inline-flex"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  </motion.span>
                  <span>Vyměnit</span>
                </button>
              )}
              <span
                aria-hidden="true"
                className="grid h-9 w-9 place-items-center rounded-full bg-[var(--brand-50)] text-[var(--brand-700)] transition group-hover:translate-x-0.5"
              >
                <ChevronRight className="h-4 w-4" />
              </span>
            </div>
          </footer>
        </motion.article>
      ) : (
        <div className="card w-full min-h-[210px] opacity-0 pointer-events-none" aria-hidden="true" />
      )}

      <AnimatePresence>
        {showRecipeModal && (
          <RecipeModal
            meal={meal}
            persons={persons}
            isFavorite={fav}
            isHidden={isHidden}
            layoutId={typeof window !== 'undefined' && window.innerWidth >= 768 ? cardLayoutId : undefined}
            onToggleFavorite={onToggleFavorite}
            onToggleHide={onToggleHide}
            onClose={() => setShowRecipeModal(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
