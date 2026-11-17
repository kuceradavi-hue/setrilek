import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { cx } from '../lib/format';
import { haptic, useAppReducedMotion } from '../lib/motion';

/** Třístavový Apple segmented ovladač vzhledu s čistým GPU posunem bez layout měření */
export function ThemeSegmented({
  mode,
  onChange,
}: {
  mode: ThemeMode;
  onChange: (next: ThemeMode) => void;
}) {
  const reduced = useAppReducedMotion();
  const options: { id: ThemeMode; label: string; Icon: typeof Sun }[] = [
    { id: 'system', label: 'Systém', Icon: Monitor },
    { id: 'light', label: 'Světlý', Icon: Sun },
    { id: 'dark', label: 'Tmavý', Icon: Moon },
  ];
  const activeIdx = Math.max(0, options.findIndex((o) => o.id === mode));

  return (
    <div
      role="radiogroup"
      aria-label="Vzhled aplikace"
      className="relative grid grid-cols-3 rounded-full bg-[var(--bg-subtle)] p-1 ring-1 ring-inset ring-[var(--border-hairline)]"
    >
      <span
        aria-hidden="true"
        style={{
          width: 'calc((100% - 8px) / 3)',
          transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
        }}
        className={cx(
          'pointer-events-none absolute top-1 bottom-1 left-1 rounded-full bg-[var(--bg-card)] shadow-xs ring-1 ring-[var(--border-hairline)]',
          !reduced && 'transition-transform duration-150 ease-out',
        )}
      />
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
              'relative z-10 flex min-h-[36px] min-w-0 items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.97]',
              active ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]',
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
      className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--bg-subtle)] text-[var(--text-main)] transition-[transform,opacity] duration-150 hover:opacity-85 active:scale-90"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
