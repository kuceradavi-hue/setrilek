import { Check, ChefHat, Clock, Flame, Sparkles, Tag, Trash2, Utensils, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { PlannedMeal } from '../types';
import { cx, czk, discountPct, num } from '../lib/format';
import { haptic, springBouncy } from '../lib/motion';
import { cleanAndMergeSteps } from '../lib/planner';
import { RECIPES } from '../data/recipes';
import { DishMedallion } from './DishMedallion';
import { FavoriteHeart } from './FavoriteHeart';
import { Sheet } from './Sheet';

function MacroRingCard({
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
  const size = 52;
  const stroke = 4.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = c * (1 - Math.min(1, Math.max(0, pct / 100)));

  return (
    <div
      className={cx(
        'flex flex-col items-center rounded-[20px] border border-[var(--border-hairline)] px-2.5 py-3 text-center',
        bgClass,
      )}
    >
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
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: dash }}
            transition={{ type: 'spring', stiffness: 210, damping: 26, delay: 0.14 }}
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center text-xs font-bold tabular-nums text-[var(--text-main)]">
          {pct}%
        </span>
      </div>
      <span className="mt-2 text-xs font-bold tabular-nums text-[var(--text-main)]">{num(grams)} g</span>
      <span className="text-[11px] font-medium text-[var(--text-muted)]">{label}</span>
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
  const roundedSavings = Math.round(portionSavings * persons);
  const nextStepIdx = activeSteps.findIndex((_, i) => !checkedSteps.has(i));
  const stepsProgressPct = activeSteps.length > 0 ? Math.round((checkedSteps.size / activeSteps.length) * 100) : 0;

  const hasTips = Boolean(
    meal.zeroWasteBadge || (meal.seasoning && meal.seasoning.length > 0) || meal.chefTip,
  );

  // Energetické rozložení maker pro mini prstence
  const pKcal = n.protein * 4;
  const cKcal = n.carbs * 4;
  const fKcal = n.fat * 9;
  const totalMacroKcal = Math.max(1, pKcal + cKcal + fKcal);
  const pPct = Math.round((pKcal / totalMacroKcal) * 100);
  const cPct = Math.round((cKcal / totalMacroKcal) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  const header = (
    <header className="flex items-center justify-between gap-3 px-5 pt-3 pb-2 sm:px-6 sm:pt-4">
      <button
        type="button"
        onClick={onClose}
        aria-label="Zavřít recept"
        className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-main)] transition hover:opacity-85 active:scale-95"
      >
        <X className="h-4.5 w-4.5" />
      </button>

      <span className="rounded-full bg-[var(--brand-50)] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-700)]">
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
              'grid h-11 w-11 cursor-pointer place-items-center rounded-full transition active:scale-95',
              isHidden
                ? 'bg-[var(--brand-600)] text-white'
                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--accent-rose-fg)]',
            )}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        {onToggleFavorite && (
          <FavoriteHeart
            active={Boolean(isFavorite)}
            onToggle={() => onToggleFavorite(meal.recipeId)}
            className="h-11 w-11"
            inactiveClassName="bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--accent-rose-fg)]"
            iconClassName="h-4.5 w-4.5"
          />
        )}
      </div>
    </header>
  );

  const footer = (
    <footer className="flex items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-5 py-3.5 sm:px-6">
      <div className="min-w-0 text-xs text-[var(--text-muted)] tabular-nums">
        <div>
          Cena za {persons} {persons === 1 ? 'porci' : persons < 5 ? 'porce' : 'porcí'}:{' '}
          <strong className="text-sm font-bold text-[var(--text-main)]">
            {czk(meal.cost * persons)}
          </strong>
        </div>
        {roundedSavings >= 1 && (
          <div className="text-[11px] font-semibold text-[var(--accent-mint-fg)]">
            V akcích ušetříš {roundedSavings} Kč
          </div>
        )}
      </div>
      <button type="button" onClick={onClose} className="btn-primary shrink-0 cursor-pointer py-2 px-6 text-xs">
        Hotovo
      </button>
    </footer>
  );

  const tabs: { id: 'ingredients' | 'steps' | 'tips'; label: string }[] = [
    { id: 'ingredients', label: `Suroviny (${meal.ingredients.length})` },
    { id: 'steps', label: `Postup (${activeSteps.length})` },
    ...(hasTips ? [{ id: 'tips' as const, label: 'Tipy a koření' }] : []),
  ];

  return (
    <Sheet
      onClose={onClose}
      labelledBy="recipe-dialog-title"
      header={header}
      footer={footer}
      bodyClassName="space-y-5 px-5 pt-2 pb-6 sm:px-6"
    >
      {/* Varianta pro meal prep várku nebo poznámka k ohřevu */}
      {meal.mealPrepBatchSize && meal.mealPrepBatchSize > 1 && (
        <div className="rounded-2xl border border-[var(--brand-200)] bg-[var(--brand-50)] px-4 py-3 text-xs leading-relaxed font-medium text-[var(--brand-700)]">
          {meal.mealPrepDayIndex === 1 ? (
            <span>
              Příprava do krabiček: vaříš najednou{' '}
              <strong className="font-bold tabular-nums">
                {meal.mealPrepBatchSize * persons}{' '}
                {meal.mealPrepBatchSize * persons < 5 ? 'porce' : 'porcí'}
              </strong>{' '}
              (na {meal.mealPrepBatchSize} {meal.mealPrepBatchSize < 5 ? 'dny' : 'dní'}). Suroviny níže platí pro jedno vaření. V nákupním seznamu už máš sečtenou celou várku.
            </span>
          ) : (
            <span>
              {meal.zeroWasteBadge ?? `Krabička (${meal.mealPrepDayIndex}/${meal.mealPrepBatchSize})`}. Stačí vytáhnout z lednice a ohřát.
            </span>
          )}
        </div>
      )}

      {/* Vzdušná hlavička receptu ve stylu Mealime s plynulým vplutím */}
      <div className="space-y-3 text-center">
        <motion.div
          initial={{ scale: 0.6, opacity: 0, rotate: -10 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ ...springBouncy, delay: 0.05 }}
          className="mx-auto w-fit"
        >
          <DishMedallion name={meal.name} slot={meal.slot} size="lg" className="mx-auto" />
        </motion.div>
        <motion.h2
          id="recipe-dialog-title"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
          className="text-xl font-bold leading-snug tracking-tight text-[var(--text-main)] sm:text-2xl"
        >
          {meal.name}
        </motion.h2>

        <motion.div
          className="flex flex-wrap items-center justify-center gap-2 tabular-nums"
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04, delayChildren: 0.12 } } }}
        >
          {[
            <span key="kcal" className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-main)]">
              <Flame className="h-3.5 w-3.5 text-[var(--accent-coral-fg)]" aria-hidden="true" />
              {num(n.kcal)} kcal
            </span>,
            <span key="time" className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-main)]">
              <Clock className="h-3.5 w-3.5 text-[var(--accent-amber-fg)]" aria-hidden="true" />
              {meal.prepMinutes} min
            </span>,
            <span key="cost" className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-main)]">
              {czk(meal.cost)} / porce
            </span>,
            ...(saleCount > 0
              ? [
                  <span key="sale" className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-mint-bg)] px-3 py-1 text-xs font-semibold text-[var(--accent-mint-fg)]">
                    <Tag className="h-3 w-3" aria-hidden="true" />
                    {saleCount}× v akci
                  </span>,
                ]
              : []),
          ].map((pill) => (
            <motion.span
              key={pill.key}
              className="inline-flex"
              variants={{ hidden: { opacity: 0, scale: 0.86, y: 6 }, show: { opacity: 1, scale: 1, y: 0 } }}
              transition={springBouncy}
            >
              {pill}
            </motion.span>
          ))}
        </motion.div>
      </div>

      {/* 3 čisté karty maker s animovanými prstenci */}
      <motion.div
        className="grid grid-cols-3 gap-2.5 sm:gap-3"
        initial="hidden"
        animate="show"
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.055, delayChildren: 0.16 } } }}
      >
        {[
          { label: 'Bílkoviny', grams: n.protein, pct: pPct, bg: 'bg-[var(--bg-elevated)]', fg: 'var(--accent-rose-fg)' },
          { label: 'Sacharidy', grams: n.carbs, pct: cPct, bg: 'bg-[var(--bg-elevated)]', fg: 'var(--brand-600)' },
          { label: 'Tuky', grams: n.fat, pct: fPct, bg: 'bg-[var(--bg-elevated)]', fg: 'var(--accent-amber-fg)' },
        ].map((m) => (
          <motion.div
            key={m.label}
            variants={{ hidden: { opacity: 0, y: 12, scale: 0.95 }, show: { opacity: 1, y: 0, scale: 1 } }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          >
            <MacroRingCard label={m.label} grams={m.grams} pct={m.pct} bgClass={m.bg} fgColor={m.fg} />
          </motion.div>
        ))}
      </motion.div>

      {/* Podtržené taby bez layoutId pro okamžité přepínání */}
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
                'tab-underline relative min-h-[44px] shrink-0 cursor-pointer py-2.5 text-sm font-semibold transition-colors',
                selected
                  ? 'text-[var(--text-main)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Panel aktivní záložky */}
      <AnimatePresence mode="wait" initial={false}>
      {activeTab === 'ingredients' && (
        <motion.div
          key="tab-ingredients"
          role="tabpanel"
          aria-labelledby="recipe-tab-ingredients"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
          className="space-y-2.5"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="label mb-0">
              Suroviny pro {persons} {persons === 1 ? 'osobu' : persons < 5 ? 'osoby' : 'osob'}
              {persons > 1 && (
                <span className="ml-1.5 font-normal text-[var(--brand-700)]">
                  (celkem, v závorce 1 porce)
                </span>
              )}
            </h3>
            <span className="shrink-0 text-xs font-medium text-[var(--text-muted)] tabular-nums">
              {checkedIngredients.size > 0
                ? `${checkedIngredients.size}/${meal.ingredients.length} připraveno`
                : 'Klepnutím odškrtneš'}
            </span>
          </div>

          <ul className="grouped-list">
            {meal.ingredients.map((ing) => {
              const done = checkedIngredients.has(ing.key);
              const scaledGrams = Math.round(ing.grams * persons);
              const disc = ing.deal && discountPct(ing.deal.price, ing.deal.originalPrice);
              const hasDeal = Boolean(ing.deal);

              return (
                <li
                  key={ing.key}
                  className={cx(
                    'transition-colors duration-150',
                    hasDeal && !done && 'bg-[var(--brand-50)]/55',
                  )}
                >
                  <label className="flex min-h-[54px] cursor-pointer items-start gap-3.5 px-4 py-3 text-sm transition hover:bg-[var(--bg-elevated)] active:bg-[var(--bg-subtle)]">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => {
                        haptic(6);
                        toggleIngredient(ing.key);
                      }}
                      className="mt-0.5 h-5 w-5 shrink-0 rounded accent-[var(--brand-600)]"
                    />
                    <span
                      className={cx(
                        'min-w-0 flex-1',
                        done ? 'text-[var(--text-faint)]' : 'text-[var(--text-main)]',
                      )}
                    >
                      <span className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <strong className={cx('font-semibold', done && 'line-through')}>{ing.name}</strong>
                        <span className={cx('font-medium text-[var(--text-muted)] tabular-nums', done && 'line-through')}>
                          {persons > 1 ? (
                            <>
                              <strong className={done ? 'text-[var(--text-faint)]' : 'text-[var(--text-main)]'}>
                                {scaledGrams} g
                              </strong>
                              <span className="ml-1 text-xs font-normal text-[var(--text-faint)]">
                                ({ing.displayAmount})
                              </span>
                            </>
                          ) : (
                            ing.displayAmount
                          )}
                        </span>
                      </span>

                      {ing.deal && (
                        <span className="mt-1.5 inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-xl bg-[var(--bg-card)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-700)] ring-1 ring-inset ring-[var(--brand-200)] tabular-nums">
                          <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{ing.deal.store}</span>
                          <span className="opacity-45" aria-hidden="true">·</span>
                          <span>
                            {czk(ing.deal.price, true)} / {ing.deal.unitLabel}
                          </span>
                          {ing.deal.originalPrice && ing.deal.originalPrice > ing.deal.price && (
                            <span className="font-normal text-[var(--text-faint)] line-through">
                              {czk(ing.deal.originalPrice, true)}
                            </span>
                          )}
                          {disc ? (
                            <span className="text-[var(--accent-mint-fg)]">−{disc} %</span>
                          ) : null}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 pt-0.5 text-xs font-semibold text-[var(--text-muted)] tabular-nums">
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
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
          className="space-y-3"
        >
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="label mb-0">Režim vaření</h3>
              <span className="text-xs font-semibold text-[var(--brand-700)] tabular-nums">
                {checkedSteps.size > 0
                  ? `Hotovo ${checkedSteps.size} z ${activeSteps.length}`
                  : 'Klepnutím odškrtneš krok'}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]" aria-hidden="true">
              <div
                className="h-full rounded-full bg-[var(--brand-600)] transition-[width] duration-200 ease-out"
                style={{ width: `${stepsProgressPct}%` }}
              />
            </div>
          </div>

          <ol className="space-y-2.5">
            {activeSteps.map((step, idx) => {
              const done = checkedSteps.has(idx);
              const isCurrent = idx === nextStepIdx && checkedSteps.size > 0;
              return (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => {
                      haptic(done ? 6 : [6, 24, 8]);
                      toggleStep(idx);
                    }}
                    aria-pressed={done}
                    className={cx(
                      'flex w-full cursor-pointer items-start gap-3.5 rounded-[20px] border p-4 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.99]',
                      done
                        ? 'border-transparent bg-[var(--brand-50)]/70 text-[var(--text-faint)]'
                        : isCurrent
                          ? 'border-[var(--brand-500)] bg-[var(--brand-50)]/35 text-[var(--text-main)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-main)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    <span
                      className={cx(
                        'mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums transition-colors duration-150',
                        done
                          ? 'bg-[var(--brand-600)] text-white'
                          : isCurrent
                            ? 'bg-[var(--brand-600)] text-white'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-main)]',
                      )}
                    >
                      {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                    </span>
                    <span className="min-w-0 flex-1 space-y-1">
                      {isCurrent && (
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--brand-700)]">
                          Další krok
                        </span>
                      )}
                      <span
                        className={cx(
                          'block text-[15px] leading-[1.6]',
                          done && 'line-through',
                        )}
                      >
                        {step}
                      </span>
                    </span>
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
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
          className="space-y-3"
        >
          {meal.zeroWasteBadge && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--brand-200)] bg-[var(--brand-50)] px-4 py-3 text-xs font-semibold text-[var(--brand-700)]">
              <Utensils className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{meal.zeroWasteBadge}</span>
            </div>
          )}

          {meal.seasoning && meal.seasoning.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[var(--brand-700)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dochucení a koření</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {meal.seasoning.map((s, idx) => (
                  <span
                    key={idx}
                    className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1 text-xs font-medium text-[var(--text-main)]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {meal.chefTip && (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--accent-amber-bg)] p-4 text-xs">
              <div className="mb-1 flex items-center gap-1.5 font-bold text-[var(--accent-amber-fg)]">
                <ChefHat className="h-4 w-4" aria-hidden="true" />
                <span>Tip do kuchyně</span>
              </div>
              <p className="text-[13px] leading-relaxed text-[var(--text-main)]">{meal.chefTip}</p>
            </div>
          )}
        </motion.div>
      )}
      </AnimatePresence>
    </Sheet>
  );
}
