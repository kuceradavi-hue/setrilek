import {
  AlertTriangle,
  ArrowUp,
  CalendarDays,
  ChevronRight,
  FileDown,
  Heart,
  RotateCcw,
  ShoppingCart,
  Shuffle,
  UserRound,
  Utensils,
} from 'lucide-react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MealPlan, MealSlot, UserProfile } from '../../types';
import { cx, czk, num } from '../../lib/format';
import { springSnappy, useAppReducedMotion } from '../../lib/motion';
import { buildPlanPdfHtml } from '../../lib/pdfExport';
import { planSaleShare } from '../../lib/planner';
import { resolveCookingMode, resolveMealPrepDays } from '../../lib/presets';
import type { ShoppingSummary } from '../../lib/shopping';
import { AnimatedNumber } from '../AnimatedNumber';
import { DaySummary } from '../DaySummary';
import { SetrilekMascot } from '../DishMedallion';
import { MealCard } from '../MealCard';
import { PdfPreviewModal } from '../PdfPreviewModal';

const CZECH_DAYS = ['Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota', 'Neděle'];
const CZECH_DAYS_SHORT = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];

export function PlanView({
  plan,
  profile,
  onRegenerate,
  onSwapMeal,
  onToggleFavorite,
  onToggleHide,
  onProfile: _onProfile,
  onResetFilters,
  onNavigateShopping,
  onNavigateProfile,
  shopSummary,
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
  shopSummary: ShoppingSummary;
  generating: boolean;
}) {
  const [activeDay, setActiveDay] = useState(1);
  const [direction, setDirection] = useState(1);
  const [compactSummary, setCompactSummary] = useState(false);
  const [pdfHtml, setPdfHtml] = useState<string | null>(null);
  const summaryAnchorRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useAppReducedMotion();

  const safeDay = Math.min(activeDay, plan.days.length || 1);
  const currentDay = plan.days.find((d) => d.day === safeDay) ?? plan.days[0];
  const saleShare = useMemo(() => planSaleShare(plan), [plan]);
  const shopPreview = shopSummary;
  const avgDailyKcal = useMemo(() => {
    if (plan.days.length === 0) return plan.targets.kcal;
    return Math.round(plan.days.reduce((sum, d) => sum + d.totals.kcal, 0) / plan.days.length);
  }, [plan.days, plan.targets.kcal]);
  const cookingModeLabel = useMemo(() => {
    const mode = resolveCookingMode(profile);
    if (mode === 'meal-prep') {
      const mpDays = resolveMealPrepDays(profile);
      return `Meal prep (${mpDays} ${mpDays < 5 ? 'dny' : 'dní'})`;
    }
    return mode === 'cook-once' ? 'Oběd na 2 dny' : 'Denně čerstvé';
  }, [profile]);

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

  useEffect(() => {
    if (generating || hasEmptyMeals) {
      setCompactSummary(false);
      return;
    }
    const el = summaryAnchorRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.boundingClientRect.height === 0) {
          setCompactSummary(false);
          return;
        }
        const scrolledPastTop = !entry.isIntersecting && entry.boundingClientRect.bottom < 72;
        setCompactSummary(scrolledPastTop);
      },
      { rootMargin: '-64px 0px 0px 0px', threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [safeDay, generating, hasEmptyMeals]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Kompaktní připnutý souhrn dne při odscrollování na mobilu */}
      <AnimatePresence>
        {compactSummary && !generating && !hasEmptyMeals && currentDay && (
          <motion.div
            key="mobile-compact-day-summary"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.96 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.96 }}
            transition={springSnappy}
            className="pointer-events-none fixed inset-x-0 top-[62px] z-20 px-4 md:hidden"
          >
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' })}
              aria-label={`Den ${currentDay.day}, ${num(currentDay.totals.kcal)} kcal, ${czk(currentDay.cost)}. Klepnutím přejdete na celý souhrn`}
              className="glass-pill pointer-events-auto mx-auto flex w-full max-w-md items-center justify-between gap-2 rounded-full px-3.5 py-2 text-xs transition-transform active:scale-[0.98]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 rounded-full bg-[var(--brand-600)] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  Den {currentDay.day}
                </span>
                <span className="shrink-0 font-semibold text-[var(--text-main)] tabular-nums">
                  <AnimatedNumber value={currentDay.cost} duration={0.25} format={(v) => czk(v)} />
                </span>
                <span className="truncate text-[11px] text-[var(--text-muted)] tabular-nums">
                  · <AnimatedNumber value={currentDay.totals.kcal} duration={0.25} format={(v) => `${num(v)} kcal`} />
                </span>
              </span>
              <span className="flex shrink-0 items-center text-[var(--text-muted)]">
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Kompaktní hlavička */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-main)] sm:text-2xl">
              Jídelníček ze slev
            </h1>
            {favCountInPlan > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-rose-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-rose-fg)] tabular-nums">
                <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                {favCountInPlan}×
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            className="btn-ghost h-10 min-h-[40px] w-10 cursor-pointer px-0 sm:w-auto sm:px-3.5 text-xs"
            onClick={() => setPdfHtml(buildPlanPdfHtml(plan, profile, { shopSummary }))}
            aria-label="Náhled a export receptů do PDF"
            title="Náhled a export receptů do PDF"
          >
            <FileDown className="h-4 w-4 text-[var(--brand-700)]" />
            <span className="hidden sm:inline">PDF</span>
          </button>
          <button
            type="button"
            className="btn-primary h-10 min-h-[40px] cursor-pointer px-3.5 sm:px-4 text-xs"
            onClick={onRegenerate}
            disabled={generating}
          >
            <Shuffle className={cx('h-4 w-4 transition-opacity', generating && 'animate-pulse opacity-65')} aria-hidden="true" />
            <span>Jiná varianta</span>
          </button>
        </div>
      </div>

      {/* Karta týdenní bilance ve stylu Wise / Rohlík + rychlá zkratka nastavení */}
      <section className="card overflow-hidden" aria-label="Týdenní bilance jídelníčku">
        {/* Horní lišta: 3 parametry plánování (klikací do Profilu) + zkratka do Nákupu */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2 sm:px-4">
          <button
            type="button"
            onClick={onNavigateProfile}
            disabled={!onNavigateProfile}
            className="inline-flex min-h-[36px] min-w-0 cursor-pointer items-center gap-2 overflow-x-auto no-scrollbar rounded-full px-1 text-left text-xs font-medium text-[var(--text-muted)] transition hover:text-[var(--text-main)] active:scale-[0.98] disabled:cursor-default tabular-nums"
            title="Upravit režim vaření, dny a počet osob"
          >
            <span className="inline-flex shrink-0 items-center gap-1">
              <UserRound className="h-3.5 w-3.5 text-[var(--brand-700)]" aria-hidden="true" />
              <span>
                {profile.persons} {profile.persons === 1 ? 'osoba' : profile.persons < 5 ? 'osoby' : 'osob'}
              </span>
            </span>
            <span className="text-[var(--text-faint)]" aria-hidden="true">·</span>
            <span className="inline-flex shrink-0 items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5 text-[var(--text-faint)]" aria-hidden="true" />
              <span>
                {profile.days} {profile.days === 1 ? 'den' : profile.days < 5 ? 'dny' : 'dní'}
              </span>
            </span>
            <span className="text-[var(--text-faint)]" aria-hidden="true">·</span>
            <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--text-main)]">
              <Utensils className="h-3.5 w-3.5 text-[var(--brand-700)]" aria-hidden="true" />
              <span>{cookingModeLabel}</span>
            </span>
            {onNavigateProfile && (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-faint)]" aria-hidden="true" />
            )}
          </button>

          {onNavigateShopping && (
            <button
              type="button"
              onClick={onNavigateShopping}
              className="ml-auto hidden min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--brand-50)] px-3 py-1 text-xs font-semibold text-[var(--brand-700)] transition hover:brightness-95 active:scale-95 tabular-nums sm:inline-flex"
            >
              <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Košík</span>
              <span className="rounded-full bg-[var(--brand-600)] px-1.5 py-px text-[11px] font-semibold text-white">
                {shopPreview.items.length}
              </span>
            </button>
          )}
        </div>

        {/* Třísloupcová bilance: Odhad nákupu · Úspora v akcích · Denní průměr kalorií */}
        <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)]">
          <button
            type="button"
            onClick={onNavigateShopping}
            disabled={!onNavigateShopping}
            className="min-w-0 cursor-pointer px-2.5 py-3 text-left transition hover:bg-[var(--bg-elevated)] active:bg-[var(--bg-subtle)] disabled:cursor-default sm:px-4 sm:py-3.5"
          >
            <span className="block truncate text-[11px] font-medium text-[var(--text-muted)]">
              <span className="sm:hidden">Nákup</span>
              <span className="hidden sm:inline">Odhad nákupu</span>
            </span>
            <span className="mt-1 block truncate text-[15px] font-bold tracking-tight text-[var(--text-main)] tabular-nums sm:text-xl">
              <AnimatedNumber value={shopPreview.total} duration={0.25} format={(v) => czk(v)} />
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-[var(--text-faint)] tabular-nums">
              <span className="sm:hidden">{czk(shopPreview.perPersonPerDay)}/den</span>
              <span className="hidden sm:inline">{czk(shopPreview.perPersonPerDay)} / os. / den</span>
            </span>
          </button>

          <div className="min-w-0 px-2.5 py-3 sm:px-4 sm:py-3.5">
            <span className="block truncate text-[11px] font-medium text-[var(--text-muted)]">
              <span className="sm:hidden">Úspora</span>
              <span className="hidden sm:inline">Úspora v akcích</span>
            </span>
            <span className="mt-1 block truncate text-[15px] font-bold tracking-tight text-[var(--accent-mint-fg)] tabular-nums sm:text-xl">
              {shopPreview.savings >= 1 ? (
                <>
                  −<AnimatedNumber value={shopPreview.savings} duration={0.25} format={(v) => czk(v)} />
                </>
              ) : (
                '0 Kč'
              )}
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-[var(--text-faint)] tabular-nums">
              <span className="sm:hidden">{Math.round(saleShare * 100)} % v akci</span>
              <span className="hidden sm:inline">{Math.round(saleShare * 100)} % nákupu v akci</span>
            </span>
          </div>

          <div className="min-w-0 px-2.5 py-3 sm:px-4 sm:py-3.5">
            <span className="block truncate text-[11px] font-medium text-[var(--text-muted)]">
              Průměr / den
            </span>
            <span className="mt-1 flex items-baseline gap-1 truncate text-[15px] font-bold tracking-tight text-[var(--text-main)] tabular-nums sm:text-xl">
              <AnimatedNumber value={avgDailyKcal} duration={0.25} format={(v) => num(v)} />
              <span className="text-[11px] font-medium text-[var(--text-muted)] sm:text-xs">kcal</span>
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-[var(--text-faint)] tabular-nums">
              <span className="sm:hidden">Cíl {num(plan.targets.kcal)}</span>
              <span className="hidden sm:inline">Cíl {num(plan.targets.kcal)} kcal</span>
            </span>
          </div>
        </div>
      </section>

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

      {/* Přepínač dnů (Po–Ne) bez layoutId s okamžitou dotykovou odezvou */}
      <div role="tablist" aria-label="Dny v týdnu" className="day-tablist gap-1.5 pb-1 md:grid md:grid-cols-7 md:gap-2 md:overflow-visible md:pb-0">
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
              aria-label={`${dayName}, ${czk(d.cost)}, ${num(d.totals.kcal)} kcal`}
              onClick={() => selectDay(d.day)}
              className={cx(
                'day-tab relative min-w-[68px] min-h-[60px] cursor-pointer rounded-[18px] px-2.5 py-2 text-center transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.95] md:min-w-0 md:rounded-[20px] md:px-3 md:py-2.5 md:text-left',
                active
                  ? 'bg-[var(--brand-600)] text-white shadow-xs'
                  : 'bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]',
              )}
            >
              <div className="flex items-center justify-center gap-1 md:justify-between">
                <span className="text-xs font-bold md:hidden">{dayShort}</span>
                <span className="hidden truncate text-sm font-semibold md:inline">{dayName}</span>
                <span
                  className={cx(
                    'hidden text-[11px] font-medium tabular-nums lg:inline',
                    active ? 'text-white/75' : 'text-[var(--text-faint)]',
                  )}
                >
                  {d.day}.
                </span>
              </div>
              <div
                className={cx(
                  'mt-1 truncate text-xs font-bold tabular-nums',
                  active ? 'text-white' : 'text-[var(--brand-700)]',
                )}
              >
                {czk(d.cost)}
              </div>
              <div
                className={cx(
                  'truncate text-[11px] tabular-nums',
                  active ? 'text-white/80' : 'text-[var(--text-faint)]',
                )}
              >
                <span className="md:hidden">{num(d.totals.kcal)}</span>
                <span className="hidden md:inline">{num(d.totals.kcal)} kcal</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Obsah dne s podporou swipe gesta doleva/doprava nebo skeleton shimmer při generování */}
      {generating ? (
        <div className="space-y-4 fade-in-panel" aria-busy="true" aria-label="Sestavuji nový jídelníček">
          <div className="card flex items-center gap-3.5 px-4 py-3">
            <SetrilekMascot size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--text-main)]">Šetřílek skládá jídelníček ze slev…</p>
              <p className="text-xs text-[var(--text-muted)]">Ladím makra a vybírám nejvýhodnější suroviny</p>
            </div>
          </div>
          <div className="hero-surface p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 pb-4">
              <div className="h-6 w-28 rounded-full bg-white/15" />
              <div className="h-6 w-24 rounded-full bg-white/15" />
            </div>
            <div className="flex items-center gap-5 sm:gap-7">
              <div className="h-[108px] w-[108px] shrink-0 rounded-full border-8 border-white/20 skeleton-box !bg-white/10" />
              <div className="min-w-0 flex-1 space-y-3">
                <div className="h-3 w-full rounded-full skeleton-box !bg-white/20" />
                <div className="h-3 w-5/6 rounded-full skeleton-box !bg-white/20" />
                <div className="h-3 w-4/5 rounded-full skeleton-box !bg-white/20" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                style={{ '--stagger-idx': idx } as React.CSSProperties}
                className="card card-stagger flex flex-col justify-between p-5 min-h-[198px]"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 rounded-2xl skeleton-box shrink-0" />
                    <div className="h-6 w-32 rounded-full skeleton-box" />
                  </div>
                  <div className="mt-4 h-5 w-4/5 rounded-full skeleton-box" />
                  <div className="mt-3 flex gap-1.5">
                    <div className="h-6 w-16 rounded-full skeleton-box" />
                    <div className="h-6 w-14 rounded-full skeleton-box" />
                    <div className="h-6 w-14 rounded-full skeleton-box" />
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
                  <div className="h-5 w-20 rounded-full skeleton-box" />
                  <div className="h-8 w-24 rounded-full skeleton-box" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : hasEmptyMeals ? (
        <div className="card flex flex-col items-center justify-center p-8 text-center sm:p-12">
          <SetrilekMascot size="lg" className="mb-4" />
          <h3 className="text-lg font-semibold text-[var(--text-main)]">Pro zadané filtry jsme nenašli žádná jídla</h3>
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
          className="space-y-4 overflow-x-clip"
          style={{ touchAction: 'pan-y' }}
          onPanEnd={handleSwipePanEnd}
        >
          {/* Souhrn dne zůstává připojený bez remountu, takže čísla plynule přecházejí */}
          <motion.div
            ref={summaryAnchorRef}
            animate={
              prefersReducedMotion
                ? undefined
                : {
                    opacity: compactSummary ? 0.65 : 1,
                    scale: compactSummary ? 0.985 : 1,
                  }
            }
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            <DaySummary
              day={currentDay}
              dayName={CZECH_DAYS[(currentDay.day - 1) % 7]}
              targets={plan.targets}
              persons={profile.persons}
            />
          </motion.div>

          <motion.div
            key={safeDay}
            role="tabpanel"
            aria-labelledby={`day-tab-${safeDay}`}
            initial={prefersReducedMotion ? false : { opacity: 0, x: direction * 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 gap-4 overflow-x-clip md:grid-cols-2"
          >
            {currentDay.meals.map((meal) => (
              <div key={meal.slot} className="relative flex w-full">
                <MealCard
                  meal={meal}
                  dayNum={currentDay.day}
                  persons={profile.persons}
                  isFavorite={favIds.has(meal.recipeId) || !!meal.isCustom || !!meal.isFavorite}
                  onToggleFavorite={onToggleFavorite}
                  isHidden={hiddenIds.has(meal.recipeId)}
                  onToggleHide={onToggleHide}
                  onSwap={
                    onSwapMeal
                      ? () => onSwapMeal(currentDay.day, meal.slot)
                      : undefined
                  }
                />
              </div>
            ))}
          </motion.div>
        </motion.div>
      )}

      <AnimatePresence>
        {pdfHtml && (
          <PdfPreviewModal
            title="Jídelníček a recepty (PDF)"
            html={pdfHtml}
            onClose={() => setPdfHtml(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
