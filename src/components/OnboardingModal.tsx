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
  Store,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { useEffect, useState } from 'react';
import type { CookingMode, DietType, GoalPreset, MealsPerDay, UserProfile } from '../types';
import type { Page } from './Sidebar';
import { BrandMark } from './DishMedallion';
import { Sheet } from './Sheet';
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

const TOTAL_STEPS = 5;

const STEP_META = [
  { kicker: 'Karta 1 z 5 · Příjem & strava', title: 'Denní příjem a způsob stravování', Icon: Flame },
  { kicker: 'Karta 2 z 5 · Porce & délka', title: 'Pro kolik osob a na jak dlouho', Icon: Users },
  { kicker: 'Karta 3 z 5 · Styl vaření', title: 'Jak nejraději vaříš', Icon: ChefHat },
  { kicker: 'Karta 4 z 5 · Akční letáky', title: 'Ve kterých obchodech nakupuješ', Icon: Store },
  { kicker: 'Karta 5 z 5 · Co nejíš', title: 'Vyloučené suroviny a alergie', Icon: Ban },
] as const;

export function OnboardingModal({ profile, onProfile, onFinish }: OnboardingModalProps) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [customBan, setCustomBan] = useState('');
  const reduced = useAppReducedMotion();

  const dragX = useMotionValue(0);
  const cardRotate = useTransform(dragX, [-220, 0, 220], [-7, 0, 7]);
  const cardOpacity = useTransform(dragX, [-260, -140, 0, 140, 260], [0.7, 0.95, 1, 0.95, 0.7]);

  const cookingMode = resolveCookingMode(profile);
  const mealPrepDays = resolveMealPrepDays(profile);

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, next));
    if (clamped === step) return;
    haptic(6);
    setDirection(clamped > step ? 1 : -1);
    dragX.set(0);
    setStep(clamped);
  };

  const finish = (targetPage: Page = 'plan') => {
    haptic(10);
    onFinish(targetPage);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') {
        if (step < TOTAL_STEPS - 1) goTo(step + 1);
      } else if (e.key === 'ArrowLeft') {
        if (step > 0) goTo(step - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleCardDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const swipeThreshold = 72;
    if (info.offset.x < -swipeThreshold || info.velocity.x < -420) {
      if (step < TOTAL_STEPS - 1) {
        goTo(step + 1);
      } else {
        finish('plan');
      }
    } else if (info.offset.x > swipeThreshold || info.velocity.x > 420) {
      if (step > 0) goTo(step - 1);
    }
    dragX.set(0);
  };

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

  return (
    <Sheet
      onClose={() => finish('plan')}
      labelledBy="onboarding-title"
      maxWidthClass="md:max-w-lg"
      bodyClassName="px-4 pt-1 pb-4 sm:px-6 sm:pb-5 overflow-x-hidden"
      header={
        <header className="space-y-3 px-5 pt-3 pb-2 sm:px-6 sm:pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandMark size="sm" />
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight text-[var(--text-main)]">Nastavení Šetřílka</p>
                <p className="text-[11px] text-[var(--text-faint)]">Přejeď kartičkou nebo klepni na Další</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => finish('plan')}
              aria-label="Přeskočit nastavení"
              className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] transition hover:text-[var(--text-main)] active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 5-segmentový Tinder / Story progress bar */}
          <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Kroky nastavení">
            {STEP_META.map((s, idx) => (
              <button
                key={s.kicker}
                type="button"
                role="tab"
                aria-selected={idx === step}
                aria-label={s.title}
                onClick={() => goTo(idx)}
                className="group py-1 cursor-pointer"
              >
                <span
                  className={cx(
                    'block h-1.5 w-full rounded-full transition-colors duration-200',
                    idx < step
                      ? 'bg-[var(--brand-600)]'
                      : idx === step
                        ? 'bg-[var(--gold)]'
                        : 'bg-[var(--bg-subtle)] group-hover:bg-[var(--border-strong)]',
                  )}
                />
              </button>
            ))}
          </div>
        </header>
      }
      footer={
        <footer className="flex items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] px-5 py-3.5 sm:px-6">
          {step === 0 ? (
            <button
              type="button"
              onClick={() => finish('plan')}
              className="min-h-[44px] cursor-pointer rounded-full px-3 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-main)] active:scale-95"
            >
              Přeskočit
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-main)] transition hover:opacity-85 active:scale-95"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Zpět
            </button>
          )}

          {step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              onClick={() => goTo(step + 1)}
              className="btn-primary min-h-[44px] px-6 text-sm"
            >
              Další
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => finish('plan')}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-b from-[#fae08c] to-[#f2c451] px-6 text-sm font-bold text-[var(--gold-ink)] shadow-sm transition hover:brightness-95 active:scale-95"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Sestavit jídelníček
            </button>
          )}
        </footer>
      }
    >
      {/* Balíček Tinder kartiček s vrstvami za aktivní kartou */}
      <div className="relative pt-2 pb-5">
        {step < TOTAL_STEPS - 2 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-7 top-6 bottom-1 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] opacity-55"
          />
        )}
        {step < TOTAL_STEPS - 1 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3.5 top-4 bottom-2.5 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-xs"
          />
        )}

        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            drag={reduced ? false : 'x'}
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.45}
            style={reduced ? undefined : { x: dragX, rotate: cardRotate, opacity: cardOpacity }}
            onDragEnd={handleCardDragEnd}
            initial={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, x: direction * 90, rotate: direction * 4, scale: 0.96 }
            }
            animate={{ opacity: 1, x: 0, rotate: 0, scale: 1 }}
            exit={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, x: direction * -160, rotate: direction * -7, scale: 0.94 }
            }
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="relative z-10 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[0_14px_34px_-12px_rgba(21,24,22,0.14)] touch-pan-y"
          >
            {/* Hlavička aktivní kartičky */}
            <div className="mb-4 flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
                <StepIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[var(--brand-700)]">{meta.kicker}</p>
                <h2
                  id="onboarding-title"
                  className="font-display mt-0.5 text-lg font-bold leading-snug text-[var(--text-main)]"
                >
                  {meta.title}
                </h2>
              </div>
            </div>

            {/* KARTA 1: Denní příjem a způsob stravování */}
            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">Tvůj cíl</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(['loss', 'maintain', 'gain'] as Exclude<GoalPreset, 'custom'>[]).map((g) => {
                      const active = profile.goal === g;
                      const preset = GOAL_PRESETS[g];
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            haptic(6);
                            onProfile({ goal: g, macros: preset.macros });
                          }}
                          className={cx(
                            'cursor-pointer rounded-2xl border px-2.5 py-2.5 text-center text-xs font-bold transition active:scale-95',
                            active
                              ? 'border-[var(--brand-600)] bg-[var(--brand-600)] text-white shadow-xs'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-main)] hover:bg-[var(--bg-elevated)]',
                          )}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-muted)]">Denní příjem</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          haptic(6);
                          onProfile({ dailyKcal: Math.max(1200, profile.dailyKcal - 100) });
                        }}
                        aria-label="Snížit o 100 kcal"
                        className="grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-main)] active:scale-90"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[82px] text-center text-sm font-extrabold text-[var(--brand-700)] tabular-nums">
                        {num(profile.dailyKcal)} kcal
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          haptic(6);
                          onProfile({ dailyKcal: Math.min(4500, profile.dailyKcal + 100) });
                        }}
                        aria-label="Zvýšit o 100 kcal"
                        className="grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-main)] active:scale-90"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {KCAL_PRESETS.map((k) => {
                      const active = profile.dailyKcal === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => {
                            haptic(6);
                            onProfile({ dailyKcal: k });
                          }}
                          className={cx(
                            'cursor-pointer rounded-xl py-2 text-xs font-bold tabular-nums transition active:scale-95',
                            active
                              ? 'bg-[var(--gold)] text-[var(--gold-ink)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]',
                          )}
                        >
                          {num(k)}
                        </button>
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
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            haptic(6);
                            onProfile({ diet: d });
                          }}
                          className={cx(
                            'cursor-pointer rounded-2xl border px-2 py-2.5 text-center text-xs font-bold transition active:scale-95',
                            active
                              ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-main)]',
                          )}
                        >
                          {DIET_CONFIG[d].label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* KARTA 2: Pro kolik osob, kolik jídel denně a na jak dlouho */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Pro kolik osob vaříš
                  </p>
                  <div className="grid grid-cols-6 gap-1.5">
                    {[1, 2, 3, 4, 5, 6].map((p) => {
                      const active = profile.persons === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            haptic(6);
                            onProfile({ persons: p });
                          }}
                          className={cx(
                            'min-h-[42px] cursor-pointer rounded-xl text-sm font-bold tabular-nums transition active:scale-95',
                            active
                              ? 'bg-[var(--brand-600)] text-white shadow-xs'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-main)]',
                          )}
                        >
                          {p}
                        </button>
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
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            haptic(6);
                            onProfile({ mealsPerDay: m });
                          }}
                          className={cx(
                            'cursor-pointer rounded-2xl border py-3 text-center transition active:scale-95',
                            active
                              ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-main)]',
                          )}
                        >
                          <span className="block text-base font-extrabold tabular-nums">{m} jídla</span>
                          <span className="block text-[10.5px] opacity-75">
                            {m === 3 ? 'Snídaně, oběd, večeře' : m === 4 ? '+ 1 svačina' : '+ 2 svačiny'}
                          </span>
                        </button>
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
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            haptic(6);
                            onProfile({ days: d });
                          }}
                          className={cx(
                            'min-h-[42px] cursor-pointer rounded-xl text-xs font-bold tabular-nums transition active:scale-95',
                            active
                              ? 'bg-[var(--gold)] text-[var(--gold-ink)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-main)]',
                          )}
                        >
                          {d} {d < 5 ? 'dny' : 'dní'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* KARTA 3: Styl vaření (Meal prep apod.) */}
            {step === 2 && (
              <div className="space-y-2.5">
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
                      desc: 'Uvaříš větší porci oběda a další den ji jen ohřeješ.',
                    },
                    {
                      id: 'meal-prep',
                      title: 'Meal prep do krabiček',
                      desc: 'Navaříš najednou na více dní dopředu a ušetříš hodiny v kuchyni.',
                    },
                  ] as const
                ).map((opt) => {
                  const active = cookingMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCooking(opt.id)}
                      className={cx(
                        'flex w-full cursor-pointer items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.99]',
                        active
                          ? 'border-[var(--brand-600)] bg-[var(--brand-50)]'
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
                          'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border',
                          active
                            ? 'border-[var(--brand-600)] bg-[var(--brand-600)] text-white'
                            : 'border-[var(--border-strong)] bg-[var(--bg-card)]',
                        )}
                      >
                        {active && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}

                {cookingMode === 'meal-prep' && (
                  <div className="rounded-2xl bg-[var(--gold-soft)] p-3">
                    <p className="mb-2 text-xs font-bold text-[var(--gold-text)]">
                      Na kolik dní vařit jednu várku?
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {([2, 3, 4, 5] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            haptic(6);
                            onProfile({ mealPrepDays: d });
                          }}
                          className={cx(
                            'min-h-[36px] cursor-pointer rounded-xl text-xs font-bold tabular-nums transition active:scale-95',
                            mealPrepDays === d
                              ? 'bg-[var(--brand-700)] text-white'
                              : 'bg-[var(--bg-card)] text-[var(--text-main)]',
                          )}
                        >
                          {d} {d < 5 ? 'dny' : 'dní'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* KARTA 4: Supermarkety */}
            {step === 3 && (
              <div className="space-y-3">
                <p className="text-xs text-[var(--text-muted)]">
                  Z vybraných obchodů Šetřílek automaticky hlídá akční letáky a počítá nejlevnější kombinaci.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_STORES.map((store) => {
                    const selected = profile.stores.includes(store);
                    return (
                      <button
                        key={store}
                        type="button"
                        onClick={() => toggleStore(store)}
                        className={cx(
                          'flex min-h-[46px] cursor-pointer items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-sm font-bold transition active:scale-95',
                          selected
                            ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]',
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: STORE_DOT[store] ?? 'var(--brand-600)' }}
                            aria-hidden="true"
                          />
                          <span>{store}</span>
                        </span>
                        {selected && <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* KARTA 5: Co nejíš (Blacklist) */}
            {step === 4 && (
              <div className="space-y-3.5">
                <p className="text-xs text-[var(--text-muted)]">
                  Označené suroviny se nikdy neobjeví v tvém jídelníčku ani nákupu. Můžeš kdykoliv upravit v Profilu.
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_BLACKLIST.map((item) => {
                    const active = profile.blacklist.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleBlacklist(item)}
                        className={cx(
                          'inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95',
                          active
                            ? 'border-[var(--accent-rose-fg)] bg-[var(--accent-rose-bg)] text-[var(--accent-rose-fg)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-main)]',
                        )}
                      >
                        {active && <X className="h-3 w-3" aria-hidden="true" />}
                        <span>{item}</span>
                      </button>
                    );
                  })}
                  {profile.blacklist
                    .filter((b) => !QUICK_BLACKLIST.includes(b))
                    .map((custom) => (
                      <button
                        key={custom}
                        type="button"
                        onClick={() => toggleBlacklist(custom)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-[var(--accent-rose-fg)] bg-[var(--accent-rose-bg)] px-3 py-1 text-xs font-semibold text-[var(--accent-rose-fg)] active:scale-95"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                        <span>{custom}</span>
                      </button>
                    ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addCustomBlacklist();
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={customBan}
                    onChange={(e) => setCustomBan(e.target.value)}
                    placeholder="Dopsat další (např. avokádo, celer)…"
                    className="min-h-[42px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none focus:border-[var(--brand-500)]"
                  />
                  <button
                    type="submit"
                    disabled={!customBan.trim()}
                    className="grid h-[42px] w-[42px] shrink-0 cursor-pointer place-items-center rounded-xl bg-[var(--brand-600)] text-white transition disabled:opacity-40 active:scale-95"
                    aria-label="Přidat vyloučenou surovinu"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </form>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </Sheet>
  );
}
