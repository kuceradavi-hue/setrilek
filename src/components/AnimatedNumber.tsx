import { animate, useMotionValue, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

interface Props {
  value: number;
  format?: (n: number) => string;
  className?: string;
}

/** Plynule interpoluje číselné hodnoty (kcal, cena, makra) bez zbytečných React re-renderů. */
export function AnimatedNumber({ value, format, className }: Props) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const mv = useMotionValue(value);
  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    const fmt = (n: number) => (formatRef.current ? formatRef.current(n) : String(Math.round(n)));

    if (reduced) {
      mv.set(value);
      if (ref.current) ref.current.textContent = fmt(value);
      return;
    }

    const controls = animate(mv, value, {
      type: 'spring',
      stiffness: 260,
      damping: 30,
      mass: 0.8,
    });

    const unsub = mv.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent = fmt(latest);
      }
    });

    return () => {
      controls.stop();
      unsub();
    };
  }, [value, mv, reduced]);

  const initialText = format ? format(value) : String(Math.round(value));

  return (
    <span ref={ref} className={className}>
      {initialText}
    </span>
  );
}
