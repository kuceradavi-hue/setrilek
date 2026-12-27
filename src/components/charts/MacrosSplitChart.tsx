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

// Sequential stroke timing budget
const ANIMATION_START = 0.08;
const ANIMATION_TOTAL = 0.95;
const MIN_SLICE_DURATION = 0.16;
const SLICE_OVERLAP = 0.02;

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

  // First pass: compute raw geometry + shares for sequential timing
  const rawShares = data.map((slice) => slice.kcal / macroKcalSum);

  // Distribute total animation time proportionally to each slice's share,
  // clamped to a minimum per-slice duration, then normalize so the sum
  // (minus overlaps) lands near ANIMATION_TOTAL.
  const rawDurations = rawShares.map((share) => Math.max(MIN_SLICE_DURATION, share * ANIMATION_TOTAL));
  const rawSum = rawDurations.reduce((a, b) => a + b, 0);
  const scale = rawSum > 0 ? ANIMATION_TOTAL / rawSum : 1;
  const durations = rawDurations.map((d) => Math.max(MIN_SLICE_DURATION, d * scale));

  const startDelays: number[] = [];
  let cursor = ANIMATION_START;
  for (let i = 0; i < durations.length; i++) {
    startDelays.push(cursor);
    cursor += durations[i] - SLICE_OVERLAP;
  }

  // Second pass: precompute geometry per slice
  let offset = 0;
  const slices = data.map((slice, idx) => {
    const rawLen = rawShares[idx] * CIRCUMFERENCE;
    const visibleLen = Math.max(0, rawLen - 3);
    const dashOffset = -offset;
    offset += rawLen;
    return {
      ...slice,
      rawLen,
      visibleLen,
      dashOffset,
      startDelay: startDelays[idx],
      duration: durations[idx],
    };
  });

  // Center label animates in near the end of the arc sequence
  const centerLabelDelay = ANIMATION_START + ANIMATION_TOTAL - 0.12;

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 sm:flex-row sm:gap-4 sm:px-4">
      <div className="relative h-[112px] w-[112px] shrink-0">
        <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90" role="img" aria-label={`Podíl energie: bílkoviny ${pPct} %, sacharidy ${cPct} %, tuky ${fPct} %`}>
          <circle cx="56" cy="56" r={RADIUS} fill="none" stroke="var(--bg-subtle)" strokeWidth="14" />
          {slices.map((slice) => (
            <motion.circle
              key={slice.name}
              cx="56"
              cy="56"
              r={RADIUS}
              fill="none"
              stroke={slice.color}
              strokeWidth="14"
              strokeLinecap="round"
              strokeDashoffset={slice.dashOffset}
              initial={
                reduced
                  ? false
                  : { strokeDasharray: `0 ${CIRCUMFERENCE}`, opacity: 0 }
              }
              animate={{
                strokeDasharray: `${slice.visibleLen} ${CIRCUMFERENCE}`,
                opacity: 1,
              }}
              transition={
                reduced
                  ? { duration: 0 }
                  : {
                      strokeDasharray: {
                        duration: slice.duration,
                        delay: slice.startDelay,
                        ease: [0.22, 1, 0.36, 1],
                      },
                      opacity: {
                        duration: 0.001,
                        delay: slice.startDelay,
                      },
                    }
              }
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center tabular-nums">
          <motion.span
            className="font-display text-sm font-bold leading-none text-[var(--text-main)]"
            initial={reduced ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={
              reduced
                ? { duration: 0 }
                : { duration: 0.32, delay: centerLabelDelay, ease: [0.22, 1, 0.36, 1] }
            }
          >
            {targetPct} %
          </motion.span>
          <motion.span
            className="mt-0.5 text-[10px] font-medium text-[var(--text-faint)]"
            initial={reduced ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={
              reduced
                ? { duration: 0 }
                : { duration: 0.32, delay: centerLabelDelay + 0.05, ease: [0.22, 1, 0.36, 1] }
            }
          >
            cíle
          </motion.span>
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
          {slices.map((slice) => (
            <motion.div
              key={slice.name}
              initial={reduced ? false : { opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: 0.46, delay: slice.startDelay, ease: [0.22, 1, 0.36, 1] }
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