import { motion, useDragControls, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { setModalBackdropDimmed } from '../hooks/useTheme';
import { cx } from '../lib/format';
import { fluidEase, springSheet, useAppReducedMotion } from '../lib/motion';

interface SheetProps {
  onClose: () => void;
  labelledBy?: string;
  ariaLabel?: string;
  maxWidthClass?: string;
  sheetClassName?: string;
  backdropSlot?: ReactNode;
  children: ReactNode;
  header?: ReactNode;
  heroSlot?: ReactNode;
  footer?: ReactNode;
  bodyClassName?: string;
}

/**
 * Univerzální iOS/macOS Sheet:
 * - Na mobilu bottom sheet s nativním tažením prstem dolů pouze z madla/hlavičky (neblokuje scroll obsahu)
 * - Na desktopu centrovaný dialog
 * - Esc, klik mimo panel (pointerdown + pointerup mimo) i tlačítko zavření
 */
export function Sheet({
  onClose,
  labelledBy,
  ariaLabel,
  maxWidthClass = 'md:max-w-2xl',
  sheetClassName,
  backdropSlot,
  children,
  header,
  heroSlot,
  footer,
  bodyClassName,
}: SheetProps) {
  const dragControls = useDragControls();
  const fallbackId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const pressedOutsideRef = useRef(false);
  const reducedMotion = useAppReducedMotion();

  // Sledujeme vertikální offset tažení pro fyzikálně propojený backdrop (jako iOS)
  const y = useMotionValue(0);
  const backdropOpacity = useTransform(y, [0, 320], [1, 0.15]);

  useEffect(() => {
    setModalBackdropDimmed(true);
    return () => setModalBackdropDimmed(false);
  }, []);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sheetRef.current?.focus({ preventScroll: true });

    const FOCUSABLE_SELECTOR =
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !sheetRef.current) return;
      const focusables = Array.from(sheetRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null,
      );
      if (focusables.length === 0) {
        e.preventDefault();
        sheetRef.current.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || document.activeElement === sheetRef.current) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  const isOutside = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = sheetRef.current?.getBoundingClientRect();
    if (!rect) return e.target === e.currentTarget;
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 105 || info.velocity.y > 420) {
      onClose();
    }
  };

  // Přechody: pružinový vstup, rychlý výstup; při reduced-motion jen opacity bez animace
  const containerTransition = reducedMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: fluidEase };

  const sheetEnterTransition = reducedMotion
    ? { duration: 0 }
    : springSheet;

  const sheetExitTransition = reducedMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: fluidEase };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-label={!labelledBy ? ariaLabel ?? `Dialog ${fallbackId}` : undefined}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={containerTransition}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutside(e)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-5 overscroll-contain backdrop-blur-[2px]"
    >
      {/* Fyzikálně propojený backdrop řízený motion value y */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: backdropOpacity }}
        className="pointer-events-none absolute inset-0 bg-black/55"
      />
      <motion.div
        ref={sheetRef}
        tabIndex={-1}
        drag="y"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.12, bottom: 0.55 }}
        onDragEnd={handleDragEnd}
        style={{ y }}
        initial={{ opacity: 0, y: reducedMotion ? 0 : 48, scale: reducedMotion ? 1 : 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1, transition: sheetEnterTransition }}
        exit={{ opacity: 0, y: reducedMotion ? 0 : 36, scale: reducedMotion ? 1 : 0.985, transition: sheetExitTransition }}
        className={cx(
          'relative w-full max-h-[91dvh] flex flex-col overflow-hidden rounded-t-[30px] md:rounded-[28px] shadow-2xl outline-none',
          'bg-[var(--sheet-bg,var(--bg-card))] bg-clip-padding text-[var(--text-main)] border-0 md:border md:border-[var(--border-hairline)]',
          maxWidthClass,
          sheetClassName,
        )}
      >
        {backdropSlot}

        {/* Horní úchop + hlavička nebo full-bleed hero obrázek s podporou tažení dolů */}
        <div
          onPointerDown={(e) => {
            if (window.innerWidth < 768) {
              dragControls.start(e);
            }
          }}
          className="relative z-10 shrink-0 touch-pan-x select-none"
        >
          {heroSlot ? (
            <>
              <div className="pointer-events-none absolute inset-x-0 top-2.5 z-20 flex justify-center md:hidden" aria-hidden="true">
                <span className="h-1 w-10 rounded-full bg-white/80 shadow-xs" />
              </div>
              {heroSlot}
            </>
          ) : (
            <>
              <div className="flex justify-center pt-2.5 pb-1 md:hidden" aria-hidden="true">
                <span className="h-1 w-10 rounded-full bg-black/15 dark:bg-white/20" />
              </div>
              {header}
            </>
          )}
        </div>

        {/* Scrollovatelný obsah */}
        <div
          className={cx(
            'relative z-10 flex-1 overflow-y-auto overscroll-contain',
            Boolean(heroSlot) && '-mt-5 rounded-t-[26px] bg-[var(--bg-card)]',
            bodyClassName,
          )}
        >
          {children}
        </div>

        {/* Fixní spodní lišta pokud existuje */}
        {footer && (
          <div className="relative z-10 shrink-0 pb-safe">
            {footer}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}