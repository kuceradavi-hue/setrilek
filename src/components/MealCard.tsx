import { ChevronRight, Clock, Pin, RotateCcw, Tag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { PlannedMeal } from '../types';
import { cx, czk, num } from '../lib/format';
import { haptic, springInterruptible, useAppReducedMotion } from '../lib/motion';
import { DishMedallion } from './DishMedallion';
import { FavoriteHeart } from './FavoriteHeart';
import { RecipeModal } from './RecipeModal';

export function MealCard({
  meal,
  featured = false,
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
  featured?: boolean;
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

  const originalPortionCost = portionSavings >= 1 ? Math.round(meal.cost + portionSavings) : null;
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

  const actionControls = (onTogglePin || onToggleFavorite) && (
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
              ? 'confirm-pulse bg-[var(--gold-soft)] px-2.5 text-[11px] font-bold text-[var(--gold-text)]'
              : featured
                ? 'w-9 bg-[var(--bg-card)]/90 text-[var(--text-faint)] ring-1 ring-[var(--border-hairline)] hover:text-[var(--gold-text)]'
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
          inactiveClassName={
            featured
              ? 'bg-[var(--bg-card)]/90 text-[var(--text-muted)] ring-1 ring-[var(--border-hairline)] hover:text-[var(--accent-rose-fg)]'
              : undefined
          }
          label={{ on: 'Odebrat z oblíbených jídel', off: 'Přidat do oblíbených jídel' }}
        />
      )}
    </div>
  );

  const mealPrepBadge = meal.isCookOnceChild ? (
    <span className="rounded-full bg-[var(--brand-50)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-700)]">
      2. porce
    </span>
  ) : meal.mealPrepBatchSize === 1 ? (
    <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
      Čerstvé · 1 porce
    </span>
  ) : meal.mealPrepBatchSize && meal.mealPrepBatchSize > 1 ? (
    <span
      className={
        meal.mealPrepDayIndex === 1
          ? 'rounded-full bg-[var(--brand-600)] px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums'
          : 'rounded-full bg-[var(--brand-50)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-700)] tabular-nums'
      }
    >
      {meal.mealPrepDayIndex === 1
        ? `Várka · ${meal.mealPrepBatchSize} ${meal.mealPrepBatchSize < 5 ? 'porce' : 'porcí'}`
        : `Krabička ${meal.mealPrepStartDayName ?? ''} (${meal.mealPrepDayIndex}/${meal.mealPrepBatchSize})`}
    </span>
  ) : null;

  return (
    <>
      {featured ? (
        /* Spotlight karta pro Oběd dne (velký kulatý talíř + zlatý štítek slevy) */
        <article className="card card-interactive group relative flex w-full flex-col overflow-hidden text-left">
          <button
            type="button"
            onClick={() => setShowRecipeModal(true)}
            aria-label={`${meal.name}, ${meal.slotLabel}, ${num(n.kcal)} kcal, ${czk(meal.cost)}. Otevřít recept`}
            className="absolute inset-0 z-0 cursor-pointer rounded-[26px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-500)]"
          />

          <div className="meal-spotlight-stage pointer-events-none relative z-10 flex min-h-[176px] items-center justify-center px-4 py-5 sm:min-h-[192px]">
            {/* Zlatý akční štítek vlevo nahoře */}
            <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5">
              {dealIngredients.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-[#fae08c] to-[#f2c451] px-2.5 py-1 text-[11px] font-bold text-[var(--gold-ink)] shadow-xs tabular-nums">
                  <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {portionSavings >= 1
                    ? `${bestDealStore ? `${bestDealStore} · ` : ''}−${Math.round(portionSavings)} Kč`
                    : `${bestDealStore ? `${bestDealStore} · ` : ''}V akci`}
                </span>
              )}
              {mealPrepBadge}
            </div>

            {/* Pin & Srdíčko vpravo nahoře */}
            <div className="absolute top-3 right-3 z-20">{actionControls}</div>

            {/* Velký kulatý talíř */}
            <motion.div
              key={swapCount > 0 ? `plate-${meal.recipeId}-${swapCount}` : 'plate-static'}
              initial={swapCount > 0 && !reduced ? { opacity: 0.4, scale: 0.92 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={springInterruptible}
            >
              <DishMedallion name={meal.name} slot={meal.slot} recipeId={meal.recipeId} size="hero" priority />
            </motion.div>

            {/* Štítek slotu + času vlevo dole */}
            <span className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-card)]/92 px-2.5 py-1 text-[11px] font-semibold text-[var(--text-main)] ring-1 ring-[var(--border-hairline)]">
              <span>{meal.slotLabel} dne</span>
              <span className="opacity-40" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                {meal.prepMinutes} min
              </span>
            </span>
          </div>

          <div className="pointer-events-none relative z-10 flex flex-1 flex-col justify-between p-4 sm:p-5">
            <motion.div
              key={swapCount > 0 ? `${meal.recipeId}-${swapCount}` : 'static'}
              initial={swapCount > 0 && !reduced ? { opacity: 0.4, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={springInterruptible}
              className="flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <h3 className="font-display text-lg font-bold leading-snug text-[var(--text-main)] sm:text-[19px]">
                  {meal.name}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)] line-clamp-1">
                  {dealIngredients.length > 0
                    ? `${dealIngredients.length}× v akci: ${dealNamesPreview}${dealIngredients.length > 2 ? ` +${dealIngredients.length - 2}` : ''}`
                    : `${num(n.kcal)} kcal · ${num(n.protein)} g bílkovin`}
                </p>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <strong className="font-display block text-lg font-bold leading-none text-[var(--brand-700)]">
                  {czk(meal.cost)}
                </strong>
                {originalPortionCost ? (
                  <span className="mt-0.5 block text-xs text-[var(--text-faint)] line-through">
                    {czk(originalPortionCost)}
                  </span>
                ) : (
                  <span className="mt-0.5 block text-[11px] text-[var(--text-faint)]">/ porce</span>
                )}
              </div>
            </motion.div>

            <footer className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
              <span className="text-xs text-[var(--text-faint)] tabular-nums">
                {num(n.kcal)} kcal · {num(n.protein)} g B
              </span>
              <div className="flex items-center gap-2 shrink-0">
                {onSwap && (
                  <button
                    type="button"
                    onClick={handleSwapClick}
                    className="pointer-events-auto relative z-20 inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition-[transform,opacity] duration-150 hover:opacity-85 active:scale-95"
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
                  className="inline-flex h-[38px] items-center gap-1 rounded-xl bg-[var(--brand-700)] px-4 text-xs font-bold text-white transition group-hover:opacity-90 dark:bg-[var(--gold)] dark:text-[var(--gold-ink)]"
                >
                  <span>Uvařit</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </footer>
          </div>
        </article>
      ) : (
        /* Čistá food-first karta s plným prostorem pro čitelný název jídla + kulatou miniaturou */
        <article className="card card-interactive group relative flex w-full flex-col justify-between p-4 text-left sm:p-4.5">
          <button
            type="button"
            onClick={() => setShowRecipeModal(true)}
            aria-label={`${meal.name}, ${meal.slotLabel}, ${num(n.kcal)} kcal, ${czk(meal.cost)}. Otevřít recept`}
            className="absolute inset-0 z-0 cursor-pointer rounded-[26px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-500)]"
          />

          <div className="pointer-events-none relative z-10 space-y-2.5">
            {/* Řádek 1 (celá šířka): slot + akční štítek vlevo, Pin & Srdíčko vpravo (neubírají šířku názvu!) */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-main)]">
                  {meal.slotLabel}
                </span>
                {dealIngredients.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--gold-text)] tabular-nums">
                    {portionSavings >= 1
                      ? `${bestDealStore ? `${bestDealStore} ` : ''}−${Math.round(portionSavings)} Kč`
                      : `${bestDealStore ?? 'V akci'}`}
                  </span>
                )}
                {mealPrepBadge}
              </div>
              {actionControls}
            </div>

            {/* Řádek 2: kulatá miniatura vlevo + celý prostor pro název jídla vpravo */}
            <div className="flex items-center gap-3.5">
              <motion.div
                key={swapCount > 0 ? `plate-${meal.recipeId}-${swapCount}` : 'plate-static'}
                initial={swapCount > 0 && !reduced ? { opacity: 0.4, scale: 0.92 } : false}
                animate={{ opacity: 1, scale: 1 }}
                transition={springInterruptible}
                className="shrink-0"
              >
                <DishMedallion name={meal.name} slot={meal.slot} recipeId={meal.recipeId} size="card" />
              </motion.div>

              <motion.div
                key={swapCount > 0 ? `${meal.recipeId}-${swapCount}` : 'static'}
                initial={swapCount > 0 && !reduced ? { opacity: 0.4, y: 6 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={springInterruptible}
                className="min-w-0 flex-1"
              >
                <h3 className="font-display text-[16px] font-bold leading-snug text-[var(--text-main)] line-clamp-3">
                  {meal.name}
                </h3>
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {meal.prepMinutes} min
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{num(n.kcal)} kcal</span>
                  <span aria-hidden="true">·</span>
                  <span>{num(n.protein)} g B</span>
                </p>
              </motion.div>
            </div>
          </div>

          <footer className="pointer-events-none relative z-10 mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <strong className="font-display text-base font-bold text-[var(--brand-700)]">
                {czk(meal.cost)}
              </strong>
              {originalPortionCost ? (
                <span className="text-xs text-[var(--text-faint)] line-through">
                  {czk(originalPortionCost)}
                </span>
              ) : (
                <span className="text-xs text-[var(--text-faint)]">/ porce</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onSwap && (
                <button
                  type="button"
                  onClick={handleSwapClick}
                  className="pointer-events-auto relative z-20 inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition-[transform,opacity] duration-150 hover:opacity-85 active:scale-95"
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
      )}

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
