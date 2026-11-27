import { Heart } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type MouseEvent } from 'react';
import { cx } from '../lib/format';
import { haptic, springBouncy, useAppReducedMotion } from '../lib/motion';

const PARTICLES = [0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => {
  const rad = (deg * Math.PI) / 180;
  const dist = i % 2 === 0 ? 22 : 17;
  return {
    x: Math.cos(rad) * dist,
    y: Math.sin(rad) * dist,
    color: ['#F43F5E', '#FB923C', '#F59E0B', '#4F8A6B'][i % 4],
    size: i % 2 === 0 ? 5 : 4,
  };
});

interface FavoriteHeartProps {
  active: boolean;
  onToggle: () => void;
  className?: string;
  activeClassName?: string;
  inactiveClassName?: string;
  iconClassName?: string;
  label?: { on: string; off: string };
  title?: string;
}

export function FavoriteHeart({
  active,
  onToggle,
  className,
  activeClassName = 'bg-[var(--accent-rose-bg)] text-[var(--accent-rose-fg)]',
  inactiveClassName = 'bg-[var(--bg-subtle)] text-[var(--text-faint)] hover:text-[var(--accent-rose-fg)]',
  iconClassName = 'h-4 w-4',
  label = { on: 'Odebrat z oblíbených', off: 'Přidat do oblíbených' },
  title,
}: FavoriteHeartProps) {
  const [pulse, setPulse] = useState(0);
  const [burst, setBurst] = useState(0);
  const reduced = useAppReducedMotion();

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const turningOn = !active;
    if (!reduced) {
      setPulse((p) => p + 1);
      if (turningOn) setBurst((b) => b + 1);
    }
    if (turningOn) {
      haptic([6, 30, 10]);
    } else {
      haptic(6);
    }
    onToggle();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={active}
      aria-label={active ? label.on : label.off}
      title={title ?? (active ? label.on : label.off)}
      className={cx(
        'relative grid shrink-0 place-items-center rounded-full transition-colors',
        active ? activeClassName : inactiveClassName,
        className,
      )}
    >
      {burst > 0 && (
        <span key={`burst-${burst}`} className="pointer-events-none absolute inset-0" aria-hidden="true">
          <motion.span
            className="absolute inset-0 rounded-full border-2 border-[#F43F5E]"
            initial={{ scale: 0.4, opacity: 0.9 }}
            animate={{ scale: 1.7, opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          />
          {PARTICLES.map((p, i) => (
            <motion.span
              key={i}
              className="absolute left-1/2 top-1/2 rounded-full"
              style={{
                width: p.size,
                height: p.size,
                marginLeft: -p.size / 2,
                marginTop: -p.size / 2,
                backgroundColor: p.color,
              }}
              initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
              animate={{ x: p.x, y: p.y, scale: [0, 1.2, 0], opacity: [1, 1, 0] }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.04 }}
            />
          ))}
        </span>
      )}
      {pulse === 0 ? (
        <span className="relative inline-flex">
          <Heart className={cx(iconClassName, active && 'fill-current')} aria-hidden="true" />
        </span>
      ) : (
        <motion.span
          key={`icon-${pulse}`}
          className="relative inline-flex"
          initial={active ? { scale: 0.35 } : { scale: 0.7 }}
          animate={{ scale: 1 }}
          transition={springBouncy}
        >
          <Heart className={cx(iconClassName, active && 'fill-current')} aria-hidden="true" />
        </motion.span>
      )}
    </button>
  );
}
