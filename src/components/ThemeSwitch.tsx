import { Monitor, Moon, Sun } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ThemeMode } from '../hooks/useTheme';
import { cx } from '../lib/format';
import { haptic, springBouncy } from '../lib/motion';

/** Třístavový Apple segmented ovladač vzhledu pro Profil / Nastavení */
export function ThemeSegmented({
  mode,
  onChange,
  systemTheme,
}: {
  mode: ThemeMode;
  onChange: (next: ThemeMode) => void;
  systemTheme: 'light' | 'dark';
}) {
  const options: { id: ThemeMode; label: string; Icon: typeof Sun }[] = [
    { id: 'system', label: `Systém (${systemTheme === 'dark' ? 'tmavý' : 'světlý'})`, Icon: Monitor },
    { id: 'light', label: 'Světlý', Icon: Sun },
    { id: 'dark', label: 'Tmavý', Icon: Moon },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Vzhled aplikace"
      className="relative grid grid-cols-3 rounded-full bg-[var(--bg-subtle)] p-1 ring-1 ring-inset ring-[var(--border-hairline)]"
    >
      {options.map(({ id, label, Icon }) => {
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              haptic(6);
              onChange(id);
            }}
            className={cx(
              'relative z-10 flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors active:scale-[0.97]',
              active ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]',
            )}
          >
            {active && (
              <motion.span
                layoutId="theme-segmented-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 -z-10 rounded-full bg-[var(--bg-card)] shadow-xs ring-1 ring-[var(--border-hairline)]"
              />
            )}
            <motion.span
              animate={active ? { scale: [1, 1.2, 1], rotate: [0, -10, 0] } : { scale: 1, rotate: 0 }}
              transition={{ duration: 0.32 }}
              className="inline-flex shrink-0"
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </motion.span>
            <span className="truncate">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Kompaktní dvoustavové tlačítko komfortního přepnutí (Světlý / Tmavý) */
export function ThemeQuickToggle({
  resolvedTheme,
  onToggle,
}: {
  resolvedTheme: 'light' | 'dark';
  onToggle: () => void;
}) {
  const isDark = resolvedTheme === 'dark';
  return (
    <button
      type="button"
      onClick={() => {
        haptic(6);
        onToggle();
      }}
      aria-label={isDark ? 'Přepnout na světlý režim' : 'Přepnout na tmavý režim'}
      title={isDark ? 'Přepnout na světlý režim' : 'Přepnout na tmavý režim'}
      className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--bg-subtle)] text-[var(--text-main)] transition hover:opacity-85 active:scale-90"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={resolvedTheme}
          initial={{ scale: 0.35, rotate: -90, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={{ scale: 0.35, rotate: 90, opacity: 0 }}
          transition={springBouncy}
          className="inline-flex"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
