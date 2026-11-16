import { Check, ChevronDown, Flame, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { DayPlan, Nutrition } from '../types';
import { czk, num } from '../lib/format';
import { AnimatedNumber } from './AnimatedNumber';
import { ProgressBar } from './ProgressBar';

/**
 * 240° otevřený oblouk (inspirovaný moderními nutričními dashboardy).
 */
function CalorieArcGauge({
  value,
  target,
  size = 112,
  strokeWidth = 9,
}: {
  value: number;
  target: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcSpan = circumference * (240 / 360);
  const ratio = target > 0 ? Math.min(1.08, Math.max(0, value / target)) : 0;
  const progressLen = Math.min(1, ratio) * arcSpan;
  const pct = target > 0 ? Math.round((value / target) * 100) : 0;

  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <g transform={`rotate(150 ${size / 2} ${size / 2})`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.22)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${arcSpan} ${circumference}`}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={false}
            animate={{ strokeDashoffset: circumference - progressLen }}
            transition={{ type: 'spring', stiffness: 200, damping: 26 }}
            style={{ filter: 'drop-shadow(0 2px 8px rgba(255,255,255,0.32))' }}
          />
        </g>
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pt-1 text-center">
        <AnimatedNumber
          value={value}
          format={(v) => num(v)}
          className="text-[22px] font-extrabold leading-none tracking-tight text-white tabular-nums"
        />
        <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-semibold text-white/80 tabular-nums">
          <Flame className="h-3 w-3 text-[#FDBA74]" aria-hidden="true" />
          {pct} % cíle
        </span>
      </div>
    </div>
  );
}

function HeroMacroBar({
  label,
  value,
  target,
  barColor,
}: {
  label: string;
  value: number;
  target: number;
  barColor: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold text-white/90">{label}</span>
        <span className="tabular-nums text-white/85">
          <strong className="font-bold text-white">{Math.round(value)}</strong>
          <span className="text-white/65">/{Math.round(target)} g</span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: barColor }}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: 'spring', stiffness: 240, damping: 28 }}
        />
      </div>
    </div>
  );
}

export function DaySummary({ day, targets, persons }: { day: DayPlan; targets: Nutrition; persons: number }) {
  const [expanded, setExpanded] = useState(false);
  const t = day.totals;
  const dev = targets.kcal > 0 ? (t.kcal - targets.kcal) / targets.kcal : 0;
  const in5Pct = Math.abs(dev) <= 0.05;
  const in10Pct = Math.abs(dev) <= 0.1;
  const salePart = day.meals.flatMap((m) => m.ingredients).reduce((s, i) => s + (i.deal ? i.cost : 0), 0);
  const salePct = day.cost > 0 ? Math.round((salePart / day.cost) * 100) : 0;

  return (
    <section
      className="hero-surface"
      aria-label={`Souhrn dne ${day.day}`}
    >
      {/* Dekorativní jemný světelný odlesk v rohu */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-white/15 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-[#A7F3D0]/15 blur-2xl"
      />

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="relative z-10 block w-full px-4 py-4 text-left transition hover:bg-white/[0.03] sm:px-6 sm:py-5"
      >
        {/* Horní stavový řádek uvnitř hero karty */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 sm:pb-4">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-white/18 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-xs">
              Den {day.day}
            </span>
            {in5Pct ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#25573D] shadow-xs">
                <Check className="h-3 w-3" /> Na cíl
              </span>
            ) : in10Pct ? (
              <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E]">
                V toleranci
              </span>
            ) : null}
            <span className="hidden text-xs font-medium text-white/75 sm:inline tabular-nums">
              Cíl {num(targets.kcal)} kcal
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-full bg-black/20 px-3 py-1 backdrop-blur-xs">
              <AnimatedNumber
                value={day.cost}
                format={(v) => czk(v)}
                className="text-sm font-extrabold text-white tabular-nums"
              />
              {salePct > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#BBF7D0] tabular-nums">
                  <Sparkles className="h-3 w-3" /> {salePct} % akce
                </span>
              )}
              {persons > 1 && (
                <span className="hidden md:inline text-[11px] text-white/70 tabular-nums">
                  · {czk(day.cost * persons)} / {persons} os.
                </span>
              )}
            </div>
            <motion.span
              animate={{ rotate: expanded ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="grid h-7 w-7 place-items-center rounded-full bg-white/16 text-white"
              aria-hidden="true"
            >
              <ChevronDown className="h-4 w-4" />
            </motion.span>
          </div>
        </div>

        {/* Hlavní vizuální pás: Křivkový oblouk kalorií + 3 makro pruhy */}
        <div className="flex items-center gap-4 sm:gap-7">
          <CalorieArcGauge value={t.kcal} target={targets.kcal} size={108} strokeWidth={9} />

          <div className="min-w-0 flex-1 space-y-2.5">
            <HeroMacroBar label="Bílkoviny" value={t.protein} target={targets.protein} barColor="#FDA4AF" />
            <HeroMacroBar label="Sacharidy" value={t.carbs} target={targets.carbs} barColor="#A7F3D0" />
            <HeroMacroBar label="Tuky" value={t.fat} target={targets.fat} barColor="#FCD34D" />
          </div>
        </div>
      </button>

      {/* Rozbalitelný detail makro progresů na čisté kartě pod hero zónou */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="macros-detail"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            style={{ overflow: 'hidden' }}
            className="relative z-10 bg-[var(--bg-card)] text-[var(--text-main)]"
          >
            <div className="space-y-2.5 border-t border-[var(--border-hairline)] px-4 py-4 sm:px-6">
              <ProgressBar label="Kalorie celkem" value={t.kcal} target={targets.kcal} unit="kcal" large barColor="var(--text-main)" />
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
