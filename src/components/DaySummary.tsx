import { Check, ChevronDown, Tag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { DayPlan, Nutrition } from '../types';
import { czk, num } from '../lib/format';
import { AnimatedNumber } from './AnimatedNumber';
import { ProgressBar } from './ProgressBar';

export function DaySummary({
  day,
  dayName,
  targets,
  persons,
}: {
  day: DayPlan;
  dayName?: string;
  targets: Nutrition;
  persons: number;
}) {
  const [expanded, setExpanded] = useState(false);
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
  const roundedSavings = Math.round(totalSavings);
  const regularDayCost =
    roundedSavings >= 1 && Math.round(day.cost + totalSavings) > Math.round(day.cost)
      ? day.cost + totalSavings
      : null;

  return (
    <section
      className="hero-surface"
      aria-label={`Souhrn dne ${dayName ?? `Den ${day.day}`}`}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="relative z-10 block w-full cursor-pointer px-4 py-4 text-left transition hover:bg-white/[0.03] sm:px-6 sm:py-5"
      >
        {/* Horní řádek: název dne + rozbalovací tlačítko pro detail živin */}
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/16 px-3 py-1 text-xs font-semibold text-white tabular-nums">
              {dayName ? `${dayName} · Den ${day.day}` : `Den ${day.day}`}
            </span>
            {persons > 1 && (
              <span className="text-xs font-medium text-white/80 tabular-nums">
                {czk(day.cost * persons)} pro {persons} os.
              </span>
            )}
          </div>

          <span className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-white/85">
            <span>{expanded ? 'Skrýt makra' : 'Detail maker'}</span>
            <motion.span
              animate={{ rotate: expanded ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="grid h-7 w-7 place-items-center rounded-full bg-white/16 text-white"
              aria-hidden="true"
            >
              <ChevronDown className="h-4 w-4" />
            </motion.span>
          </span>
        </div>

        {/* Hlavní dominanta ve stylu Wise/Rohlík: cena dne vs. běžná cena + úspora */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
            <span className="text-3xl font-bold leading-none tracking-tight text-white sm:text-4xl">
              <AnimatedNumber value={day.cost} duration={0.25} format={(v) => czk(v)} />
            </span>
            {regularDayCost !== null && (
              <span className="text-sm font-medium text-white/55 line-through">
                {czk(regularDayCost)}
              </span>
            )}
            <span className="text-sm font-medium text-white/75">/ den</span>
          </div>

          {(roundedSavings >= 1 || salePct > 0) && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hero-pill-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--hero-sale-fg)] tabular-nums">
              <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {roundedSavings >= 1 ? (
                <span>
                  Ušetříš <AnimatedNumber value={roundedSavings} duration={0.25} /> Kč · {salePct} % ze slev
                </span>
              ) : (
                <span>{salePct} % nákupu v akci</span>
              )}
            </span>
          )}
        </div>

        {/* Sekundární klidný řádek výživových hodnot */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/14 pt-3 text-xs text-white/85 tabular-nums">
          <span className="font-semibold text-white">
            <AnimatedNumber value={t.kcal} duration={0.25} format={(v) => `${num(v)} kcal`} />
          </span>
          <span className="opacity-45" aria-hidden="true">·</span>
          <span>
            <AnimatedNumber value={Math.round(t.protein)} duration={0.25} format={(v) => `${v} g bílkovin`} />
          </span>
          <span className="hidden sm:inline opacity-45" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-white/75">
            S {Math.round(t.carbs)} g · T {Math.round(t.fat)} g
          </span>
          {in5Pct ? (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white/16 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              <Check className="h-3 w-3" aria-hidden="true" /> Cíl sedí
            </span>
          ) : in10Pct ? (
            <span className="ml-auto inline-flex items-center rounded-full bg-[var(--hero-warn-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--hero-warn-fg)]">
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
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 bg-[var(--bg-card)] text-[var(--text-main)]"
          >
            <div className="space-y-2.5 border-t border-[var(--border-hairline)] px-4 py-4 sm:px-6">
              <ProgressBar label="Energie celkem" value={t.kcal} target={targets.kcal} unit="kcal" large barColor="var(--text-main)" />
              <div className="grid gap-3 pt-1 sm:grid-cols-3">
                <ProgressBar label="Bílkoviny" value={t.protein} target={targets.protein} unit="g" mode="min" barColor="var(--accent-rose-fg)" />
                <ProgressBar label="Sacharidy" value={t.carbs} target={targets.carbs} unit="g" mode="soft" barColor="var(--brand-600)" />
                <ProgressBar label="Tuky" value={t.fat} target={targets.fat} unit="g" mode="soft" barColor="var(--accent-amber-fg)" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
