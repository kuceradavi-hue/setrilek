import {
  Ban,
  CalendarDays,
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Flame,
  Minus,
  Plus,
  Refrigerator,
  Sparkles,
  Store,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
  type PanInfo,
} from 'motion/react';
import { type ReactNode, useEffect, useState } from 'react';
import type { CookingMode, DietType, GoalPreset, MealsPerDay, UserProfile } from '../types';
import type { Page } from './Sidebar';
import { BrandMark } from './DishMedallion';
import { OnboardingFridge } from './OnboardingFridge';
import { DIET_CONFIG, QUICK_BLACKLIST } from '../lib/blacklist';
import { cx, num } from '../lib/format';
import { haptic, useAppReducedMotion } from '../lib/motion';
import {
  ALL_STORES,
  GOAL_PRESETS,
  KCAL_PRESETS,
  STORE_DOT,
  resolveCookingMode,
  resolveMealPrepDays,
} from '../lib/presets';

interface OnboardingModalProps {
  profile: UserProfile;
  onProfile: (patch: Partial<UserProfile>) => void;
  onFinish: (targetPage?: Page) => void;
}

const TOTAL_STEPS = 6;

const STEP_META = [
  {
    kicker: 'Krok 1 z 6',
    title: 'Denní příjem a způsob stravování',
    subtitle: 'Podle cíle nastavíme kalorie i vyvážené makra.',
    Icon: Flame,
  },
  {
    kicker: 'Krok 2 z 6',
    title: 'Pro kolik osob a na jak dlouho',
    subtitle: 'Přesné gramáže porcí a délka nákupního seznamu.',
    Icon: Users,
  },
  {
    kicker: 'Krok 3 z 6',
    title: 'Jak nejraději vaříš',
    subtitle: 'Každý den čerstvě, nebo chytře do krabiček?',
    Icon: ChefHat,
  },
  {
    kicker: 'Krok 4 z 6',
    title: 'Ve kterých obchodech nakupuješ',
    subtitle: 'Vyber řetězce, ze kterých chceš hlídat akční letáky.',
    Icon: Store,
  },
  {
    kicker: 'Krok 5 z 6',
    title: 'Co nejíš nebo nesmíš',
    subtitle: 'Označené suroviny se v jídelníčku nikdy neobjeví.',
    Icon: Ban,
  },
  {
    kicker: 'Krok 6 z 6',
    title: 'Co už máš doma v lednici',
    subtitle: 'Otevři lednici, přidej zásoby a odečteme je z nákupu.',
    Icon: Refrigerator,
  },
] as const;

const DECK_SPRING = { type: 'spring' as const, stiffness: 310, damping: 28, mass: 0.85 };
const TAP_SPRING = { type: 'spring' as const, stiffness: 520, damping: 32 };

const CARD_VARIANTS = {
  enter: (dir: number) =>
    dir > 0
      ? { opacity: 0.72, scale: 0.945, y: 16, x: 0, rotate: 0 }
      : { opacity: 0, scale: 0.96, y: -4, x: -240, rotate: -10 },
  center: {
    opacity: 1,
    scale: 1,
    y: 0,
    x: 0,
    rotate: 0,
    transition: DECK_SPRING,
  },
  exit: (dir: number) =>
    dir > 0
      ? {
          opacity: 0,
          x: -380,
          y: -12,
          rotate: -16,
          scale: 0.95,
          transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] as const },
        }
      : {
          opacity: 0,
          scale: 0.945,
          y: 18,
          x: 0,
          rotate: 0,
          transition: { duration: 0.24, ease: [0.32, 0.72, 0, 1] as const },
        },
};

const REDUCED_VARIANTS = {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { duration: 0.16 } },
  exit: { opacity: 0, transition: { duration: 0.14 } },
};

interface SwipeCardProps {
  step: number;
  direction: number;
  reduced: boolean;
  deckPull: MotionValue<number>;
  onSwipeNext: () => void;
  onSwipePrev: () => void;
  children: ReactNode;
}

function SwipeCard({
  step,
  direction,
  reduced,
  deckPull,
  onSwipeNext,
  onSwipePrev,
  children,
}: SwipeCardProps) {
  // Každá karta má vlastní x MotionValue — při odletu nikdy neskáče zpět na 0
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-11, 0, 11]);
  const nextBadgeOpacity = useTransform(x, [-120, -34, 0], [1, 0.45, 0]);
  const prevBadgeOpacity = useTransform(x, [0, 34, 120], [0, 0.45, 1]);

  const handleDrag = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (reduced) return;
    deckPull.set(Math.min(1, Math.abs(info.offset.x) / 170));
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    deckPull.set(0);
    const swipeThreshold = 76;
    if (info.offset.x < -swipeThreshold || info.velocity.x < -420) {
      onSwipeNext();
    } else if (info.offset.x > swipeThreshold || info.velocity.x > 420) {
      onSwipePrev();
    }
  };

  return (
    <motion.section
      custom={direction}
      variants={reduced ? REDUCED_VARIANTS : CARD_VARIANTS}
      initial="enter"
      animate="center"
      exit="exit"
      drag={reduced ? false : 'x'}
      dragDirectionLock
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.55}
      style={reduced ? undefined : { x, rotate }}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      className="relative z-20 flex max-h-[calc(100dvh-13.5rem)] flex-col overflow-y-auto overscroll-contain rounded-[32px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[0_24px_56px_-18px_rgba(21,24,22,0.22)] sm:p-6 touch-pan-y"
    >
      {/* Tinder-style swipe štítky při tažení prstem */}
      {!reduced && (
        <>
          <motion.span
            aria-hidden="true"
            style={{ opacity: nextBadgeOpacity }}
            className="pointer-events-none absolute top-5 right-5 z-30 inline-flex items-center gap-1 rounded-full bg-[var(--brand-600)] px-3 py-1 text-xs font-bold text-white shadow-sm"
          >
            {step < TOTAL_STEPS - 1 ? 'Další' : 'Hotovo'}
            <ChevronRight className="h-3.5 w-3.5" />
          </motion.span>
          {step > 0 && (
            <motion.span
              aria-hidden="true"
              style={{ opacity: prevBadgeOpacity }}
              className="pointer-events-none absolute top-5 left-5 z-30 inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold text-[var(--text-main)] ring-1 ring-[var(--border-hairline)] shadow-sm"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Zpět
            </motion.span>
          )}
        </>
      )}
      {children}
    </motion.section>
  );
}

export function OnboardingModal({ profile, onProfile, onFinish }: OnboardingModalProps) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [customBan, setCustomBan] = useState('');
  const reduced = useAppReducedMotion();

  // Sdílená pružinová fyzika pro spodní karty v balíčku při tažení vrchní karty
  const deckPull = useMotionValue(0);
  const smoothPull = useSpring(deckPull, { stiffness: 320, damping: 28 });
  const back1Scale = useTransform(smoothPull, [0, 1], [0.945, 0.992]);
  const back1Y = useTransform(smoothPull, [0, 1], [16, 3]);
  const back1Opacity = useTransform(smoothPull, [0, 1], [0.76, 0.96]);

  const back2Scale = useTransform(smoothPull, [0, 1], [0.89, 0.94]);
  const back2Y = useTransform(smoothPull, [0, 1], [30, 17]);
  const back2Opacity = useTransform(smoothPull, [0, 1], [0.42, 0.72]);

  const cookingMode = resolveCookingMode(profile);
  const mealPrepDays = resolveMealPrepDays(profile);

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, next));
    if (clamped === step) return;
    haptic(8);
    deckPull.set(0);
    setDirection(clamped > step ? 1 : -1);
    setStep(clamped);
  };

  const finish = (targetPage: Page = 'plan') => {
    haptic(12);
    onFinish(targetPage);
  };

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finish('plan');
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' && step < TOTAL_STEPS - 1) goTo(step + 1);
      if (e.key === 'ArrowLeft' && step > 0) goTo(step - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  const toggleStore = (store: string) => {
    haptic(6);
    const exists = profile.stores.includes(store);
    if (exists && profile.stores.length <= 1) return;
    const next = exists ? profile.stores.filter((s) => s !== store) : [...profile.stores, store];
    onProfile({ stores: next });
  };

  const toggleBlacklist = (item: string) => {
    haptic(6);
    const exists = profile.blacklist.includes(item);
    const next = exists ? profile.blacklist.filter((x) => x !== item) : [...profile.blacklist, item];
    onProfile({ blacklist: next });
  };

  const addCustomBlacklist = () => {
    const val = customBan.trim().toLowerCase();
    if (!val) return;
    if (!profile.blacklist.includes(val)) {
      onProfile({ blacklist: [...profile.blacklist, val] });
    }
    setCustomBan('');
    haptic(6);
  };

  const setCooking = (mode: CookingMode) => {
    haptic(6);
    onProfile({
      cookingMode: mode,
      cookOnceEatTwice: mode === 'cook-once',
    });
  };

  const meta = STEP_META[step];
  const StepIcon = meta.Icon;
  const nextMeta = step < TOTAL_STEPS - 1 ? STEP_META[step + 1] : null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-main)]"
    >
      {/* Jemná atmosférická záře na pozadí (lesní zelená + teplá zlatá) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[44vh] opacity-85"
        style={{
          background:
            'radial-gradient(95% 85% at 50% -10%, color-mix(in srgb, var(--brand-500) 20%, transparent) 0%, color-mix(in srgb, var(--gold) 8%, transparent) 48%, transparent 100%)',
        }}
      />

      {/* Horní celoobrazovková lišta s logem a animovaným 6-dílným progress barem */}
      <header className="relative z-10 mx-auto w-full max-w-lg shrink-0 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <div className="mb-3.5 grid grid-cols-6 gap-1.5" role="tablist" aria-label="Kroky nastavení">
          {STEP_META.map((s, idx) => {
            const done = idx < step;
            const current = idx === step;
            return (
              <button
                key={s.kicker}
                type="button"
                role="tab"
                aria-selected={current}
                aria-label={s.title}
                onClick={() => goTo(idx)}
                className="group cursor-pointer py-1"
              >
                <span className="relative block h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                  <motion.span
                    initial={false}
                    animate={{ scaleX: done || current ? 1 : 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                    style={{ transformOrigin: 'left center' }}
                    className={cx(
                      'absolute inset-0 rounded-full',
                      current
                        ? 'bg-gradient-to-r from-[var(--brand-600)] to-[var(--gold)]'
                        : 'bg-[var(--brand-600)]',
                    )}
                  />
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold leading-tight text-[var(--text-main)]">Šetřílek</p>
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                {meta.kicker} · potáhni kartou nebo klepni
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => finish('plan')}
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[var(--bg-card)] px-3.5 text-xs font-semibold text-[var(--text-muted)] ring-1 ring-[var(--border-hairline)] transition hover:text-[var(--text-main)] active:scale-95"
          >
            <span>Přeskočit</span>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Středová celoobrazovková scéna s fyzickým balíčkem Tinder kartiček */}
      <main className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col justify-center overflow-x-clip px-4 py-2 sm:px-5">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 22, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={DECK_SPRING}
          className="relative mx-auto w-full pb-8"
        >
          {/* 3. vrstva balíčku (hluboko vzadu) */}
          {step < TOTAL_STEPS - 2 && (
            <motion.div
              aria-hidden="true"
              style={
                reduced
                  ? { scale: 0.89, y: 30, opacity: 0.42 }
                  : { scale: back2Scale, y: back2Y, opacity: back2Opacity }
              }
              className="pointer-events-none absolute inset-x-0 top-0 bottom-8 rounded-[32px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
            />
          )}

          {/* 2. vrstva balíčku — fyzicky stoupá a zvětšuje se při tažení horní karty */}
          {step < TOTAL_STEPS - 1 && (
            <motion.div
              aria-hidden="true"
              style={
                reduced
                  ? { scale: 0.945, y: 16, opacity: 0.76 }
                  : { scale: back1Scale, y: back1Y, opacity: back1Opacity }
              }
              className="pointer-events-none absolute inset-x-0 top-0 bottom-8 flex flex-col justify-end rounded-[32px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-md"
            >
              {nextMeta && (
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-faint)]">
                  <span>Další:</span>
                  <span className="truncate">{nextMeta.title}</span>
                </div>
              )}
            </motion.div>
          )}

          {/* Aktivní přední Tinder karta */}
          <AnimatePresence mode="popLayout" custom={direction} initial={false}>
            <SwipeCard
              key={step}
              step={step}
              direction={direction}
              reduced={reduced}
              deckPull={deckPull}
              onSwipeNext={() => (step < TOTAL_STEPS - 1 ? goTo(step + 1) : finish('plan'))}
              onSwipePrev={() => {
                if (step > 0) goTo(step - 1);
              }}
            >

              {/* Hlavička karty s jemnou animací ikony */}
              <div className="mb-5 flex items-start gap-3.5">
                <motion.span
                  initial={reduced ? false : { scale: 0.75, rotate: -10 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 22, delay: 0.05 }}
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--brand-50)] to-[var(--gold-soft)] text-[var(--brand-700)] ring-1 ring-[var(--border-hairline)]"
                >
                  <StepIcon className="h-5.5 w-5.5" aria-hidden="true" />
                </motion.span>
                <div className="min-w-0">
                  <h2
                    id="onboarding-title"
                    className="font-display text-xl font-extrabold leading-tight tracking-tight text-[var(--text-main)] sm:text-[22px]"
                  >
                    {meta.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)] sm:text-[13px]">
                    {meta.subtitle}
                  </p>
                </div>
              </div>

              {/* KARTA 1: Denní příjem a způsob stravování */}
              {step === 0 && (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.06 }}
                  className="space-y-5"
                >
                  <div>
                    <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">Tvůj cíl</p>
                    <div className="grid grid-cols-3 gap-2">
                      {(['loss', 'maintain', 'gain'] as Exclude<GoalPreset, 'custom'>[]).map((g) => {
                        const active = profile.goal === g;
                        const preset = GOAL_PRESETS[g];
                        return (
                          <motion.button
                            key={g}
                            type="button"
                            whileTap={reduced ? undefined : { scale: 0.95 }}
                            transition={TAP_SPRING}
                            onClick={() => {
                              haptic(6);
                              onProfile({ goal: g, macros: preset.macros });
                            }}
                            className={cx(
                              'cursor-pointer rounded-2xl border px-2.5 py-3 text-center text-xs font-bold transition-colors',
                              active
                                ? 'border-[var(--brand-600)] bg-[var(--brand-600)] text-white shadow-sm'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-main)] hover:bg-[var(--bg-elevated)]',
                            )}
                          >
                            {preset.label}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-muted)]">Denní příjem</span>
                      <div className="flex items-center gap-2">
                        <motion.button
                          type="button"
                          whileTap={reduced ? undefined : { scale: 0.88 }}
                          onClick={() => {
                            haptic(6);
                            onProfile({ dailyKcal: Math.max(1200, profile.dailyKcal - 100) });
                          }}
                          aria-label="Snížit o 100 kcal"
                          className="grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-[var(--bg-card)] text-[var(--text-main)] ring-1 ring-[var(--border-hairline)]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </motion.button>
                        <motion.span
                          key={profile.dailyKcal}
                          initial={reduced ? false : { scale: 0.9, opacity: 0.6 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={TAP_SPRING}
                          className="font-display min-w-[88px] text-center text-base font-extrabold text-[var(--brand-700)] tabular-nums"
                        >
                          {num(profile.dailyKcal)} kcal
                        </motion.span>
                        <motion.button
                          type="button"
                          whileTap={reduced ? undefined : { scale: 0.88 }}
                          onClick={() => {
                            haptic(6);
                            onProfile({ dailyKcal: Math.min(4500, profile.dailyKcal + 100) });
                          }}
                          aria-label="Zvýšit o 100 kcal"
                          className="grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-[var(--bg-card)] text-[var(--text-main)] ring-1 ring-[var(--border-hairline)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </motion.button>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {KCAL_PRESETS.map((k) => {
                        const active = profile.dailyKcal === k;
                        return (
                          <motion.button
                            key={k}
                            type="button"
                            whileTap={reduced ? undefined : { scale: 0.94 }}
                            onClick={() => {
                              haptic(6);
                              onProfile({ dailyKcal: k });
                            }}
                            className={cx(
                              'cursor-pointer rounded-xl py-2 text-xs font-bold tabular-nums transition-colors',
                              active
                                ? 'bg-[var(--gold)] text-[var(--gold-ink)] shadow-xs'
                                : 'bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-main)]',
                            )}
                          >
                            {num(k)}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">Způsob stravování</p>
                    <div className="grid grid-cols-3 gap-2">
                      {(['omnivore', 'vegetarian', 'vegan'] as DietType[]).map((d) => {
                        const active = (profile.diet ?? 'omnivore') === d;
                        return (
                          <motion.button
                            key={d}
                            type="button"
                            whileTap={reduced ? undefined : { scale: 0.95 }}
                            onClick={() => {
                              haptic(6);
                              onProfile({ diet: d });
                            }}
                            className={cx(
                              'cursor-pointer rounded-2xl border px-2 py-3 text-center text-xs font-bold transition-colors',
                              active
                                ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-main)]',
                            )}
                          >
                            {DIET_CONFIG[d].label}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* KARTA 2: Pro kolik osob, kolik jídel denně a na jak dlouho */}
              {step === 1 && (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.06 }}
                  className="space-y-5"
                >
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Pro kolik osob vaříš
                    </p>
                    <div className="grid grid-cols-6 gap-2">
                      {[1, 2, 3, 4, 5, 6].map((p) => {
                        const active = profile.persons === p;
                        return (
                          <motion.button
                            key={p}
                            type="button"
                            whileTap={reduced ? undefined : { scale: 0.92 }}
                            onClick={() => {
                              haptic(6);
                              onProfile({ persons: p });
                            }}
                            className={cx(
                              'min-h-[46px] cursor-pointer rounded-2xl text-sm font-extrabold tabular-nums transition-colors',
                              active
                                ? 'bg-[var(--brand-600)] text-white shadow-sm'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-main)]',
                            )}
                          >
                            {p}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                      <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                      Kolik jídel denně
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {([3, 4, 5] as MealsPerDay[]).map((m) => {
                        const active = profile.mealsPerDay === m;
                        return (
                          <motion.button
                            key={m}
                            type="button"
                            whileTap={reduced ? undefined : { scale: 0.95 }}
                            onClick={() => {
                              haptic(6);
                              onProfile({ mealsPerDay: m });
                            }}
                            className={cx(
                              'cursor-pointer rounded-2xl border py-3.5 text-center transition-colors',
                              active
                                ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-main)]',
                            )}
                          >
                            <span className="block text-base font-extrabold tabular-nums">{m} jídla</span>
                            <span className="mt-0.5 block text-[10.5px] opacity-75">
                              {m === 3 ? 'Základ dne' : m === 4 ? '+ 1 svačina' : '+ 2 svačiny'}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      Na kolik dní sestavit jídelníček
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {[3, 5, 6, 7].map((d) => {
                        const active = profile.days === d;
                        return (
                          <motion.button
                            key={d}
                            type="button"
                            whileTap={reduced ? undefined : { scale: 0.94 }}
                            onClick={() => {
                              haptic(6);
                              onProfile({ days: d });
                            }}
                            className={cx(
                              'min-h-[46px] cursor-pointer rounded-2xl text-xs font-bold tabular-nums transition-colors',
                              active
                                ? 'bg-[var(--gold)] text-[var(--gold-ink)] shadow-xs'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-main)]',
                            )}
                          >
                            {d} {d < 5 ? 'dny' : 'dní'}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* KARTA 3: Styl vaření (Meal prep apod.) */}
              {step === 2 && (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.06 }}
                  className="space-y-3"
                >
                  {(
                    [
                      {
                        id: 'fresh',
                        title: 'Denně čerstvé',
                        desc: 'Každý den jiné jídlo a maximální pestrost.',
                      },
                      {
                        id: 'cook-once',
                        title: 'Oběd na 2 dny',
                        desc: 'Uvaříš větší porci oběda a druhý den ji jen ohřeješ.',
                      },
                      {
                        id: 'meal-prep',
                        title: 'Meal prep do krabiček',
                        desc: 'Navaříš najednou na více dní a ušetříš hodiny v kuchyni.',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = cookingMode === opt.id;
                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        whileTap={reduced ? undefined : { scale: 0.97 }}
                        onClick={() => setCooking(opt.id)}
                        className={cx(
                          'flex w-full cursor-pointer items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-colors',
                          active
                            ? 'border-[var(--brand-600)] bg-[var(--brand-50)] shadow-xs'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-elevated)]',
                        )}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--text-main)]">{opt.title}</div>
                          <div className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                            {opt.desc}
                          </div>
                        </div>
                        <span
                          className={cx(
                            'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors',
                            active
                              ? 'border-[var(--brand-600)] bg-[var(--brand-600)] text-white'
                              : 'border-[var(--border-strong)] bg-[var(--bg-card)]',
                          )}
                        >
                          {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        </span>
                      </motion.button>
                    );
                  })}

                  <AnimatePresence initial={false}>
                    {cookingMode === 'meal-prep' && (
                      <motion.div
                        initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
                        animate={reduced ? { opacity: 1 } : { opacity: 1, height: 'auto', y: 0 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden"
                      >
                        <div className="rounded-2xl bg-[var(--gold-soft)] p-3.5">
                          <p className="mb-2 text-xs font-bold text-[var(--gold-text)]">
                            Na kolik dní vařit jednu várku?
                          </p>
                          <div className="grid grid-cols-4 gap-2">
                            {([2, 3, 4, 5] as const).map((d) => (
                              <motion.button
                                key={d}
                                type="button"
                                whileTap={reduced ? undefined : { scale: 0.94 }}
                                onClick={() => {
                                  haptic(6);
                                  onProfile({ mealPrepDays: d });
                                }}
                                className={cx(
                                  'min-h-[40px] cursor-pointer rounded-xl text-xs font-bold tabular-nums transition-colors',
                                  mealPrepDays === d
                                    ? 'bg-[var(--brand-700)] text-white shadow-xs'
                                    : 'bg-[var(--bg-card)] text-[var(--text-main)]',
                                )}
                              >
                                {d} {d < 5 ? 'dny' : 'dní'}
                              </motion.button>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}

              {/* KARTA 4: Supermarkety */}
              {step === 3 && (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.06 }}
                  className="grid grid-cols-2 gap-2.5"
                >
                  {ALL_STORES.map((store) => {
                    const selected = profile.stores.includes(store);
                    return (
                      <motion.button
                        key={store}
                        type="button"
                        aria-pressed={selected}
                        whileTap={reduced ? undefined : { scale: 0.95 }}
                        onClick={() => toggleStore(store)}
                        className={cx(
                          'flex min-h-[52px] cursor-pointer items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-sm font-bold transition-colors',
                          selected
                            ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)] shadow-xs'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]',
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full shadow-xs"
                            style={{ backgroundColor: STORE_DOT[store] ?? 'var(--brand-600)' }}
                            aria-hidden="true"
                          />
                          <span>{store}</span>
                        </span>
                        <span
                          className={cx(
                            'grid h-5 w-5 shrink-0 place-items-center rounded-full transition-colors',
                            selected ? 'bg-[var(--brand-600)] text-white' : 'bg-transparent',
                          )}
                        >
                          {selected && <Check className="h-3 w-3" strokeWidth={3} />}
                        </span>
                      </motion.button>
                    );
                  })}
                </motion.div>
              )}

              {/* KARTA 5: Co nejíš (Blacklist) */}
              {step === 4 && (
                <motion.div
                  initial={reduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.06 }}
                  className="space-y-4"
                >
                  <div className="flex flex-wrap gap-2">
                    {QUICK_BLACKLIST.map((item) => {
                      const active = profile.blacklist.includes(item);
                      return (
                        <motion.button
                          key={item}
                          type="button"
                          aria-pressed={active}
                          whileTap={reduced ? undefined : { scale: 0.93 }}
                          onClick={() => toggleBlacklist(item)}
                          className={cx(
                            'inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                            active
                              ? 'border-[var(--accent-rose-fg)] bg-[var(--accent-rose-bg)] text-[var(--accent-rose-fg)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-main)]',
                          )}
                        >
                          {active && <X className="h-3.5 w-3.5" aria-hidden="true" />}
                          <span>{item}</span>
                        </motion.button>
                      );
                    })}
                    {profile.blacklist
                      .filter((b) => !QUICK_BLACKLIST.includes(b))
                      .map((custom) => (
                        <motion.button
                          key={custom}
                          type="button"
                          whileTap={reduced ? undefined : { scale: 0.93 }}
                          onClick={() => toggleBlacklist(custom)}
                          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--accent-rose-fg)] bg-[var(--accent-rose-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-rose-fg)]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{custom}</span>
                        </motion.button>
                      ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addCustomBlacklist();
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={customBan}
                      onChange={(e) => setCustomBan(e.target.value)}
                      placeholder="Dopsat další (např. avokádo, celer)…"
                      aria-label="Dopsat vyloučenou surovinu"
                      className="min-h-[46px] flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-sm text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none focus:border-[var(--brand-500)]"
                    />
                    <motion.button
                      type="submit"
                      whileTap={reduced ? undefined : { scale: 0.92 }}
                      disabled={!customBan.trim()}
                      className="grid h-[46px] w-[46px] shrink-0 cursor-pointer place-items-center rounded-2xl bg-[var(--brand-600)] text-white transition disabled:opacity-40"
                      aria-label="Přidat vyloučenou surovinu"
                    >
                      <Plus className="h-5 w-5" />
                    </motion.button>
                  </form>
                </motion.div>
              )}

              {/* KARTA 6: Interaktivní lednice — Co už máš doma */}
              {step === 5 && (
                <OnboardingFridge
                  profile={profile}
                  onProfile={onProfile}
                  reduced={reduced}
                />
              )}
            </SwipeCard>
          </AnimatePresence>
        </motion.div>
      </main>

      {/* Spodní fixní ovládací lišta v dosahu palce */}
      <footer className="relative z-10 mx-auto flex w-full max-w-lg shrink-0 items-center justify-between gap-3 px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {step === 0 ? (
          <div className="text-xs font-medium text-[var(--text-faint)]">
            Vše lze kdykoliv upravit v Profilu
          </div>
        ) : (
          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.95 }}
            onClick={() => goTo(step - 1)}
            className="inline-flex min-h-[48px] cursor-pointer items-center gap-1 rounded-full bg-[var(--bg-card)] px-5 text-sm font-semibold text-[var(--text-main)] ring-1 ring-[var(--border-hairline)] shadow-xs transition hover:bg-[var(--bg-subtle)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Zpět
          </motion.button>
        )}

        {step < TOTAL_STEPS - 1 ? (
          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.96 }}
            onClick={() => goTo(step + 1)}
            className="btn-primary min-h-[48px] px-7 text-sm shadow-md"
          >
            Další
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </motion.button>
        ) : (
          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.96 }}
            onClick={() => finish('plan')}
            className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-b from-[#fae08c] to-[#f2c451] px-7 text-sm font-bold text-[var(--gold-ink)] shadow-[0_10px_24px_-6px_rgba(242,196,81,0.55)] transition hover:brightness-95"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Sestavit jídelníček
          </motion.button>
        )}
      </footer>
    </motion.div>
  );
}
