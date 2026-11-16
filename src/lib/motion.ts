import type { Transition } from 'motion/react';

export const springSnappy: Transition = { type: 'spring', stiffness: 520, damping: 34, mass: 0.7 };
export const springSoft: Transition = { type: 'spring', stiffness: 340, damping: 30, mass: 0.9 };
export const springBouncy: Transition = { type: 'spring', stiffness: 460, damping: 15, mass: 0.6 };

export const easeOutExpo = [0.16, 1, 0.3, 1] as const;

export function staggerDelay(index: number, step = 0.04, maxItems = 8): number {
  return Math.min(index, maxItems) * step;
}

export function haptic(pattern: number | number[] = 8): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    return;
  }
}
