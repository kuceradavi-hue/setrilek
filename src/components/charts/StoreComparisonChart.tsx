import { czk } from '../../lib/format';
import type { StoreComparison } from '../../lib/storeOptimizer';

export function StoreComparisonChart({
  ranking,
  activeSingleStore,
}: {
  ranking: StoreComparison[];
  activeSingleStore: string | null;
}) {
  if (ranking.length < 2) return null;

  const maxTotal = Math.max(...ranking.map((r) => Math.round(r.total)));
  if (maxTotal <= 0) return null;

  return (
    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 pt-3 pb-2.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-[11px] font-bold text-[var(--text-muted)]">
          Cena košíku podle obchodu
        </span>
        <div className="flex items-center gap-3 text-[11px] text-[var(--text-faint)]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[var(--brand-600)]" aria-hidden="true" />
            Nejlevnější
          </span>
          {activeSingleStore && (
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[var(--gold)]" aria-hidden="true" />
              Vybraný
            </span>
          )}
        </div>
      </div>

      <div className="grid items-end gap-2 px-1" style={{ gridTemplateColumns: `repeat(${ranking.length}, minmax(0, 1fr))` }}>
        {ranking.map((row, idx) => {
          const total = Math.round(row.total);
          const heightPct = Math.max(8, Math.round((total / maxTotal) * 100));
          const isCheapest = idx === 0;
          const isSelected = activeSingleStore === row.store;
          const shortName = row.store.length > 8 ? `${row.store.slice(0, 7)}…` : row.store;
          const barColor = isSelected
            ? 'var(--gold)'
            : isCheapest
              ? 'var(--brand-600)'
              : 'color-mix(in srgb, var(--brand-500) 36%, var(--bg-subtle))';

          return (
            <div
              key={row.store}
              className="flex flex-col items-center gap-1.5"
              title={`${row.store}: ${czk(total)} (${row.dealItemsCount} ${row.dealItemsCount === 1 ? 'akce' : row.dealItemsCount < 5 ? 'akce' : 'akcí'})`}
            >
              <span className="text-[10px] font-semibold text-[var(--text-muted)] tabular-nums">
                {total}
              </span>
              <div className="flex h-[84px] w-full max-w-[38px] items-end rounded-lg bg-[var(--bg-subtle)]/55 p-0.5">
                <div
                  className="w-full rounded-md transition-[height] duration-200 ease-out"
                  style={{ height: `${heightPct}%`, backgroundColor: barColor }}
                />
              </div>
              <span className="max-w-full truncate text-[11px] font-semibold text-[var(--text-muted)]">
                {shortName}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
