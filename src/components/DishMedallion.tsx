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
import type { MealSlot, RecipeType } from '../types';
import { cx } from '../lib/format';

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
  size = 'md',
  className,
}: {
  name: string;
  slot?: MealSlot | RecipeType;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const { Icon, bgClass, fgClass } = getDishVisual(name, slot);
  const dims =
    size === 'sm'
      ? 'h-9 w-9 rounded-2xl'
      : size === 'lg'
        ? 'h-14 w-14 rounded-[20px]'
        : 'h-10 w-10 rounded-2xl';
  const iconDims = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-4.5 w-4.5';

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
  const box = size === 'sm' ? 'h-8 w-8 rounded-full' : 'h-10 w-10 rounded-2xl';
  return (
    <span
      className={cx(
        'grid shrink-0 place-items-center shadow-xs',
        box,
      )}
      style={{
        background: 'linear-gradient(145deg, var(--brand-500), var(--brand-600))',
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="h-[62%] w-[62%]" fill="none">
        <path d="M6 17h20a10 10 0 0 1-20 0Z" fill="#F6F5F1" />
        <path d="M10.5 13.5c1.5-4 6.5-6.5 10.5-5-1.5 3.5-4.5 6-10.5 5Z" fill="#CFE0CF" />
        <circle cx="21.5" cy="13" r="2.6" fill="#E5AC52" />
      </svg>
    </span>
  );
}
