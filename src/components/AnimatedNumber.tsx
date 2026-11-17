import { animate, type AnimationPlaybackControls } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useAppReducedMotion } from '../lib/motion';

const DEFAULT_EASE = [0.22, 1, 0.36, 1] as const;

interface Props {
  value: number;
  format?: (n: number) => string;
  className?: string;
  fromZero?: boolean;
  duration?: number;
  initialDuration?: number;
  ease?: readonly [number, number, number, number];
}

/** Plynule interpoluje číselné hodnoty (kcal, cena, makra) bez hromadění běžících smyček. */
export function AnimatedNumber({
  value,
  format,
  className,
  fromZero = false,
  duration = 0.25,
  initialDuration,
  ease = DEFAULT_EASE,
}: Props) {
  const prefersReducedMotion = useAppReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const formatRef = useRef(format);
  formatRef.current = format;
  const easeRef = useRef(ease);
  easeRef.current = ease;

  const initialStart = fromZero && !prefersReducedMotion ? 0 : value;
  const currentValRef = useRef(initialStart);
  const controlsRef = useRef<AnimationPlaybackControls | null>(null);
  const initialValueRef = useRef(value);
  const hasChangedRef = useRef(false);

  if (value !== initialValueRef.current) {
    hasChangedRef.current = true;
  }

  useEffect(() => {
    const fmt = (n: number) => (formatRef.current ? formatRef.current(n) : String(Math.round(n)));
    const activeDuration = !hasChangedRef.current && initialDuration !== undefined ? initialDuration : duration;

    controlsRef.current?.stop();
    controlsRef.current = null;

    if (prefersReducedMotion || activeDuration <= 0 || currentValRef.current === value) {
      currentValRef.current = value;
      if (ref.current) {
        ref.current.textContent = fmt(value);
      }
      return;
    }

    const startVal = currentValRef.current;
    controlsRef.current = animate(startVal, value, {
      duration: activeDuration,
      ease: easeRef.current,
      onUpdate: (latest) => {
        currentValRef.current = latest;
        if (ref.current) {
          ref.current.textContent = fmt(latest);
        }
      },
      onComplete: () => {
        currentValRef.current = value;
        controlsRef.current = null;
        if (ref.current) {
          ref.current.textContent = fmt(value);
        }
      },
    });

    return () => {
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, [value, duration, initialDuration, prefersReducedMotion]);

  const initialText = format
    ? format(initialStart)
    : String(Math.round(initialStart));

  return (
    <span ref={ref} className={className}>
      {initialText}
    </span>
  );
}
