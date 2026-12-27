import { Check, ChefHat, Clock, Flame, Sparkles, Tag, Trash2, Utensils, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { PlannedMeal } from '../types';
import { cx, czk, discountPct, num } from '../lib/format';
import { fluidEase, haptic, springBouncy, springPill, useAppReducedMotion } from '../lib/motion';
import { cleanAndMergeSteps } from '../lib/planner';
import { RECIPES } from '../data/recipes';
import { DishMedallion } from './DishMedallion';
import { FavoriteHeart } from './FavoriteHeart';
import { Sheet } from './Sheet';

function PastelMacroCard({
  label,
  grams,
  pct,
  bgClass,
  fgColor,
}: {
  label: string;
  grams: number;
  pct: number;
  bgClass: string;
  fgColor: string;
}) {
  const reduced = useAppReducedMotion();
  const size = 54;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = c * (1 - Math.min(1, Math.max(0, pct / 100)));

  return (
    <div className={cx('flex flex-col items-center rounded-[20px] px-2.5 py-3 text-center', bgClass)}>
      <div className="relative grid place-items-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            className="opacity-15"
            style={{ color: fgColor }}
            strokeWidth={stroke}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={fgColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            initial={reduced ? false : { strokeDashoffset: c }}
            animate={{ strokeDashoffset: dash }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 200, damping: 26 }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className="text-[11px] font-extrabold tabular-nums text-[var(--text-main)]">{pct}%</span>
          <span className="mt-0.5 text-[10px] font-semibold tabular-nums" style={{ color: fgColor }}>
            {num(grams)}g
          </span>
        </div>
      </div>
      <span className="mt-2 text-xs font-bold text-[var(--text-main)]">{label}</span>
    </div>
  );
}

interface Props {
  meal: PlannedMeal;
  persons: number;
  isFavorite?: boolean;
  isHidden?: boolean;
  onToggleFavorite?: (recipeId: string) => void;
  onToggleHide?: (recipeId: string) => void;
  onClose: () => void;
}

export function RecipeModal({
  meal,
  persons,
  isFavorite,
  isHidden,
  onToggleFavorite,
  onToggleHide,
  onClose,
}: Props) {
  const reduced = useAppReducedMotion();
  const [checkedIngredients, setCheckedIngredients] = useState<Set<string>>(new Set());
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(new Set());
  const [activeTab, setActiveTab] = useState<'ingredients' | 'steps' | 'tips'>('ingredients');

  const toggleIngredient = (key: string) => {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const latestRecipe = RECIPES.find((r) => r.id === meal.recipeId);
  const activeSteps = useMemo(() => {
    return cleanAndMergeSteps(latestRecipe?.steps ?? meal.steps);
  }, [latestRecipe, meal.steps]);

  const n = meal.nutrition;
  const saleCount = meal.ingredients.filter((i) => i.deal).length;
  const portionSavings = meal.ingredients.reduce((acc, i) => {
    if (i.deal && i.deal.originalPrice && i.deal.originalPrice > i.deal.price) {
      return acc + ((i.deal.originalPrice - i.deal.price) / i.deal.packGrams) * i.grams;
    }
    return acc;
  }, 0);
  const originalCost = portionSavings >= 1 ? Math.round(meal.cost + portionSavings) : null;
  const bestStore = meal.ingredients.find((i) => i.deal)?.deal?.store;

  const hasTips = Boolean(
    meal.zeroWasteBadge || (meal.seasoning && meal.seasoning.length > 0) || meal.chefTip,
  );

  // Energetické rozložení maker pro pastelové mini-prstence
  const pKcal = n.protein * 4;
  const cKcal = n.carbs * 4;
  const fKcal = n.fat * 9;
  const totalMacroKcal = Math.max(1, pKcal + cKcal + fKcal);
  const pPct = Math.round((pKcal / totalMacroKcal) * 100);
  const cPct = Math.round((cKcal / totalMacroKcal) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  const header = (
    <header className="flex items-center justify-between gap-3 px-5 pt-3 pb-1 sm:px-6 sm:pt-4">
      <button
        type="button"
        onClick={onClose}
        aria-label="Zavřít recept"
        className="grid h-10 w-10 place-items-center rounded-full bg-[var(--bg-card)]/90 text-[var(--text-main)] shadow-xs ring-1 ring-[var(--border-hairline)] backdrop-blur-md transition hover:opacity-85 active:scale-95"
      >
        <X className="h-4.5 w-4.5" />
      </button>

      <span className="rounded-full bg-[var(--bg-card)]/90 px-3 py-1 text-[11px] font-bold tracking-wide text-[var(--brand-700)] ring-1 ring-[var(--border-hairline)] backdrop-blur-md">
        {meal.slotLabel}
      </span>

      <div className="flex items-center gap-1.5">
        {onToggleHide && (
          <button
            type="button"
            onClick={() => onToggleHide(meal.recipeId)}
            aria-label={isHidden ? 'Obnovit recept do nabídky' : 'Vyřadit recept z nabídky'}
            title={isHidden ? 'Vrátit recept zpět do jídelníčku' : 'Vyřadit recept z nabídky'}
            className={cx(
              'grid h-10 w-10 place-items-center rounded-full backdrop-blur-md transition active:scale-95',
              isHidden
                ? 'bg-[var(--brand-600)] text-white'
                : 'bg-[var(--bg-card)]/90 text-[var(--text-muted)] ring-1 ring-[var(--border-hairline)] hover:text-[var(--accent-rose-fg)]',
            )}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        {onToggleFavorite && (
          <FavoriteHeart
            active={Boolean(isFavorite)}
            onToggle={() => onToggleFavorite(meal.recipeId)}
            className="h-10 w-10"
            inactiveClassName="bg-[var(--bg-card)]/90 text-[var(--text-muted)] ring-1 ring-[var(--border-hairline)] backdrop-blur-md hover:text-[var(--accent-rose-fg)]"
            iconClassName="h-4.5 w-4.5"
          />
        )}
      </div>
    </header>
  );

  const footer = (
    <footer className="flex items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-card)]/95 px-5 py-3.5 backdrop-blur-md sm:px-6">
      <div className="text-xs text-[var(--text-muted)]">
        Cena za {persons} {persons === 1 ? 'porci' : persons < 5 ? 'porce' : 'porcí'}:{' '}
        <strong className="text-sm font-extrabold text-[var(--brand-700)] tabular-nums">
          {czk(meal.cost * persons)}
        </strong>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="btn-primary min-h-[44px] py-2.5 px-7 text-sm"
      >
        Hotovo
      </button>
    </footer>
  );

  const tabs: { id: 'ingredients' | 'steps' | 'tips'; label: string }[] = [
    { id: 'ingredients', label: `Suroviny (${meal.ingredients.length})` },
    { id: 'steps', label: `Postup (${activeSteps.length})` },
    ...(hasTips ? [{ id: 'tips' as const, label: 'Tipy & Koření' }] : []),
  ];

  const backdrop = (
    <div
      aria-hidden="true"
      className="recipe-sheet-backdrop pointer-events-none absolute inset-x-0 top-0 z-0 h-[390px]"
    />
  );

  return (
    <Sheet
      onClose={onClose}
      labelledBy="recipe-dialog-title"
      sheetClassName="recipe-sheet-surface md:border-0"
      backdropSlot={backdrop}
      header={header}
      footer={footer}
      bodyClassName="space-y-5 px-5 pt-1 pb-6 sm:px-6"
    >
      {/* Varianta pro meal prep várku nebo poznámka k ohřevu */}
      {meal.mealPrepBatchSize && meal.mealPrepBatchSize > 1 && (
        <div className="rounded-2xl bg-[var(--brand-50)]/95 px-4 py-3 text-xs font-medium text-[var(--brand-700)] backdrop-blur-sm">
          {meal.mealPrepDayIndex === 1 ? (
            <span>
              Příprava do krabiček: vaříte najednou{' '}
              <strong className="font-bold tabular-nums">
                {meal.mealPrepBatchSize * persons}{' '}
                {meal.mealPrepBatchSize * persons < 5 ? 'porce' : 'porcí'}
              </strong>{' '}
              (na {meal.mealPrepBatchSize} {meal.mealPrepBatchSize < 5 ? 'dny' : 'dní'}). Suroviny níže jsou pro 1 vaření jedné porce – v Nákupu je už celá várka sečtená.
            </span>
          ) : (
            <span>
              {meal.zeroWasteBadge ?? `Krabička (${meal.mealPrepDayIndex}/${meal.mealPrepBatchSize})`} – stačí vytáhnout z lednice a ohřát nebo servírovat.
            </span>
          )}
        </div>
      )}

      {/* Velký kulatý talíř plovoucí přímo na travertinu / tmavém lese bez tvrdého švu */}
      <div className="space-y-3 text-center">
        <motion.div
          initial={reduced ? false : { scale: 0.84, y: 14, rotate: -4, opacity: 0 }}
          animate={{ scale: 1, y: 0, rotate: 0, opacity: 1 }}
          transition={reduced ? { duration: 0 } : { ...springBouncy, delay: 0.04 }}
          className="mx-auto w-fit"
        >
          <DishMedallion name={meal.name} slot={meal.slot} recipeId={meal.recipeId} size="modal" priority className="mx-auto" />
        </motion.div>

        {(portionSavings >= 1 || saleCount > 0) && (
          <div className="flex justify-center">
            <motion.span
              initial={reduced ? false : { scale: 0.9, y: 6, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={reduced ? { duration: 0 } : { ...springPill, delay: 0.1 }}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-b from-[#fae08c] to-[#f2c451] px-3.5 py-1 text-xs font-bold text-[var(--gold-ink)] shadow-sm tabular-nums"
            >
              <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {portionSavings >= 1
                ? `${bestStore ? `${bestStore} · ` : ''}ušetříš ${Math.round(portionSavings)} Kč`
                : `${saleCount}× v akci${bestStore ? ` (${bestStore})` : ''}`}
            </motion.span>
          </div>
        )}

        <motion.h2
          id="recipe-dialog-title"
          initial={reduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.3, ease: fluidEase, delay: 0.08 }}
          className="font-display text-xl font-extrabold leading-tight tracking-tight text-[var(--text-main)] sm:text-2xl"
        >
          {meal.name}
        </motion.h2>

        <motion.p
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.28, ease: fluidEase, delay: 0.14 }}
          className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-medium text-[var(--text-muted)] tabular-nums"
        >
          <strong className="text-sm font-bold text-[var(--brand-700)]">
            {czk(meal.cost)}
          </strong>
          {originalCost && (
            <span className="line-through opacity-60">{czk(originalCost)}</span>
          )}
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {meal.prepMinutes} min
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            {num(n.kcal)} kcal
          </span>
        </motion.p>
      </div>

      {/* 3 pastelové karty maker s mini prstenci */}
      <motion.div
        className="grid grid-cols-3 gap-2.5 sm:gap-3"
        initial="hidden"
        animate="show"
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.22 } } }}
      >
        {[
          { label: 'Bílkoviny', grams: n.protein, pct: pPct, bg: 'bg-[var(--accent-rose-bg)]', fg: 'var(--accent-rose-fg)' },
          { label: 'Sacharidy', grams: n.carbs, pct: cPct, bg: 'bg-[var(--accent-mint-bg)]', fg: 'var(--accent-mint-fg)' },
          { label: 'Tuky', grams: n.fat, pct: fPct, bg: 'bg-[var(--accent-amber-bg)]', fg: 'var(--accent-amber-fg)' },
        ].map((m) => (
          <motion.div
            key={m.label}
            variants={{ hidden: { opacity: 0, y: 14, scale: 0.94 }, show: { opacity: 1, y: 0, scale: 1 } }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
          >
            <PastelMacroCard label={m.label} grams={m.grams} pct={m.pct} bgClass={m.bg} fgColor={m.fg} />
          </motion.div>
        ))}
      </motion.div>

      {/* Podtržené taby (Suroviny · Postup · Tipy & Koření) */}
      <div
        role="tablist"
        aria-label="Sekce receptu"
        className="flex items-center justify-center gap-6 overflow-x-auto border-b border-[var(--border-hairline)] no-scrollbar"
      >
        {tabs.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`recipe-tab-${tab.id}`}
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className={cx(
                'relative shrink-0 py-2.5 text-sm font-semibold transition-colors',
                selected
                  ? 'text-[var(--text-main)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]',
              )}
            >
              {tab.label}
              {selected && (
                <motion.span
                  layoutId={`recipe-tab-underline-${meal.recipeId}`}
                  transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                  className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[var(--brand-600)]"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Panel aktivní záložky s plynulým přechodem */}
      <AnimatePresence mode="wait" initial={false}>
      {activeTab === 'ingredients' && (
        <motion.div
          key="tab-ingredients"
          role="tabpanel"
          aria-labelledby="recipe-tab-ingredients"
          initial={reduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: reduced ? 0 : 0.18, ease: fluidEase }}
          className="space-y-2.5"
        >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="label mb-0">
                Suroviny pro {persons} {persons === 1 ? 'osobu' : persons < 5 ? 'osoby' : 'osob'}
                {persons > 1 && (
                  <span className="ml-2 font-normal normal-case text-[var(--brand-700)]">
                    (celkem · v závorce 1 porce)
                  </span>
                )}
              </h3>
              <span className="text-[11px] text-[var(--text-faint)]">Odškrtnete kliknutím</span>
            </div>

            <ul className="grouped-list">
              {meal.ingredients.map((ing) => {
                const done = checkedIngredients.has(ing.key);
                const scaledGrams = Math.round(ing.grams * persons);
                const disc = ing.deal && discountPct(ing.deal.price, ing.deal.originalPrice);

                return (
                  <li key={ing.key}>
                    <label className="flex min-h-[48px] cursor-pointer items-start gap-3 px-3.5 py-2.5 text-sm transition hover:bg-[var(--bg-elevated)] active:bg-[var(--bg-subtle)]">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => {
                          haptic(6);
                          toggleIngredient(ing.key);
                        }}
                        className="mt-0.5 h-4 w-4 rounded accent-[var(--brand-600)]"
                      />
                      <span
                        className={cx(
                          'flex-1 min-w-0',
                          done ? 'line-through text-[var(--text-faint)]' : 'text-[var(--text-main)]',
                        )}
                      >
                        <strong className="font-semibold">{ing.name}</strong>
                        <span className="ml-1.5 font-medium text-[var(--text-muted)]">
                          {persons > 1 ? (
                            <>
                              <strong className="text-[var(--text-main)]">{scaledGrams} g</strong>
                              <span className="ml-1 text-xs font-normal text-[var(--text-faint)]">
                                ({ing.displayAmount} / porce)
                              </span>
                            </>
                          ) : (
                            ing.displayAmount
                          )}
                        </span>
                        {ing.deal && (
                          <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-[var(--brand-700)]">
                            <Tag className="h-3 w-3 shrink-0" />
                            {ing.deal.store}: {czk(ing.deal.price, true)} / {ing.deal.unitLabel}
                            {disc ? ` (−${disc} %)` : ''}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                        ~{czk(ing.cost * persons)}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}

        {activeTab === 'steps' && (
          <motion.div
            key="tab-steps"
            role="tabpanel"
            aria-labelledby="recipe-tab-steps"
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: reduced ? 0 : 0.18, ease: fluidEase }}
            className="space-y-2.5"
          >
            <div className="flex items-baseline justify-between">
              <h3 className="label mb-0">Postup přípravy</h3>
              <span className="text-[11px] text-[var(--text-faint)]">Klepnutím označíte hotový</span>
            </div>
            <ol className="space-y-2">
              {activeSteps.map((step, idx) => {
                const done = checkedSteps.has(idx);
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      aria-pressed={done}
                      onClick={() => {
                        haptic(done ? 6 : [6, 24, 8]);
                        toggleStep(idx);
                      }}
                      className={cx(
                        'flex w-full cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.99]',
                        done
                          ? 'border-transparent bg-[var(--brand-50)] text-[var(--text-faint)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-main)] hover:border-[var(--border-strong)]',
                      )}
                    >
                      <span
                        className={cx(
                          'grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold transition-[background-color,color,transform] duration-150',
                          done
                            ? 'scale-105 bg-[var(--brand-600)] text-white'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]',
                        )}
                      >
                        <span className="inline-flex transition-transform duration-150" aria-hidden="true">
                          {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                        </span>
                      </span>
                      <span className={cx('text-sm leading-relaxed transition-colors duration-150', done && 'line-through')}>{step}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </motion.div>
        )}

        {activeTab === 'tips' && hasTips && (
          <motion.div
            key="tab-tips"
            role="tabpanel"
            aria-labelledby="recipe-tab-tips"
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: reduced ? 0 : 0.18, ease: fluidEase }}
            className="space-y-3"
          >
            {meal.zeroWasteBadge && (
              <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--brand-50)] px-4 py-3 text-xs font-semibold text-[var(--brand-700)]">
                <Utensils className="h-4 w-4 shrink-0" />
                <span>{meal.zeroWasteBadge}</span>
              </div>
            )}

            {meal.seasoning && meal.seasoning.length > 0 && (
              <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--brand-700)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Dochucení a koření</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {meal.seasoning.map((s, idx) => (
                    <span
                      key={idx}
                      className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--text-main)]"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {meal.chefTip && (
              <div className="rounded-2xl bg-[var(--accent-amber-bg)] p-4 text-xs">
                <div className="mb-1 flex items-center gap-1.5 font-bold text-[var(--accent-amber-fg)]">
                  <ChefHat className="h-4 w-4" />
                  <span>Trik šéfkuchaře</span>
                </div>
                <p className="leading-relaxed text-[var(--text-main)]">{meal.chefTip}</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Sheet>
  );
}
