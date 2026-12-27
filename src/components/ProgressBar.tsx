import { motion } from 'motion/react';
import { cx, num } from '../lib/format';
import { useAppReducedMotion } from '../lib/motion';

interface Props {
  label: string;
  value: number;
  target: number;
  unit: string;
  /** 'kcal' = symetrická tolerance ±5/10 %, 'min' = stačí dosáhnout cíle, 'soft' = volnější */
  mode?: 'kcal' | 'min' | 'soft';
  barColor?: string;
  large?: boolean;
  animateOnMount?: boolean;
  delay?: number;
}

function status(ratio: number, mode: Props['mode']): 'ok' | 'warn' | 'bad' {
  const dev = Math.abs(ratio - 1);
  if (mode === 'min') return ratio >= 0.95 ? 'ok' : ratio >= 0.9 ? 'warn' : 'bad';
  if (mode === 'soft') return dev <= 0.15 ? 'ok' : dev <= 0.3 ? 'warn' : 'bad';
  return dev <= 0.05 ? 'ok' : dev <= 0.1 ? 'warn' : 'bad';
}

const STATUS_STYLE = {
  ok: 'text-[var(--brand-700)]',
  warn: 'text-[var(--accent-amber-fg)]',
  bad: 'text-[var(--text-muted)]',
};

export function ProgressBar({
  label,
  value,
  target,
  unit,
  mode = 'kcal',
  barColor = 'var(--brand-600)',
  large,
  animateOnMount = false,
  delay = 0,
}: Props) {
  const reduced = useAppReducedMotion();
  const ratio = target > 0 ? value / target : 0;
  const st = status(ratio, mode);
  const widthPct = Math.min(100, Math.max(0, ratio * 100));
  const resolvedColor =
    st === 'bad'
      ? 'var(--text-faint)'
      : st === 'warn'
        ? 'var(--accent-amber-fg)'
        : barColor;

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className={cx('font-medium text-[var(--text-muted)]', large ? 'text-sm' : 'text-xs')}>
          {label}
        </span>
        <span className={cx('tabular-nums', large ? 'text-sm' : 'text-xs')}>
          <span className={cx('font-semibold', STATUS_STYLE[st])}>{num(value)}</span>
          <span className="text-[var(--text-faint)]"> / {num(target)} {unit}</span>
          <span className="ml-1.5 text-[var(--text-faint)]">({Math.round(ratio * 100)} %)</span>
        </span>
      </div>
      <div
        className={cx('relative overflow-hidden rounded-full bg-[var(--bg-subtle)]', large ? 'h-2.5' : 'h-2')}
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={Math.round(target)}
      >
        <motion.div
          className="h-full w-full origin-left rounded-full"
          style={{ backgroundColor: resolvedColor }}
          initial={animateOnMount && !reduced ? { scaleX: 0 } : false}
          animate={{ scaleX: widthPct / 100 }}
          transition={reduced ? { duration: 0 } : { duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
        />
        {mode === 'kcal' && (
          <div
            className="absolute inset-y-0 border-x border-[var(--border-strong)] bg-black/5 dark:bg-white/5"
            style={{ left: '90%', width: '10%' }}
            title="Tolerance −10 %"
          />
        )}
      </div>
    </div>
  );
}
