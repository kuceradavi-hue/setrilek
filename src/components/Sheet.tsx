import { motion, useDragControls, type PanInfo } from 'motion/react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cx } from '../lib/format';

interface SheetProps {
  onClose: () => void;
  labelledBy?: string;
  ariaLabel?: string;
  layoutId?: string;
  maxWidthClass?: string;
  children: ReactNode;
  header?: ReactNode;
  heroSlot?: ReactNode;
  footer?: ReactNode;
  bodyClassName?: string;
}

/**
 * Univerzální iOS/macOS Sheet & Morphing Modal:
 * - Na mobilu bottom sheet s nativním tažením prstem dolů pouze z madla/hlavičky (neblokuje scroll obsahu)
 * - Na desktopu centrovaný dialog s volitelným layoutId přechodem z karty
 * - Esc, klik mimo panel (pointerdown + pointerup mimo) i tlačítko zavření
 */
export function Sheet({
  onClose,
  labelledBy,
  ariaLabel,
  layoutId,
  maxWidthClass = 'md:max-w-2xl',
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-label={!labelledBy ? ariaLabel ?? `Dialog ${fallbackId}` : undefined}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutside(e)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-[4px] p-0 md:p-5 overscroll-contain"
    >
      <motion.div
        ref={sheetRef}
        layoutId={layoutId}
        drag="y"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.06, bottom: 0.55 }}
        onDragEnd={handleDragEnd}
        initial={layoutId ? undefined : { opacity: 0, y: 36, scale: 0.985 }}
        animate={layoutId ? { opacity: 1, y: 0, scale: 1 } : { opacity: 1, y: 0, scale: 1 }}
        exit={layoutId ? { opacity: 0, scale: 0.96 } : { opacity: 0, y: 32, scale: 0.985 }}
        transition={{ type: 'spring', stiffness: 400, damping: 34, mass: 0.85 }}
        className={cx(
          'w-full max-h-[91dvh] flex flex-col overflow-hidden rounded-t-[30px] md:rounded-[28px] shadow-2xl',
          'bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-hairline)]',
          maxWidthClass,
        )}
      >
        {/* Horní úchop + hlavička nebo full-bleed hero obrázek s podporou tažení dolů */}
        <div
          onPointerDown={(e) => {
            if (window.innerWidth < 768) {
              dragControls.start(e);
            }
          }}
          className="relative shrink-0 touch-pan-x select-none"
        >
          {heroSlot ? (
            <>
              <div className="pointer-events-none absolute inset-x-0 top-2.5 z-20 flex justify-center md:hidden" aria-hidden="true">
                <span className="h-1 w-10 rounded-full bg-white/75 shadow-xs backdrop-blur-xs" />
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
            'flex-1 overflow-y-auto overscroll-contain',
            Boolean(heroSlot) && 'relative z-10 -mt-5 rounded-t-[26px] bg-[var(--bg-card)]',
            bodyClassName,
          )}
        >
          {children}
        </div>

        {/* Fixní spodní lišta pokud existuje */}
        {footer && (
          <div className="shrink-0 pb-safe">
            {footer}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
