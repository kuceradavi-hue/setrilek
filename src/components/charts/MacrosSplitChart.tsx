import { motion } from 'motion/react';
import type { Nutrition } from '../../types';
import { num } from '../../lib/format';
import { useAppReducedMotion } from '../../lib/motion';

interface MacroSlice {
  name: string;
  grams: number;
  kcal: number;
  pct: number;
  color: string;
}

const RADIUS = 44;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function MacrosSplitChart({
  totals,
  targets,
}: {
  totals: Nutrition;
  targets: Nutrition;
}) {
  const reduced = useAppReducedMotion();
  const proteinKcal = Math.max(0, totals.protein * 4);
  const carbsKcal = Math.max(0, totals.carbs * 4);
  const fatKcal = Math.max(0, totals.fat * 9);
  const macroKcalSum = proteinKcal + carbsKcal + fatKcal;

  if (macroKcalSum <= 0) return null;

  const pPct = Math.round((proteinKcal / macroKcalSum) * 100);
  const cPct = Math.round((carbsKcal / macroKcalSum) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  const data: MacroSlice[] = [
    { name: 'Bílkoviny', grams: Math.round(totals.protein), kcal: Math.round(proteinKcal), pct: pPct, color: 'var(--accent-rose-fg)' },
    { name: 'Sacharidy', grams: Math.round(totals.carbs), kcal: Math.round(carbsKcal), pct: cPct, color: 'var(--brand-600)' },
    { name: 'Tuky', grams: Math.round(totals.fat), kcal: Math.round(fatKcal), pct: fPct, color: 'var(--accent-amber-fg)' },
  ];

  const targetPct = targets.kcal > 0 ? Math.round((totals.kcal / targets.kcal) * 100) : 100;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 sm:flex-row sm:gap-4 sm:px-4">
      <div className="relative h-[112px] w-[112px] shrink-0">
        <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90" role="img" aria-label={`Podíl energie: bílkoviny ${pPct} %, sacharidy ${cPct} %, tuky ${fPct} %`}>
          <circle cx="56" cy="56" r={RADIUS} fill="none" stroke="var(--bg-subtle)" strokeWidth="14" />
          {data.map((slice, idx) => {
            const rawLen = (slice.kcal / macroKcalSum) * CIRCUMFERENCE;
            const visibleLen = Math.max(0, rawLen - 3);
            const dashOffset = -offset;
            offset += rawLen;
            return (
              <motion.circle
                key={slice.name}
                cx="56"
                cy="56"
                r={RADIUS}
                fill="none"
                stroke={slice.color}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDashoffset={dashOffset}
                initial={reduced ? false : { strokeDasharray: `0 ${CIRCUMFERENCE}` }}
                animate={{ strokeDasharray: `${visibleLen} ${CIRCUMFERENCE}` }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 190, damping: 24, delay: 0.06 + idx * 0.07 }
                }
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center tabular-nums">
          <span className="font-display text-sm font-bold leading-none text-[var(--text-main)]">
            {targetPct} %
          </span>
          <span className="mt-0.5 text-[10px] font-medium text-[var(--text-faint)]">cíle</span>
        </div>
      </div>

      <div className="w-full min-w-0 flex-1 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--text-main)]">Podíl energie z maker</span>
          <span className="text-[11px] font-medium text-[var(--text-faint)] tabular-nums">
            {num(totals.kcal)} / {num(targets.kcal)} kcal
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {data.map((slice, idx) => (
            <motion.div
              key={slice.name}
              initial={reduced ? false : { opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 360, damping: 26, delay: 0.05 + idx * 0.05 }
              }
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-2 tabular-nums"
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                  aria-hidden="true"
                />
                <span className="truncate text-[11px] font-medium text-[var(--text-muted)]">
                  {slice.name}
                </span>
              </div>
              <div className="font-display mt-1 text-sm font-bold text-[var(--text-main)]">
                {slice.pct} %
              </div>
              <div className="text-[10px] text-[var(--text-faint)]">{slice.grams} g</div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
