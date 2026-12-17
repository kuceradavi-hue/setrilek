import { ChevronRight, Clock, Pin, RotateCcw, Tag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { PlannedMeal } from '../types';
import { cx, czk, num } from '../lib/format';
import { haptic, springInterruptible, springSnappy, useAppReducedMotion } from '../lib/motion';
import { DishMedallion } from './DishMedallion';
import { FavoriteHeart } from './FavoriteHeart';
import { RecipeModal } from './RecipeModal';

export function MealCard({
  meal,
  dayNum: _dayNum,
  persons,
  isFavorite,
  onToggleFavorite,
  isPinned,
  onTogglePin,
  isHidden,
  onToggleHide,
  onSwap,
}: {
  meal: PlannedMeal;
  dayNum?: number;
  persons: number;
  isFavorite?: boolean;
  onToggleFavorite?: (recipeId: string) => void;
  isPinned?: boolean;
  onTogglePin?: () => void;
  isHidden?: boolean;
  onToggleHide?: (recipeId: string) => void;
  onSwap?: () => void;
}) {
  const [showRecipeModal, setShowRecipeModal] = useState(false);
  const [swapSpin, setSwapSpin] = useState(0);
  const [swapCount, setSwapCount] = useState(0);
  const reduced = useAppReducedMotion();
  const n = meal.nutrition;
  const fav = isFavorite ?? meal.isFavorite ?? false;

  const portionSavings = meal.ingredients.reduce((acc, i) => {
    if (i.deal && i.deal.originalPrice && i.deal.originalPrice > i.deal.price) {
      const diffPerGram = (i.deal.originalPrice - i.deal.price) / i.deal.packGrams;
      return acc + diffPerGram * i.grams;
    }
    return acc;
  }, 0);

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
    setSwapCount((c) => c + 1);
    onSwap?.();
  };

  return (
    <>
      <article className="card card-interactive group relative flex w-full flex-col justify-between p-4 sm:p-5 text-left">
        <button
          type="button"
          onClick={() => setShowRecipeModal(true)}
          aria-label={`${meal.name}, ${meal.slotLabel}, ${num(n.kcal)} kcal, ${czk(meal.cost)}. Otevřít recept`}
          className="absolute inset-0 z-0 cursor-pointer rounded-[26px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-500)]"
        />
          <div className="pointer-events-none relative z-10">
            {/* Horní řádek: zaoblená ikona jídla + slot/čas + oblíbené */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <DishMedallion name={meal.name} slot={meal.slot} size="md" />
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    <span className="whitespace-nowrap text-[var(--text-main)]">{meal.slotLabel}</span>
                    <span className="opacity-45" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {meal.prepMinutes} min
                    </span>
                  </span>
                  {meal.isCookOnceChild && (
                    <span className="rounded-full bg-[var(--brand-50)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-700)]">
                      2. porce
                    </span>
                  )}
                  {meal.mealPrepBatchSize === 1 && (
                    <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                      Čerstvé · 1 porce
                    </span>
                  )}
                  {meal.mealPrepBatchSize && meal.mealPrepBatchSize > 1 && (
                    <span
                      className={
                        meal.mealPrepDayIndex === 1
                          ? 'rounded-full bg-[var(--brand-600)] px-2.5 py-1 text-[11px] font-semibold text-white tabular-nums'
                          : 'rounded-full bg-[var(--brand-50)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-700)] tabular-nums'
                      }
                    >
                      {meal.mealPrepDayIndex === 1
                        ? `Várka · ${meal.mealPrepBatchSize} ${meal.mealPrepBatchSize < 5 ? 'porce' : 'porcí'}`
                        : `Krabička ${meal.mealPrepStartDayName ?? ''} (${meal.mealPrepDayIndex}/${meal.mealPrepBatchSize})`}
                    </span>
                  )}
                </div>
              </div>

              {(onTogglePin || onToggleFavorite) && (
                <div className="pointer-events-auto relative z-20 flex shrink-0 items-center gap-1">
                  {onTogglePin && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        haptic(8);
                        onTogglePin();
                      }}
                      aria-pressed={Boolean(isPinned)}
                      aria-label={
                        isPinned
                          ? `Odepnout stálici pro ${meal.slotLabel}`
                          : `Zamknout jako stálou volbu pro ${meal.slotLabel} na celý týden`
                      }
                      title={
                        isPinned
                          ? 'Stálice zamknuta pro celý týden (klepnutím odepneš)'
                          : `Zamknout jako stálou volbu pro ${meal.slotLabel} na celý týden`
                      }
                      className={cx(
                        'inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-full transition-[background-color,color,transform] duration-150 active:scale-90',
                        isPinned
                          ? 'bg-[var(--gold-soft)] px-2.5 text-[11px] font-bold text-[var(--gold-text)]'
                          : 'w-9 bg-[var(--bg-subtle)] text-[var(--text-faint)] hover:text-[var(--gold-text)]',
                      )}
                    >
                      <Pin className={cx('h-3.5 w-3.5 shrink-0', isPinned && 'fill-current')} aria-hidden="true" />
                      {isPinned && <span className="whitespace-nowrap">Stálice</span>}
                    </button>
                  )}
                  {onToggleFavorite && (
                    <FavoriteHeart
                      active={fav}
                      onToggle={() => onToggleFavorite(meal.recipeId)}
                      className="h-9 w-9"
                      label={{ on: 'Odebrat z oblíbených jídel', off: 'Přidat do oblíbených jídel' }}
                    />
                  )}
                </div>
              )}
            </div>

            {/* Název pokrmu + jemné dosednutí a follow-through štítku slevy po výměně */}
            <motion.div
              key={swapCount > 0 ? `${meal.recipeId}-${swapCount}` : 'static'}
              initial={swapCount > 0 && !reduced ? { opacity: 0.4, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={springInterruptible}
            >
              <h3 className="font-display mt-3 text-[17px] font-bold leading-snug text-[var(--text-main)] line-clamp-2 md:min-h-[2.75rem]">
                {meal.name}
              </h3>

              {/* Hlavní vizuální akcent: sleva a akční suroviny */}
              {dealIngredients.length > 0 && (
                <motion.div
                  initial={swapCount > 0 && !reduced ? { opacity: 0, scale: 0.94 } : false}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ ...springSnappy, delay: swapCount > 0 && !reduced ? 0.04 : 0 }}
                  className="mt-2.5 flex flex-wrap items-center gap-1.5"
                >
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-soft)] px-2.5 py-1 text-xs font-bold text-[var(--gold-text)] tabular-nums">
                    <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {portionSavings >= 1
                      ? `−${Math.round(portionSavings)} Kč${bestDealStore ? ` · ${bestDealStore}` : ''}`
                      : `V akci${bestDealStore ? ` · ${bestDealStore}` : ''}`}
                  </span>
                  <span className="min-w-0 truncate text-xs font-medium text-[var(--text-faint)]">
                    {dealNamesPreview}
                    {dealIngredients.length > 2 ? ` +${dealIngredients.length - 2}` : ''}
                  </span>
                </motion.div>
              )}

              {/* Sekundární klidný řádek: kalorie a makroživiny */}
              <p className="mt-2 text-xs font-normal text-[var(--text-muted)] tabular-nums">
                {num(n.kcal)} kcal · {num(n.protein)} g bílkovin · S {num(n.carbs)} g · T {num(n.fat)} g
              </p>
            </motion.div>
          </div>

          {/* Zaoblená patička: cena + vyměnit + detail */}
          <footer className="pointer-events-none relative z-10 mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
            <div className="text-sm text-[var(--text-muted)]">
              <strong className="font-display text-base font-bold text-[var(--text-main)] tabular-nums">
                {czk(meal.cost)}
              </strong>
              <span className="ml-1 text-xs">/ porce</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onSwap && (
                <button
                  type="button"
                  onClick={handleSwapClick}
                  className="pointer-events-auto relative z-20 inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition-[transform,opacity] duration-150 hover:opacity-85 active:scale-95"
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
                className="grid h-9 w-9 place-items-center rounded-full bg-[var(--brand-50)] text-[var(--brand-700)] transition group-hover:translate-x-0.5"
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
