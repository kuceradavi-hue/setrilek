import { Check, ChevronDown, Tag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { DayPlan, Nutrition } from '../types';
import { czk, num } from '../lib/format';
import { useAppReducedMotion } from '../lib/motion';
import { AnimatedNumber } from './AnimatedNumber';
import { ProgressBar } from './ProgressBar';

import { MacrosSplitChart } from './charts/MacrosSplitChart';

export function DaySummary({ day, targets, persons }: { day: DayPlan; targets: Nutrition; persons: number }) {
  const [expanded, setExpanded] = useState(false);
  const reduced = useAppReducedMotion();
  const t = day.totals;
  const dev = targets.kcal > 0 ? (t.kcal - targets.kcal) / targets.kcal : 0;
  const in5Pct = Math.abs(dev) <= 0.05;
  const in10Pct = Math.abs(dev) <= 0.1;

  const allIngredients = day.meals.flatMap((m) => m.ingredients);
  const salePart = allIngredients.reduce((s, i) => s + (i.deal ? i.cost : 0), 0);
  const salePct = day.cost > 0 ? Math.round((salePart / day.cost) * 100) : 0;
  const totalSavings = allIngredients.reduce((s, i) => {
    if (i.deal && i.deal.originalPrice && i.deal.originalPrice > i.deal.price) {
      return s + ((i.deal.originalPrice - i.deal.price) / i.deal.packGrams) * i.grams;
    }
    return s;
  }, 0);

  return (
    <section
      className="hero-surface"
      aria-label={`Souhrn dne ${day.day}`}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="relative z-10 block w-full px-4 py-4 text-left transition hover:bg-white/[0.03] sm:px-6 sm:py-5"
      >
        {/* Horní řádek: Den + rozbalovací tlačítko pro detail živin */}
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/18 px-3 py-1 text-xs font-semibold text-white">
              Den {day.day}
            </span>
            {persons > 1 && (
              <span className="text-xs font-medium text-white/80 tabular-nums">
                {czk(day.cost * persons)} pro {persons} os.
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80">
            <span>{expanded ? 'Skrýt živiny' : 'Detail živin'}</span>
            <motion.span
              animate={{ rotate: expanded ? 180 : 0 }}
              transition={reduced ? { duration: 0.1 } : { duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
              className="grid h-7 w-7 place-items-center rounded-full bg-white/16 text-white"
              aria-hidden="true"
            >
              <ChevronDown className="h-4 w-4" />
            </motion.span>
          </span>
        </div>

        {/* Hlavní dominanta karty: cena za den a zlatá úspora ze slev */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-display text-4xl font-bold leading-none text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.22)] sm:text-[42px] tabular-nums">
              <AnimatedNumber value={day.cost} duration={0.25} format={(v) => czk(v)} />
            </span>
            {totalSavings >= 1 && (
              <span className="text-sm font-medium text-white/60 line-through tabular-nums">
                {czk(Math.round(day.cost + totalSavings))}
              </span>
            )}
            <span className="text-sm font-medium text-white/75">/ den</span>
          </div>

          {(totalSavings >= 1 || salePct > 0) && (
            <span className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#fae08c] to-[#f2c451] px-3.5 py-2 text-xs font-bold text-[var(--gold-ink)] shadow-[0_6px_16px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.55)] tabular-nums">
              <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {totalSavings >= 1 ? (
                <span>
                  Ušetříš <AnimatedNumber value={Math.round(totalSavings)} duration={0.25} /> Kč · {salePct} % v akci
                </span>
              ) : (
                <span>{salePct} % nákupu v akci</span>
              )}
            </span>
          )}
        </div>

        {/* Sekundární kompaktní řádek výživových hodnot */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/15 pt-3 text-xs text-white/85 tabular-nums">
          <span>
            <AnimatedNumber value={t.kcal} duration={0.25} format={(v) => `${num(v)} kcal`} />
          </span>
          <span className="opacity-50" aria-hidden="true">·</span>
          <span>
            <AnimatedNumber value={Math.round(t.protein)} duration={0.25} format={(v) => `${Math.round(v)} g bílkovin`} />
          </span>
          <span className="hidden sm:inline opacity-50" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-white/70">
            S {Math.round(t.carbs)} g · T {Math.round(t.fat)} g
          </span>
          {in5Pct ? (
            <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[var(--gold)]">
              <Check className="h-3.5 w-3.5" aria-hidden="true" /> Cíl sedí
            </span>
          ) : in10Pct ? (
            <span className="ml-auto inline-flex items-center rounded-full bg-[var(--hero-warn-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--hero-warn-fg)]">
              V normě
            </span>
          ) : null}
        </div>
      </button>

      {/* Rozbalitelný detail makro progresů na čisté kartě pod hero zónou */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="macros-detail"
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={
              reduced
                ? { duration: 0.1 }
                : {
                    height: { duration: 0.56, ease: [0.22, 1, 0.36, 1] },
                    opacity: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
                  }
            }
            className="relative z-10 overflow-hidden bg-[var(--bg-card)] text-[var(--text-main)]"
          >
            <motion.div
              initial={reduced ? false : { y: -12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: -8, opacity: 0 }}
              transition={reduced ? { duration: 0.08 } : { duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-3 border-t border-[var(--border-hairline)] px-4 py-4 sm:px-6"
            >
              <MacrosSplitChart totals={t} targets={targets} />
              <ProgressBar
                label="Energie celkem"
                value={t.kcal}
                target={targets.kcal}
                unit="kcal"
                large
                barColor="var(--text-main)"
                animateOnMount
                delay={0.16}
              />
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduced ? { duration: 0 } : { duration: 0.44, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="grid gap-3 pt-1 sm:grid-cols-3"
              >
                <ProgressBar
                  label="Bílkoviny"
                  value={t.protein}
                  target={targets.protein}
                  unit="g"
                  mode="min"
                  barColor="var(--accent-rose-fg)"
                  animateOnMount
                  delay={0.24}
                />
                <ProgressBar
                  label="Sacharidy"
                  value={t.carbs}
                  target={targets.carbs}
                  unit="g"
                  mode="soft"
                  barColor="var(--brand-600)"
                  animateOnMount
                  delay={0.32}
                />
                <ProgressBar
                  label="Tuky"
                  value={t.fat}
                  target={targets.fat}
                  unit="g"
                  mode="soft"
                  barColor="var(--accent-amber-fg)"
                  animateOnMount
                  delay={0.4}
                />
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
