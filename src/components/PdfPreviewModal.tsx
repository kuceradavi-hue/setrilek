import { ArrowLeft, Printer } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { haptic, useAppReducedMotion } from '../lib/motion';

interface PdfPreviewModalProps {
  title: string;
  html: string;
  onClose: () => void;
}

/**
 * Náhled PDF a tisku přímo uvnitř aplikace bez opuštění PWA:
 * zabraňuje zacyklení v prázdné záložce na Androidu/iOS a nabízí stálé tlačítko Zpět.
 */
export function PdfPreviewModal({ title, html, onClose }: PdfPreviewModalProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const reduced = useAppReducedMotion();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handlePrint = () => {
    haptic(8);
    const frameWin = iframeRef.current?.contentWindow;
    if (frameWin) {
      try {
        frameWin.focus();
        frameWin.print();
        return;
      } catch {
        /* fallback níže */
      }
    }
    window.print();
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
      initial={reduced ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? undefined : { opacity: 0, y: 16 }}
      transition={{ duration: reduced ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-app)] text-[var(--text-main)]"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2.5 sm:px-5">
        <button
          type="button"
          onClick={() => {
            haptic(6);
            onClose();
          }}
          className="btn-ghost inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap touch-manipulation"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Zpět</span>
        </button>

        <h2
          id="pdf-preview-title"
          className="min-w-0 truncate text-center text-xs font-semibold text-[var(--text-main)] sm:text-base"
        >
          {title}
        </h2>

        <button
          type="button"
          onClick={handlePrint}
          className="btn-primary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold sm:text-sm touch-manipulation"
        >
          <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Uložit PDF</span>
        </button>
      </header>

      <div className="flex-1 overflow-hidden bg-[#f8fafc]">
        <iframe
          ref={iframeRef}
          title={title}
          srcDoc={html}
          sandbox="allow-same-origin allow-modals"
          className="h-full w-full border-0 bg-white"
        />
      </div>
    </motion.div>
  );
}
