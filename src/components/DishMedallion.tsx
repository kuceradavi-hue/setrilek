import {
  Apple,
  Beef,
  Coffee,
  Egg,
  Fish,
  Flame,
  Salad,
  Sandwich,
  Soup,
  Utensils,
  Wheat,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import type { MealSlot, RecipeType } from '../types';
import { getDishPhotoUrl } from '../lib/dishImages';
import { cx } from '../lib/format';
import { haptic, springBouncy, useAppReducedMotion } from '../lib/motion';

interface DishVisual {
  Icon: typeof Soup;
  bgClass: string;
  fgClass: string;
}

export function getDishVisual(name: string, slot?: MealSlot | RecipeType): DishVisual {
  const n = name.toLowerCase();
  if (n.includes('polévka') || n.includes('chilli') || n.includes('guláš') || n.includes('vývar')) {
    return {
      Icon: Soup,
      bgClass: 'bg-[var(--accent-amber-bg)]',
      fgClass: 'text-[var(--accent-amber-fg)]',
    };
  }
  if (n.includes('losos') || n.includes('treska') || n.includes('tuňák') || n.includes('ryb') || n.includes('krevet')) {
    return {
      Icon: Fish,
      bgClass: 'bg-[var(--accent-sky-bg)]',
      fgClass: 'text-[var(--accent-sky-fg)]',
    };
  }
  if (
    n.includes('kuřecí') ||
    n.includes('krůtí') ||
    n.includes('krkovice') ||
    n.includes('panenka') ||
    n.includes('hovězí') ||
    n.includes('mleté') ||
    n.includes('mletým') ||
    n.includes('karbanát') ||
    n.includes('řízek') ||
    n.includes('maso')
  ) {
    return {
      Icon: Beef,
      bgClass: 'bg-[var(--accent-rose-bg)]',
      fgClass: 'text-[var(--accent-rose-fg)]',
    };
  }
  if (n.includes('vejce') || n.includes('míchaná') || n.includes('omeleta') || n.includes('volské')) {
    return {
      Icon: Egg,
      bgClass: 'bg-[var(--accent-amber-bg)]',
      fgClass: 'text-[var(--accent-amber-fg)]',
    };
  }
  if (n.includes('těstoviny') || n.includes('špagety') || n.includes('penne') || n.includes('pesto') || n.includes('kaše') || n.includes('vločky')) {
    return {
      Icon: Wheat,
      bgClass: 'bg-[var(--accent-amber-bg)]',
      fgClass: 'text-[var(--accent-amber-fg)]',
    };
  }
  if (n.includes('chléb') || n.includes('toast') || n.includes('tortilla') || n.includes('wrap') || n.includes('sendvič') || n.includes('baget')) {
    return {
      Icon: Sandwich,
      bgClass: 'bg-[var(--brand-50)]',
      fgClass: 'text-[var(--brand-700)]',
    };
  }
  if (n.includes('rizoto') || n.includes('rýž') || n.includes('kari') || n.includes('curry') || n.includes('stir-fry')) {
    return {
      Icon: Flame,
      bgClass: 'bg-[var(--accent-amber-bg)]',
      fgClass: 'text-[var(--accent-amber-fg)]',
    };
  }
  if (n.includes('salát') || n.includes('bowl') || n.includes('tvaroh') || n.includes('skyr') || n.includes('jogurt')) {
    return {
      Icon: Salad,
      bgClass: 'bg-[var(--brand-50)]',
      fgClass: 'text-[var(--brand-700)]',
    };
  }
  if (slot === 'breakfast') {
    return {
      Icon: Coffee,
      bgClass: 'bg-[var(--accent-amber-bg)]',
      fgClass: 'text-[var(--accent-amber-fg)]',
    };
  }
  if (slot === 'snack' || slot?.startsWith('snack')) {
    return {
      Icon: Apple,
      bgClass: 'bg-[var(--brand-50)]',
      fgClass: 'text-[var(--brand-700)]',
    };
  }
  return {
    Icon: Utensils,
    bgClass: 'bg-[var(--brand-50)]',
    fgClass: 'text-[var(--brand-700)]',
  };
}

export function DishMedallion({
  name,
  slot,
  recipeId,
  size = 'md',
  priority = false,
  className,
}: {
  name: string;
  slot?: MealSlot | RecipeType;
  recipeId?: string;
  size?: 'sm' | 'md' | 'lg' | 'card' | 'hero' | 'modal';
  priority?: boolean;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const photoUrl = !imgFailed ? getDishPhotoUrl(recipeId) : null;

  if (photoUrl) {
    const plateDims =
      size === 'sm'
        ? 'h-10 w-10 shadow-[0_3px_8px_rgba(21,24,22,0.12)]'
        : size === 'md'
          ? 'h-12 w-12 shadow-[0_5px_14px_rgba(21,24,22,0.12)]'
          : size === 'card'
            ? 'h-[74px] w-[74px] sm:h-20 sm:w-20 shadow-[0_8px_18px_rgba(21,24,22,0.13)] dark:shadow-[0_10px_22px_rgba(0,0,0,0.52)]'
            : size === 'hero'
              ? 'h-36 w-36 sm:h-40 sm:w-40 shadow-[0_14px_30px_rgba(21,24,22,0.16)] dark:shadow-[0_16px_34px_rgba(0,0,0,0.60)]'
              : size === 'modal'
                ? 'h-48 w-48 sm:h-52 sm:w-52 shadow-[12px_22px_38px_rgba(42,34,22,0.24),2px_5px_12px_rgba(42,34,22,0.12)] dark:shadow-[0_24px_48px_rgba(0,0,0,0.62)]'
                : 'h-16 w-16 shadow-[0_6px_16px_rgba(21,24,22,0.13)]';

    return (
      <span
        className={cx(
          'relative inline-block shrink-0 overflow-hidden rounded-full bg-[#f4f1ea] ring-1 ring-black/[0.06] dark:bg-[#232824] dark:ring-white/10',
          plateDims,
          className,
        )}
      >
        <img
          src={photoUrl}
          alt={name}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full scale-[1.50] object-cover transition-transform duration-300 group-hover:scale-[1.54] dark:brightness-[0.91] dark:contrast-[1.04]"
        />
      </span>
    );
  }

  const { Icon, bgClass, fgClass } = getDishVisual(name, slot);
  const dims =
    size === 'sm'
      ? 'h-9 w-9 rounded-2xl'
      : size === 'card'
        ? 'h-[74px] w-[74px] sm:h-20 sm:w-20 rounded-full'
        : size === 'hero'
          ? 'h-28 w-28 rounded-full'
          : size === 'modal'
            ? 'h-24 w-24 rounded-full'
            : size === 'lg'
              ? 'h-14 w-14 rounded-[20px]'
              : 'h-10 w-10 rounded-2xl';
  const iconDims =
    size === 'sm'
      ? 'h-4 w-4'
      : size === 'card'
        ? 'h-7 w-7'
        : size === 'hero' || size === 'modal'
          ? 'h-10 w-10'
          : size === 'lg'
            ? 'h-6 w-6'
            : 'h-4.5 w-4.5';

  return (
    <span
      className={cx(
        'grid shrink-0 place-items-center ring-1 ring-inset ring-black/5 dark:ring-white/10',
        dims,
        bgClass,
        fgClass,
        className,
      )}
      aria-hidden="true"
    >
      <Icon className={iconDims} strokeWidth={2} />
    </span>
  );
}

export function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dims = size === 'sm' ? 'h-9 w-9' : 'h-10 w-10';
  return (
    <span className={cx('inline-grid shrink-0 place-items-center', dims)} aria-hidden="true">
      <svg viewBox="0 0 36 36" className="h-full w-full drop-shadow-[0_2px_6px_rgba(31,70,49,0.22)]">
        <defs>
          <linearGradient id={`brandSquircle-${size}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#356e4e" />
            <stop offset="100%" stopColor="#1f4631" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="11" fill={`url(#brandSquircle-${size})`} />
        <rect x="0.5" y="0.5" width="35" height="35" rx="10.5" fill="none" stroke="rgba(255,255,255,0.22)" />
        <text
          x="18"
          y="28.5"
          textAnchor="middle"
          fontSize="19"
          fontWeight="700"
          fill="#ffffff"
          fontFamily="'Plus Jakarta Sans Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        >
          S
        </text>
        <path
          d="M12.3 9.3 L15.9 12.4 L23.7 5.7"
          fill="none"
          stroke="#f6cf65"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/**
 * Živý maskot Šetřílka do prázdných stavů, načítání a úvodu:
 * jemně se pohupuje pouze přes transform a při klepnutí pružně zareaguje.
 */
export function SetrilekMascot({
  size = 'md',
  className,
  label = 'Maskot Šetřílek – klepněte pro odezvu',
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}) {
  const prefersReducedMotion = useAppReducedMotion();
  const [poke, setPoke] = useState(0);
  const box =
    size === 'sm'
      ? 'h-11 w-11 rounded-[15px]'
      : size === 'lg'
        ? 'h-16 w-16 rounded-[22px]'
        : 'h-14 w-14 rounded-[18px]';

  return (
    <motion.button
      type="button"
      aria-label={label}
      onClick={() => {
        haptic(6);
        setPoke((c) => c + 1);
      }}
      whileHover={prefersReducedMotion ? undefined : { scale: 1.05 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.9, y: 2 }}
      className={cx(
        'relative grid shrink-0 cursor-pointer place-items-center shadow-sm outline-none ring-1 ring-inset ring-white/20 focus-visible:ring-2 focus-visible:ring-[var(--brand-500)]',
        !prefersReducedMotion && 'mascot-idle',
        box,
        className,
      )}
      style={{
        background: 'linear-gradient(180deg, #356e4e 0%, #1f4631 100%)',
      }}
    >
      <motion.span
        key={poke}
        initial={false}
        animate={
          poke > 0 && !prefersReducedMotion
            ? {
                scale: [1, 1.2, 0.92, 1.06, 1],
                rotate: [0, -10, 8, -3, 0],
              }
            : { scale: 1, rotate: 0 }
        }
        transition={springBouncy}
        className="grid h-full w-full place-items-center"
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" className="h-[78%] w-[78%]" fill="none">
          <path d="M18 6.5c2.4-2.4 5.8-2.7 7.8-1.5-.5 2.6-2 4.8-4.5 5.5" fill="#f6cf65" />
          <circle cx="18" cy="20.5" r="10" fill="#f6cf65" />
          <circle cx="14.5" cy="19.4" r="1.45" fill="#1c3322" />
          <circle cx="21.5" cy="19.4" r="1.45" fill="#1c3322" />
          <path d="M15.2 23.3c1.5 1.4 4.1 1.4 5.6 0" stroke="#1c3322" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      </motion.span>
    </motion.button>
  );
}
