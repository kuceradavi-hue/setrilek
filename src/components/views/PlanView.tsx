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
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { Deal, MealPlan, MealSlot, UserProfile } from '../../types';
import { trackEvent } from '../../lib/analytics';
import { cx, czk, num } from '../../lib/format';
import { springInterruptible, springSnappy, useAppReducedMotion } from '../../lib/motion';
import { buildPlanPdfHtml } from '../../lib/pdfExport';
import { planSaleShare } from '../../lib/planner';
import { resolveCookingMode, resolveMealPrepDays } from '../../lib/presets';
import type { ShoppingSummary } from '../../lib/shopping';
import { AnimatedNumber } from '../AnimatedNumber';
import { BestStoreCard } from '../BestStoreCard';
import { DaySummary } from '../DaySummary';
import { SetrilekMascot } from '../DishMedallion';
import { MealCard } from '../MealCard';

const PdfPreviewModal = lazy(() =>
  import('../PdfPreviewModal').then((m) => ({ default: m.PdfPreviewModal })),
);

const CZECH_DAYS = ['Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota', 'Neděle'];
const CZECH_DAYS_SHORT = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];

export function PlanView({
  plan,
  profile,
  deals,
  seed,
  isActive = true,
  hidePantryStaples = false,
  onRegenerate,
  onSwapMeal,
  onToggleFavorite,
  onTogglePin,
  onToggleHide,
  onSelectStores,
  onResetFilters,
  onNavigateShopping,
  onNavigateProfile,
  shopSummary,
  generating,
}: {
  plan: MealPlan;
  profile: UserProfile;
  deals: Deal[];
  seed: number;
  isActive?: boolean;
  hidePantryStaples?: boolean;
  onRegenerate: () => void;
  onSwapMeal?: (dayNum: number, slot: MealSlot) => void;
  onToggleFavorite?: (recipeId: string) => void;
  onTogglePin?: (slot: MealSlot, recipeId: string) => void;
  onToggleHide?: (recipeId: string) => void;
  onSelectStores?: (stores: string[]) => void;
  onResetFilters?: () => void;
  onNavigateShopping?: () => void;
  onNavigateProfile?: () => void;
  shopSummary: ShoppingSummary;
  generating: boolean;
}) {
  const [activeDay, setActiveDay] = useState(1);
  const [direction, setDirection] = useState(1);
  const [edgeBounce, setEdgeBounce] = useState(0);
  const [compactSummary, setCompactSummary] = useState(false);
  const [pdfHtml, setPdfHtml] = useState<string | null>(null);
  const summaryAnchorRef = useRef<HTMLDivElement | null>(null);
  const edgeBounceTimerRef = useRef<number | null>(null);
  const prefersReducedMotion = useAppReducedMotion();

  useEffect(() => {
    return () => {
      if (edgeBounceTimerRef.current !== null) {
        window.clearTimeout(edgeBounceTimerRef.current);
      }
    };
  }, []);

  const safeDay = Math.min(activeDay, plan.days.length || 1);
  const currentDay = plan.days.find((d) => d.day === safeDay) ?? plan.days[0];
  const saleShare = useMemo(() => planSaleShare(plan), [plan]);
  const shopPreview = shopSummary;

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
      } else if (!prefersReducedMotion) {
        // Jemný pružný doraz na prvním / posledním dni
        if (edgeBounceTimerRef.current !== null) {
          window.clearTimeout(edgeBounceTimerRef.current);
        }
        setEdgeBounce(dx > 0 ? 14 : -14);
        edgeBounceTimerRef.current = window.setTimeout(() => {
          edgeBounceTimerRef.current = null;
          setEdgeBounce(0);
        }, 170);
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

  const visibleIssues = useMemo(() => {
    const raw = plan.issues.filter((i) => i.level !== 'info').map((i) => i.message);
    const unique = Array.from(new Set(raw));
    const dayIssues = unique.filter((m) => /^Den \d+:\s*/.test(m));
    const otherIssues = unique.filter((m) => !/^Den \d+:\s*/.test(m));
    if (dayIssues.length > 2) {
      const sample = dayIssues[0].replace(/^Den \d+:\s*/, '');
      return [
        ...otherIssues,
        `U ${dayIssues.length} ze ${plan.days.length} dnů vychází odchylka od cíle (např. ${sample})`,
      ];
    }
    return unique;
  }, [plan.issues, plan.days.length]);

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
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold leading-tight text-[var(--text-main)] sm:text-[26px]">
              Jídelníček ze slev
            </h1>
            {favCountInPlan > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-rose-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-rose-fg)]">
                <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                {favCountInPlan}×
              </span>
            )}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)] sm:text-sm">
            <span className="font-semibold text-[var(--brand-700)] tabular-nums">
              {Math.round(saleShare * 100)} % nákupu v akci
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{num(plan.targets.kcal)} kcal/den</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            className="btn-ghost h-10 min-h-[40px] w-10 px-0 sm:w-auto sm:px-3.5 text-xs"
            onClick={() => {
              trackEvent('pdf_exported', 'plan');
              setPdfHtml(buildPlanPdfHtml(plan, profile, { shopSummary }));
            }}
            aria-label="Náhled a export receptů do PDF"
            title="Náhled a export receptů do PDF"
          >
            <FileDown className="h-4 w-4 text-[var(--brand-700)]" />
            <span className="hidden sm:inline">PDF</span>
          </button>
          <button
            type="button"
            className="btn-primary h-10 min-h-[42px] px-4 sm:px-5 text-xs"
            onClick={onRegenerate}
            disabled={generating}
          >
            <Shuffle className={cx('h-4 w-4 transition-opacity', generating && 'animate-pulse opacity-65')} aria-hidden="true" />
            <span>Jiná varianta</span>
          </button>
        </div>
      </div>

      {/* Čistá souhrnná týdenní karta s medově zlatou úsporou + přímé přepnutí do profilu/nákupu */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-2">
          <button
            type="button"
            onClick={onNavigateProfile}
            disabled={!onNavigateProfile}
            className="inline-flex min-h-[32px] min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar text-left text-xs font-medium text-[var(--text-muted)] transition hover:text-[var(--text-main)] active:scale-[0.98] disabled:cursor-default"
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
              <span>
                {(() => {
                  const mode = resolveCookingMode(profile);
                  if (mode === 'meal-prep') {
                    const mpDays = resolveMealPrepDays(profile);
                    return `Meal prep (${mpDays} ${mpDays < 5 ? 'dny' : 'dní'})`;
                  }
                  return mode === 'cook-once' ? 'Oběd na 2 dny' : 'Denně čerstvé';
                })()}
              </span>
            </span>
            {onNavigateProfile && (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-faint)]" aria-hidden="true" />
            )}
          </button>

          {onNavigateShopping && (
            <button
              type="button"
              onClick={onNavigateShopping}
              className="hidden min-h-[32px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-main)] transition hover:opacity-85 active:scale-95 sm:inline-flex"
            >
              <ShoppingCart className="h-3.5 w-3.5 text-[var(--brand-700)]" aria-hidden="true" />
              <span>Seznam ({shopPreview.items.length})</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onNavigateShopping}
          disabled={!onNavigateShopping}
          className="grid w-full grid-cols-3 divide-x divide-[var(--border-hairline)] px-2 py-3 text-left transition hover:bg-[var(--bg-elevated)] active:scale-[0.995] disabled:cursor-default tabular-nums sm:px-3"
          title="Otevřít nákupní seznam"
        >
          <div className="px-2 sm:px-3">
            <div className="text-[11px] font-medium text-[var(--text-faint)]">
              Nákup na {profile.days} {profile.days === 1 ? 'den' : profile.days < 5 ? 'dny' : 'dní'}
            </div>
            <div className="font-display mt-0.5 text-base font-bold text-[var(--text-main)] sm:text-lg">
              <AnimatedNumber value={shopPreview.total} duration={0.25} format={(v) => czk(v)} />
            </div>
          </div>
          <div className="px-2 sm:px-3">
            <div className="text-[11px] font-medium text-[var(--text-faint)]">Ušetříš</div>
            {shopPreview.savings > 0 ? (
              <span className="mt-0.5 inline-flex items-center rounded-full bg-[var(--gold-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--gold-text)] sm:text-sm">
                −<AnimatedNumber value={shopPreview.savings} duration={0.25} format={(v) => czk(v)} />
              </span>
            ) : (
              <div className="font-display mt-0.5 text-base font-bold text-[var(--text-muted)] sm:text-lg">0 Kč</div>
            )}
          </div>
          <div className="px-2 text-right sm:px-3">
            <div className="text-[11px] font-medium text-[var(--text-faint)]">Denní průměr</div>
            <div className="font-display mt-0.5 text-sm font-bold text-[var(--text-main)] sm:text-base">
              {num(plan.targets.kcal)} kcal
            </div>
          </div>
        </button>
      </div>

      {/* Porovnání: Který 1 obchod je tento týden nejvýhodnější */}
      {onSelectStores && !generating && (
        <BestStoreCard
          profile={profile}
          deals={deals}
          seed={seed}
          isActive={isActive}
          hidePantryStaples={hidePantryStaples}
          activeShopSummary={shopSummary}
          onSelectStores={onSelectStores}
        />
      )}

      {/* Upozornění / validace (deduplikovaná a bez tapety opakujících se dnů) */}
      {visibleIssues.length > 0 && (
        <div className="space-y-1.5 rounded-2xl bg-[var(--accent-amber-bg)] p-3.5 text-xs font-medium text-[var(--accent-amber-fg)] sm:text-sm">
          {visibleIssues.map((msg) => (
            <p key={msg} className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{msg}</span>
            </p>
          ))}
        </div>
      )}

      {/* Vzdušný kalendářový přepínač dnů (Hlavička V1) bez těžkých rámečků */}
      <div role="tablist" aria-label="Dny v týdnu" className="day-tablist gap-1.5 pb-1 md:grid md:grid-cols-7 md:overflow-visible md:pb-0">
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
                'day-tab relative min-w-[76px] min-h-[54px] rounded-[18px] px-2.5 py-2 text-center transition-[background-color,color,transform,box-shadow] duration-150 active:scale-[0.97] md:min-w-0',
                active
                  ? 'bg-[var(--brand-700)] text-white shadow-[0_8px_18px_-6px_rgba(32,69,48,0.42)] dark:bg-[var(--brand-600)]'
                  : 'bg-transparent text-[var(--text-main)] hover:bg-[var(--bg-card)]',
              )}
            >
              <div
                className={cx(
                  'text-[11px] font-semibold tracking-wide',
                  active ? 'text-[var(--gold)]' : 'text-[var(--text-faint)]',
                )}
              >
                <span className="md:hidden">{dayShort}</span>
                <span className="hidden md:inline">{dayName}</span>
              </div>
              <div
                className={cx(
                  'font-display mt-0.5 truncate text-sm font-bold tabular-nums',
                  active ? 'text-white' : 'text-[var(--text-main)]',
                )}
              >
                {czk(d.cost)}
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
            <DaySummary day={currentDay} targets={plan.targets} persons={profile.persons} />
          </motion.div>

          <motion.div
            key={safeDay}
            role="tabpanel"
            aria-labelledby={`day-tab-${safeDay}`}
            initial={prefersReducedMotion ? false : { opacity: 0.4, x: direction * 12 }}
            animate={{ opacity: 1, x: edgeBounce }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : edgeBounce !== 0
                  ? springSnappy
                  : springInterruptible
            }
            className="grid grid-cols-1 gap-4 overflow-x-clip md:grid-cols-2"
          >
            {currentDay.meals.map((meal) => {
              const isSpotlight = meal.slot === 'lunch';
              return (
                <div
                  key={meal.slot}
                  className={cx('relative flex w-full', isSpotlight && 'md:col-span-2')}
                >
                  <MealCard
                    meal={meal}
                    featured={isSpotlight}
                    dayNum={currentDay.day}
                    persons={profile.persons}
                    isFavorite={favIds.has(meal.recipeId) || !!meal.isCustom || !!meal.isFavorite}
                    onToggleFavorite={onToggleFavorite}
                    isPinned={profile.pinnedRecipes?.[meal.slot] === meal.recipeId}
                    onTogglePin={onTogglePin ? () => onTogglePin(meal.slot, meal.recipeId) : undefined}
                    isHidden={hiddenIds.has(meal.recipeId)}
                    onToggleHide={onToggleHide}
                    onSwap={
                      onSwapMeal
                        ? () => onSwapMeal(currentDay.day, meal.slot)
                        : undefined
                    }
                  />
                </div>
              );
            })}
          </motion.div>
        </motion.div>
      )}

      <Suspense fallback={null}>
        <AnimatePresence>
          {pdfHtml && (
            <PdfPreviewModal
              title="Jídelníček a recepty (PDF)"
              html={pdfHtml}
              onClose={() => setPdfHtml(null)}
            />
          )}
        </AnimatePresence>
      </Suspense>
    </div>
  );
}
