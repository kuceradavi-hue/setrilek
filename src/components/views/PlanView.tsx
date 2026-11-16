import {
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  FileDown,
  Heart,
  MapPin,
  RotateCcw,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  Utensils,
} from 'lucide-react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { useMemo, useRef, useState } from 'react';
import type { MealPlan, MealSlot, UserProfile } from '../../types';
import { cx, czk, num } from '../../lib/format';
import { staggerDelay } from '../../lib/motion';
import { exportPlanToPDF } from '../../lib/pdfExport';
import { planSaleShare } from '../../lib/planner';
import { buildShoppingList } from '../../lib/shopping';
import { AnimatedNumber } from '../AnimatedNumber';
import { DaySummary } from '../DaySummary';
import { MealCard } from '../MealCard';
import { PreferencesModal } from '../PreferencesModal';

const CZECH_DAYS = ['Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota', 'Neděle'];
const CZECH_DAYS_SHORT = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];

export function PlanView({
  plan,
  profile,
  onRegenerate,
  onSwapMeal,
  onToggleFavorite,
  onToggleHide,
  onProfile,
  onResetFilters,
  onNavigateShopping,
  onNavigateProfile: _onNavigateProfile,
  generating,
}: {
  plan: MealPlan;
  profile: UserProfile;
  onRegenerate: () => void;
  onSwapMeal?: (dayNum: number, slot: MealSlot) => void;
  onToggleFavorite?: (recipeId: string) => void;
  onToggleHide?: (recipeId: string) => void;
  onProfile?: (patch: Partial<UserProfile>) => void;
  onResetFilters?: () => void;
  onNavigateShopping?: () => void;
  onNavigateProfile?: () => void;
  generating: boolean;
}) {
  const [activeDay, setActiveDay] = useState(1);
  const [direction, setDirection] = useState(1);
  const [showPreferences, setShowPreferences] = useState(false);

  const safeDay = Math.min(activeDay, plan.days.length || 1);
  const currentDay = plan.days.find((d) => d.day === safeDay) ?? plan.days[0];
  const saleShare = useMemo(() => planSaleShare(plan), [plan]);
  const shopPreview = useMemo(
    () =>
      buildShoppingList(plan, profile.persons, {
        homeIngredients: profile.homeIngredients,
        homeStock: profile.homeStock,
      }),
    [plan, profile.persons, profile.homeIngredients, profile.homeStock],
  );

  const favIds = useMemo(() => new Set(profile.favoriteRecipeIds ?? []), [profile.favoriteRecipeIds]);
  const hiddenIds = useMemo(() => new Set(profile.hiddenRecipeIds ?? []), [profile.hiddenRecipeIds]);
  const favCountInPlan = useMemo(() => {
    let count = 0;
    for (const d of plan.days) {
      for (const m of d.meals) {
        if (favIds.has(m.recipeId) || m.isCustom || m.isFavorite) count++;
      }
    }
    return count;
  }, [plan, favIds]);

  const tabRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  const selectDay = (nextDay: number) => {
    const clamped = Math.max(1, Math.min(plan.days.length || 1, nextDay));
    if (clamped === safeDay) return;
    setDirection(clamped > safeDay ? 1 : -1);
    setActiveDay(clamped);
    tabRefs.current[clamped]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };

  const handleSwipePanEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const dx = info.offset.x;
    const dy = info.offset.y;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && safeDay < plan.days.length) {
        selectDay(safeDay + 1);
      } else if (dx > 0 && safeDay > 1) {
        selectDay(safeDay - 1);
      }
    }
  };

  const hasEmptyMeals = !currentDay || currentDay.meals.length === 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Kompaktní hlavička */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-main)] sm:text-2xl">
              Jídelníček ze slev
            </h1>
            {favCountInPlan > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-rose-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-rose-fg)]">
                <Heart className="h-3 w-3 fill-current" />
                {favCountInPlan}×
              </span>
            )}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)] sm:text-sm">
            <span className="tabular-nums">Cíl {num(plan.targets.kcal)} kcal</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[var(--brand-700)] tabular-nums">
              {Math.round(saleShare * 100)} % ze slev
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowPreferences(true)}
            aria-label="Filtry a preference"
            title="Filtry a preference"
            className="btn-ghost h-10 min-h-[40px] w-10 px-0 sm:w-auto sm:px-3.5 text-xs"
          >
            <SlidersHorizontal className="h-4 w-4 text-[var(--text-muted)]" />
            <span className="hidden sm:inline">Filtry</span>
          </button>
          <button
            type="button"
            className="btn-ghost h-10 min-h-[40px] w-10 px-0 sm:w-auto sm:px-3.5 text-xs"
            onClick={() => exportPlanToPDF(plan, profile)}
            aria-label="Exportovat recepty do PDF"
            title="Exportovat recepty do PDF"
          >
            <FileDown className="h-4 w-4 text-[var(--brand-700)]" />
            <span className="hidden sm:inline">PDF</span>
          </button>
          <button
            type="button"
            className="btn-primary h-10 min-h-[40px] px-3.5 sm:px-4 text-xs"
            onClick={onRegenerate}
            disabled={generating}
          >
            <Sparkles className={cx('h-3.5 w-3.5', generating && 'animate-spin')} />
            <span>Jiná varianta</span>
          </button>
        </div>
      </div>

      {/* Kompaktní stavový & nákupní pruh (všechny rychlé parametry + cena nákupu v jednom čistém řádku) */}
      <div className="card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => setShowPreferences(true)}
          className="flex min-w-0 items-center gap-2 overflow-x-auto no-scrollbar text-left text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition"
          title="Upravit parametry jídelníčku"
        >
          <span className="inline-flex shrink-0 items-center gap-1">
            <UserRound className="h-3.5 w-3.5 text-[var(--brand-700)]" />
            <span>
              {profile.persons} {profile.persons === 1 ? 'os.' : 'os.'}
            </span>
          </span>
          <span className="text-[var(--text-faint)]">·</span>
          <span className="inline-flex shrink-0 items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5 text-[var(--text-faint)]" />
            <span>{profile.days}d</span>
          </span>
          <span className="text-[var(--text-faint)]">·</span>
          <span className="inline-flex shrink-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-[var(--text-faint)]" />
            <span className="max-w-[110px] truncate">{(profile.location || 'Celá ČR').split(' (')[0]}</span>
          </span>
          <span className="hidden sm:inline text-[var(--text-faint)]">·</span>
          <span className="hidden sm:inline-flex shrink-0 items-center gap-1">
            <Utensils className="h-3.5 w-3.5 text-[var(--text-faint)]" />
            <span>{profile.cookOnceEatTwice ? 'Oběd na 2 dny' : 'Denně čerstvé'}</span>
          </span>
        </button>

        {onNavigateShopping && (
          <button
            type="button"
            onClick={onNavigateShopping}
            className="ml-auto inline-flex min-h-[34px] shrink-0 items-center gap-2 rounded-full bg-[var(--brand-50)] px-3 py-1 text-xs font-semibold text-[var(--brand-700)] transition hover:brightness-95 active:scale-95"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span className="tabular-nums">
              <AnimatedNumber value={shopPreview.total} format={(v) => czk(v)} />
            </span>
            {shopPreview.savings > 0 && (
              <span className="hidden sm:inline text-[11px] opacity-80 tabular-nums">
                (−{czk(shopPreview.savings)})
              </span>
            )}
            <span className="rounded-full bg-[var(--brand-600)] px-1.5 py-px text-[10px] font-bold text-white tabular-nums">
              {shopPreview.items.length}
            </span>
            <ChevronRight className="h-3.5 w-3.5 opacity-70" />
          </button>
        )}
      </div>

      {/* Upozornění / validace */}
      {plan.issues.filter((i) => i.level !== 'info').length > 0 && (
        <div className="space-y-1.5 rounded-2xl bg-[var(--accent-amber-bg)] p-3.5 text-xs font-medium text-[var(--accent-amber-fg)] sm:text-sm">
          {plan.issues
            .filter((i) => i.level !== 'info')
            .map((iss, idx) => (
              <p key={idx} className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {iss.message}
              </p>
            ))}
        </div>
      )}

      {/* Horizontální přepínač dnů s plovoucím layoutId indikátorem */}
      <div role="tablist" aria-label="Dny v týdnu" className="day-tablist gap-1.5 pb-1">
        {plan.days.map((d, idx) => {
          const active = d.day === safeDay;
          const dayName = CZECH_DAYS[idx % 7];
          const dayShort = CZECH_DAYS_SHORT[idx % 7];

          return (
            <button
              key={d.day}
              ref={(el) => {
                tabRefs.current[d.day] = el;
              }}
              type="button"
              role="tab"
              id={`day-tab-${d.day}`}
              aria-selected={active}
              onClick={() => selectDay(d.day)}
              className={cx(
                'day-tab relative min-w-[94px] min-h-[52px] rounded-[20px] px-3.5 py-2 text-left transition-colors',
                active
                  ? 'text-white'
                  : 'bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]',
              )}
            >
              {active && (
                <motion.span
                  layoutId="plan-day-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-[20px] bg-[var(--brand-600)] shadow-xs"
                />
              )}
              <div className="relative z-10 flex items-center gap-1.5">
                <span className="text-sm font-bold">{dayName}</span>
                <span className="hidden sm:inline text-[11px] opacity-75 font-normal">({dayShort})</span>
              </div>
              <div
                className={cx(
                  'relative z-10 text-[11px] tabular-nums mt-0.5',
                  active ? 'text-white/85' : 'text-[var(--text-muted)]',
                )}
              >
                {num(d.totals.kcal)} kcal · {czk(d.cost)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Obsah dne s podporou swipe gesta doleva/doprava */}
      {hasEmptyMeals ? (
        <div className="card flex flex-col items-center justify-center p-8 text-center sm:p-12">
          <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--accent-amber-bg)] text-[var(--accent-amber-fg)]">
            <Search className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-[var(--text-main)]">Pro zadané filtry jsme nenašli žádná jídla</h3>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
            Pravděpodobně máte v blacklistu vyloučeno příliš mnoho surovin nebo odškrtané obchody bez kompletního receptu.
          </p>
          {onResetFilters && (
            <button type="button" onClick={onResetFilters} className="btn-primary mt-5">
              <RotateCcw className="h-4 w-4" />
              Obnovit výchozí filtry
            </button>
          )}
        </div>
      ) : (
        <motion.div
          style={{ touchAction: 'pan-y' }}
          onPanEnd={handleSwipePanEnd}
        >
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={safeDay}
              custom={direction}
              role="tabpanel"
              aria-labelledby={`day-tab-${safeDay}`}
              initial={{ opacity: 0, x: direction * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -24 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32, mass: 0.8 }}
              className="space-y-4"
            >
              <DaySummary day={currentDay} targets={plan.targets} persons={profile.persons} />

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {currentDay.meals.map((meal, idx) => (
                  <div key={meal.slot} className="flex">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.div
                        key={meal.recipeId}
                        initial={{ opacity: 0, y: 10, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 30, delay: staggerDelay(idx, 0.045) }}
                        className="flex w-full"
                      >
                        <MealCard
                          meal={meal}
                          dayNum={currentDay.day}
                          persons={profile.persons}
                          isFavorite={favIds.has(meal.recipeId) || !!meal.isCustom || !!meal.isFavorite}
                          onToggleFavorite={onToggleFavorite}
                          isHidden={hiddenIds.has(meal.recipeId)}
                          onToggleHide={onToggleHide}
                          onSwap={onSwapMeal ? () => onSwapMeal(currentDay.day, meal.slot) : undefined}
                        />
                      </motion.div>
                    </AnimatePresence>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}

      {/* Sheet preferencí */}
      <AnimatePresence>
        {showPreferences && onProfile && (
          <PreferencesModal
            profile={profile}
            onProfile={onProfile}
            onClose={() => setShowPreferences(false)}
            onRegenerate={onRegenerate}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
