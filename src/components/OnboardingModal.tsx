import {
  Check,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Tag,
  X,
} from 'lucide-react';
import { animate, motion, useMotionValue, type AnimationPlaybackControls, type PanInfo } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Page } from './Sidebar';
import { BrandMark, DishMedallion } from './DishMedallion';
import { Sheet } from './Sheet';
import { cx } from '../lib/format';
import { haptic, useAppReducedMotion } from '../lib/motion';

interface OnboardingModalProps {
  onFinish: (targetPage?: Page) => void;
}

const TOTAL_STEPS = 3;

export function OnboardingModal({ onFinish }: OnboardingModalProps) {
  const [step, setStep] = useState(0);
  const [slideWidth, setSlideWidth] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<AnimationPlaybackControls | null>(null);
  const x = useMotionValue(0);
  const reduced = useAppReducedMotion();

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setSlideWidth(w);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const snapToStep = (targetStep: number, velocity = 0, immediate = false) => {
    animRef.current?.stop();
    animRef.current = null;
    if (slideWidth <= 0) return;
    const targetX = -targetStep * slideWidth;
    if (immediate || reduced) {
      x.set(targetX);
      return;
    }
    animRef.current = animate(x, targetX, {
      type: 'spring',
      stiffness: 280,
      damping: 32,
      mass: 0.85,
      velocity,
    });
  };

  useEffect(() => () => animRef.current?.stop(), []);

  const prevWidthRef = useRef(0);
  useEffect(() => {
    if (slideWidth <= 0) return;
    const resized = prevWidthRef.current !== slideWidth;
    prevWidthRef.current = slideWidth;
    if (resized) {
      x.set(-step * slideWidth);
    }
  }, [slideWidth, step, x]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setStep((s) => {
          const next = Math.min(TOTAL_STEPS - 1, s + 1);
          if (next !== s) snapToStep(next);
          return next;
        });
      } else if (e.key === 'ArrowLeft') {
        setStep((s) => {
          const next = Math.max(0, s - 1);
          if (next !== s) snapToStep(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slideWidth, reduced]);

  const goTo = (next: number, velocity = 0) => {
    const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, next));
    if (clamped !== step) {
      haptic(6);
      setStep(clamped);
    }
    snapToStep(clamped, velocity);
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const threshold = Math.max(44, slideWidth * 0.18);
    if (info.offset.x < -threshold || info.velocity.x < -260) {
      goTo(step + 1, info.velocity.x);
    } else if (info.offset.x > threshold || info.velocity.x > 260) {
      goTo(step - 1, info.velocity.x);
    } else {
      snapToStep(step, info.velocity.x);
    }
  };

  const finish = (targetPage?: Page) => {
    haptic(10);
    onFinish(targetPage);
  };

  return (
    <Sheet
      onClose={() => finish()}
      labelledBy="onboarding-title"
      maxWidthClass="md:max-w-lg"
      bodyClassName="overflow-x-hidden px-0 pt-2 pb-5 sm:pt-3 sm:pb-6"
      header={
        <header className="flex items-center justify-between gap-3 px-6 pt-3 pb-1 sm:px-8 sm:pt-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="truncate text-sm font-semibold text-[var(--text-muted)]">
              Jak Šetřílek funguje
            </span>
          </div>
          <button
            type="button"
            onClick={() => finish()}
            aria-label="Zavřít návod"
            className="grid h-11 w-11 -mr-2 shrink-0 place-items-center rounded-full text-[var(--text-muted)] touch-manipulation transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </header>
      }
      footer={
        <footer className="px-6 pb-6 pt-2 sm:px-8 sm:pb-7">
          <div className="mb-4 flex items-center justify-center gap-1" role="tablist" aria-label="Kroky průvodce">
            {[0, 1, 2].map((idx) => {
              const active = idx === step;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Krok ${idx + 1} z ${TOTAL_STEPS}`}
                  onClick={() => goTo(idx)}
                  className="grid min-h-[36px] min-w-[32px] place-items-center rounded-full touch-manipulation"
                >
                  <span
                    className={cx(
                      'block h-1.5 rounded-full transition-[width,background-color] duration-150',
                      active ? 'w-6 bg-[var(--brand-600)]' : 'w-1.5 bg-[var(--border-strong)]',
                    )}
                  />
                </button>
              );
            })}
          </div>

          {step < TOTAL_STEPS - 1 ? (
            <div className="flex items-center justify-between gap-3">
              {step === 0 ? (
                <button
                  type="button"
                  onClick={() => finish()}
                  className="inline-flex min-h-[44px] items-center rounded-full px-3.5 text-sm font-medium text-[var(--text-muted)] touch-manipulation transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
                >
                  Přeskočit
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goTo(step - 1)}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3.5 text-sm font-medium text-[var(--text-muted)] touch-manipulation transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Zpět</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => goTo(step + 1)}
                className="btn-primary inline-flex min-h-[46px] items-center gap-1.5 rounded-full px-6 text-sm font-semibold touch-manipulation"
              >
                <span>Další</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div key="onboarding-final-actions" className="flex items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => goTo(step - 1)}
                aria-label="Zpět na předchozí krok"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--text-muted)] touch-manipulation transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
              >
                <ChevronLeft className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => finish('profile')}
                className="btn-ghost min-h-[46px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium touch-manipulation sm:px-5 sm:text-sm"
              >
                Upravit profil
              </button>
              <button
                type="button"
                onClick={() => finish('plan')}
                className="btn-primary min-h-[46px] flex-1 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold touch-manipulation sm:px-5 sm:text-sm"
              >
                Zobrazit jídelníček
              </button>
            </div>
          )}
        </footer>
      }
    >
      <div ref={viewportRef} className="w-full overflow-hidden">
        <motion.div
          drag={slideWidth > 0 ? 'x' : false}
          dragConstraints={{ left: -(TOTAL_STEPS - 1) * slideWidth, right: 0 }}
          dragElastic={0.14}
          dragMomentum={false}
          dragDirectionLock
          onDragStart={() => {
            animRef.current?.stop();
            animRef.current = null;
          }}
          onDragEnd={handleDragEnd}
          style={{ x, touchAction: 'pan-y' }}
          className="flex cursor-grab select-none will-change-transform active:cursor-grabbing"
        >
          <div className="w-full shrink-0 px-6 sm:px-8" aria-hidden={step !== 0}>
            <div className="rounded-[26px] bg-[var(--bg-subtle)] p-5 sm:p-6 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[var(--bg-card)] px-3.5 py-3 shadow-xs ring-1 ring-[var(--border-hairline)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand-700)]">
                      <Tag className="h-3 w-3" aria-hidden="true" />
                      Lidl
                    </span>
                    <span className="text-[11px] font-bold text-[var(--brand-700)] tabular-nums">−31 %</span>
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-[var(--text-main)]">Kuřecí prsa 500 g</p>
                  <p className="mt-0.5 text-xs font-bold text-[var(--text-muted)] tabular-nums">69 Kč</p>
                </div>

                <div className="rounded-2xl bg-[var(--bg-card)] px-3.5 py-3 shadow-xs ring-1 ring-[var(--border-hairline)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand-700)]">
                      <Tag className="h-3 w-3" aria-hidden="true" />
                      Albert
                    </span>
                    <span className="text-[11px] font-bold text-[var(--brand-700)] tabular-nums">−24 %</span>
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-[var(--text-main)]">Jasmínová rýže</p>
                  <p className="mt-0.5 text-xs font-bold text-[var(--text-muted)] tabular-nums">34 Kč</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl bg-[var(--bg-card)] px-3.5 py-3 shadow-sm ring-1 ring-[var(--border-hairline)]">
                <DishMedallion name="Kuře na paprice" recipeId="kucharka-p210" slot="lunch" size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">Oběd v jídelníčku</p>
                  <p className="truncate text-[13px] font-bold text-[var(--text-main)] sm:text-sm">
                    Kuře na paprice s rýží
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[var(--brand-50)] px-2.5 py-1 text-xs font-bold text-[var(--brand-700)] tabular-nums">
                  62 Kč
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              <p className="text-xs font-semibold text-[var(--brand-700)] tabular-nums">
                Krok 1 z 3 · Akční letáky
              </p>
              <h2 id={step === 0 ? 'onboarding-title' : undefined} className="text-xl font-bold tracking-tight text-[var(--text-main)] sm:text-[22px]">
                Jídelníček poskládaný ze slev
              </h2>
              <p className="text-[15px] leading-[1.6] text-[var(--text-muted)]">
                Šetřílek vybere z letáků zlevněné suroviny a navrhne podle nich jídla na celý týden. U každého
                receptu hned vidíte orientační cenu porce i úsporu.
              </p>
            </div>
          </div>

          <div className="w-full shrink-0 px-6 sm:px-8" aria-hidden={step !== 1}>
            <div className="rounded-[26px] bg-[var(--bg-subtle)] p-5 sm:p-6 space-y-3.5">
              <div className="rounded-2xl bg-[var(--bg-card)] px-4 py-3.5 shadow-xs ring-1 ring-[var(--border-hairline)] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-muted)]">Délka plánu a počet jídel</span>
                  <span className="font-bold text-[var(--brand-700)] tabular-nums">5 dní · 4 jídla</span>
                </div>
                <div className="relative h-2 rounded-full bg-[var(--bg-subtle)]" aria-hidden="true">
                  <div className="h-full w-[68%] rounded-full bg-[var(--brand-600)]" />
                  <span className="absolute top-1/2 left-[68%] h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--brand-600)] shadow-sm" />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] shadow-xs ring-1 ring-[var(--border-hairline)] tabular-nums">
                  2 osoby
                </span>
                <span className="rounded-full bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] shadow-xs ring-1 ring-[var(--border-hairline)] tabular-nums">
                  2 100 kcal
                </span>
                <span className="rounded-full bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] shadow-xs ring-1 ring-[var(--border-hairline)]">
                  Bez ořechů
                </span>
                <span className="rounded-full bg-[var(--brand-50)] px-3.5 py-2 text-xs font-semibold text-[var(--brand-700)]">
                  Spíž: rýže, vejce
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              <p className="text-xs font-semibold text-[var(--brand-700)] tabular-nums">
                Krok 2 z 3 · Osobní profil
              </p>
              <h2 id={step === 1 ? 'onboarding-title' : undefined} className="text-xl font-bold tracking-tight text-[var(--text-main)] sm:text-[22px]">
                Vše si nastavíte podle sebe
              </h2>
              <p className="text-[15px] leading-[1.6] text-[var(--text-muted)]">
                V záložce Profil si vyberete počet osob, posuvníky dnů a chodů, denní kalorie i obchody. Můžete
                vyloučit suroviny, které nejíte, a označit zásoby ze spíže.
              </p>
            </div>
          </div>

          <div className="w-full shrink-0 px-6 sm:px-8" aria-hidden={step !== 2}>
            <div className="rounded-[26px] bg-[var(--bg-subtle)] p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-card)] px-4 py-3.5 shadow-xs ring-1 ring-[var(--border-hairline)]">
                <div className="flex min-w-0 items-center gap-3">
                  <DishMedallion name="Těstoviny s pestem" slot="dinner" size="sm" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">Večeře</p>
                    <p className="truncate text-sm font-semibold text-[var(--text-main)]">Těstoviny s pestem</p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)]">
                  <RefreshCw className="h-3 w-3 text-[var(--brand-700)]" aria-hidden="true" />
                  Vyměnit
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-card)] px-4 py-3.5 shadow-xs ring-1 ring-[var(--border-hairline)]">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--brand-600)] text-white">
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--text-main)] line-through decoration-[var(--border-strong)]">
                      Kuřecí prsa 500 g
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">Lidl · zbytek se uloží do spíže</p>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-bold text-[var(--text-muted)] tabular-nums">69 Kč</span>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              <p className="text-xs font-semibold text-[var(--brand-700)] tabular-nums">
                Krok 3 z 3 · Úpravy a nákup
              </p>
              <h2 id={step === 2 ? 'onboarding-title' : undefined} className="text-xl font-bold tracking-tight text-[var(--text-main)] sm:text-[22px]">
                Snadná výměna i hotový nákup
              </h2>
              <p className="text-[15px] leading-[1.6] text-[var(--text-muted)]">
                Jídlo, na které nemáte chuť, jedním klepnutím vyměníte za jiné. Nákupní seznam je rozdělený podle
                obchodů a snadno ho nasdílíte nebo vytisknete.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </Sheet>
  );
}
