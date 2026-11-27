import { MotionConfigContext, type Transition } from 'motion/react';
import { useContext } from 'react';

export const springSnappy: Transition = { type: 'spring', stiffness: 520, damping: 34, mass: 0.7 };
export const springBouncy: Transition = { type: 'spring', stiffness: 460, damping: 15, mass: 0.6 };
export const springInterruptible: Transition = { type: 'spring', visualDuration: 0.2, bounce: 0.1 };

export function useAppReducedMotion(): boolean {
  const { reducedMotion } = useContext(MotionConfigContext);
  return reducedMotion === 'always';
}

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
