import {
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Home,
  RefreshCw,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  Tag,
  UserRound,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { Page } from './Sidebar';
import { SetrilekMascot } from './DishMedallion';
import { Sheet } from './Sheet';
import { cx } from '../lib/format';
import { haptic, useAppReducedMotion } from '../lib/motion';

interface OnboardingModalProps {
  onFinish: (targetPage?: Page) => void;
}

const TOTAL_STEPS = 3;

export function OnboardingModal({ onFinish }: OnboardingModalProps) {
  const [step, setStep] = useState(0);
  const reduced = useAppReducedMotion();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1));
      } else if (e.key === 'ArrowLeft') {
        setStep((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const goTo = (next: number) => {
    haptic(6);
    setStep(Math.max(0, Math.min(TOTAL_STEPS - 1, next)));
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
      header={
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <SetrilekMascot size="sm" />
            <div className="min-w-0">
              <h2 id="onboarding-title" className="text-base font-bold text-[var(--text-main)] sm:text-lg">
                Jak Šetřílek funguje
              </h2>
              <p className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                Krok {step + 1} z {TOTAL_STEPS}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => finish()}
            aria-label="Zavřít návod"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--text-muted)] touch-manipulation transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </header>
      }
      footer={
        <footer className="border-t border-[var(--border-hairline)] px-5 py-3.5">
          <div className="mb-3 flex items-center justify-center gap-1" role="tablist" aria-label="Kroky průvodce">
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
                  className="grid min-h-[36px] min-w-[36px] place-items-center rounded-full touch-manipulation"
                >
                  <span
                    className={cx(
                      'block h-1.5 rounded-full transition-all duration-150',
                      active ? 'w-6 bg-[var(--brand-600)]' : 'w-1.5 bg-[var(--border-strong)]',
                    )}
                  />
                </button>
              );
            })}
          </div>

          {step < TOTAL_STEPS - 1 ? (
            <div className="flex items-center justify-between gap-2.5">
              {step === 0 ? (
                <button
                  type="button"
                  onClick={() => finish()}
                  className="btn-ghost min-h-[44px] px-4 text-sm font-medium touch-manipulation"
                >
                  Přeskočit
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goTo(step - 1)}
                  className="btn-ghost inline-flex min-h-[44px] items-center gap-1.5 px-4 text-sm font-medium touch-manipulation"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Zpět</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => goTo(step + 1)}
                className="btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-5 text-sm font-semibold touch-manipulation"
              >
                <span>Další</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goTo(step - 1)}
                aria-label="Zpět na předchozí krok"
                className="btn-ghost grid min-h-[44px] w-11 shrink-0 place-items-center p-0 touch-manipulation"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => finish('plan')}
                className="btn-ghost min-h-[44px] flex-1 px-3 text-sm font-medium touch-manipulation"
              >
                Jídelníček
              </button>
              <button
                type="button"
                onClick={() => finish('profile')}
                className="btn-primary min-h-[44px] flex-[1.35] px-4 text-sm font-semibold touch-manipulation"
              >
                Nastavit profil
              </button>
            </div>
          )}
        </footer>
      }
    >
      <motion.div
        key={step}
        initial={reduced ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.16, ease: 'easeOut' }}
        className="space-y-4"
      >
        {step === 0 && (
          <>
            <div className="card-subtle p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-card)] px-3 py-2.5 border border-[var(--border-hairline)]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--brand-50)] text-[var(--brand-700)]">
                    <Tag className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text-main)]">Kuřecí prsa 500 g</p>
                    <p className="text-[11px] text-[var(--text-muted)]">Lidl leták · sleva 31 %</p>
                  </div>
                </div>
                <span className="shrink-0 text-sm font-bold text-[var(--brand-700)] tabular-nums">69 Kč</span>
              </div>

              <div className="flex justify-center text-[var(--text-faint)]" aria-hidden="true">
                <ArrowDown className="h-4 w-4" />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--brand-50)] px-3 py-2.5 border border-[var(--brand-200)]">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--brand-700)]">
                    Navržený oběd
                  </p>
                  <p className="truncate text-sm font-semibold text-[var(--text-main)]">
                    Kuře na paprice s rýží
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[var(--bg-card)] px-2.5 py-1 text-xs font-bold text-[var(--text-main)] tabular-nums">
                  62 Kč / porce
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-bold text-[var(--text-main)]">
                Recepty podle aktuálních slev
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                Šetřílek projde slevy ve vybraných obchodech a navrhne jídelníček na celý týden tak, aby akční suroviny
                pokryly co nejvíc vaření. U každého jídla hned vidíte orientační cenu jedné porce i ušetřenou částku.
              </p>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="card-subtle p-3.5">
              <div className="divide-y divide-[var(--border-hairline)] rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)]">
                <div className="flex items-center gap-3 px-3 py-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--text-main)]">Počet osob, dny a jídla denně</p>
                    <p className="text-[11px] text-[var(--text-muted)]">Například 2 osoby, 5 dní, 4 jídla</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-3 py-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                    <UserRound className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--text-main)]">Kalorie, cíl a typ stravy</p>
                    <p className="text-[11px] text-[var(--text-muted)]">Hubnutí, udržování nebo bez masa</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-3 py-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                    <Store className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--text-main)]">Obchody a vyloučené suroviny</p>
                    <p className="text-[11px] text-[var(--text-muted)]">Lidl, Kaufland, Albert a vlastní seznam</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-3 py-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--brand-50)] text-[var(--brand-700)]">
                    <Home className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--text-main)]">Co už máte doma ve spíži</p>
                    <p className="text-[11px] text-[var(--text-muted)]">Do nákupu se znovu nezapočítá</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-bold text-[var(--text-main)]">
                Vše si nastavíte v Osobním profilu
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                V záložce Profil si vyberete počet strávníků, posuvníky pro dny i chody, denní kalorie, oblíbené
                obchody a suroviny, kterým se chcete vyhnout. Nastavení zůstává jen ve vašem prohlížeči.
              </p>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="card-subtle p-3.5 space-y-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--brand-50)] text-[var(--brand-700)]">
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="text-xs font-semibold text-[var(--text-main)]">Výměna jedním klepnutím</p>
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  Chod, na který nemáte chuť, vyměníte za jiný s podobnou cenou a kaloriemi.
                </p>
              </div>
              <div className="card-subtle p-3.5 space-y-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--brand-50)] text-[var(--brand-700)]">
                  <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="text-xs font-semibold text-[var(--text-main)]">Nákup podle obchodů</p>
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  Položky si odškrtáte v obchodě, zbytky balení se uloží do spíže a seznam snadno nasdílíte.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-bold text-[var(--text-main)]">
                Úpravy jídelníčku a hotový nákup
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                Hotový plán si projdete den po dni v záložce Jídelníček a nákupní seznam najdete v záložce Nákup.
                Tento návod si kdykoli znovu otevřete dole v Profilu.
              </p>
            </div>
          </>
        )}
      </motion.div>
    </Sheet>
  );
}
