import { MotionConfigContext, type Transition } from 'motion/react';
import { useContext } from 'react';

export const springSnappy: Transition = { type: 'spring', stiffness: 520, damping: 34, mass: 0.7 };
export const springBouncy: Transition = { type: 'spring', stiffness: 460, damping: 15, mass: 0.6 };
export const springInterruptible: Transition = { type: 'spring', visualDuration: 0.2, bounce: 0.1 };

/** Apple iOS sheet easing curve — rychlý náběh, jemné dotažení. */
export const fluidEase = [0.32, 0.72, 0, 1] as const;

/** Pružina pro spodní sheety — těžší hmota, klidné dotažení bez přestřelení. */
export const springSheet: Transition = { type: 'spring', stiffness: 380, damping: 36, mass: 0.9 };

/** Pružina pro pill/toggle prvky — rychlá odezva s minimálním přestřelením. */
export const springPill: Transition = { type: 'spring', stiffness: 500, damping: 38, mass: 0.7 };

/** Pružina pro haptickou odezvu — velmi rychlá, téměř okamžitá. */
export const springTactile: Transition = { type: 'spring', stiffness: 620, damping: 30, mass: 0.5 };

/** Pružina pro progress indikátory — pomalá, měkká, plynulá změna hodnoty. */
export const springProgress: Transition = { type: 'spring', stiffness: 115, damping: 21, mass: 0.85 };

export function useAppReducedMotion(): boolean {
  const { reducedMotion } = useContext(MotionConfigContext);
  return reducedMotion === 'always';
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