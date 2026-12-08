import { Check, ChevronDown, Store, Trophy } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { Deal, UserProfile } from '../types';
import { cx, czk } from '../lib/format';
import { haptic, springInterruptible, useAppReducedMotion } from '../lib/motion';
import { ALL_STORES } from '../lib/presets';
import { rankSingleStores } from '../lib/storeOptimizer';

const STORE_DOT: Record<string, string> = {
  Lidl: '#2563eb',
  Kaufland: '#dc2626',
  Albert: '#0284c7',
  Billa: '#d97706',
  Penny: '#e11d48',
  Tesco: '#4f46e5',
  Globus: '#ea580c',
};

export function BestStoreCard({
  profile,
  deals,
  hidePantryStaples,
  onSelectStores,
}: {
  profile: UserProfile;
  deals: Deal[];
  hidePantryStaples: boolean;
  onSelectStores: (stores: string[]) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const reduced = useAppReducedMotion();

  const ranking = useMemo(
    () => rankSingleStores(profile, deals, { seed: 101, hidePantryStaples }),
    [
      profile.dailyKcal,
      profile.goal,
      profile.macros,
      profile.mealsPerDay,
      profile.days,
      profile.persons,
      profile.diet,
      profile.cookingMode,
      profile.cookOnceEatTwice,
      profile.mealPrepDays,
      profile.mealPrepSlots,
      profile.blacklist,
      profile.homeIngredients,
      profile.homeStock,
      profile.favoriteRecipeIds,
      profile.pinnedRecipes,
      profile.hiddenRecipeIds,
      profile.customRecipes,
      deals,
      hidePantryStaples,
    ],
  );

  if (ranking.length < 2) return null;

  const best = ranking[0];
  const isSingleStoreActive = profile.stores.length === 1;
  const activeSingleStore = isSingleStoreActive ? profile.stores[0] : null;
  const currentEntry = activeSingleStore ? ranking.find((r) => r.store === activeSingleStore) : null;
  const cheaperDiff = currentEntry && best.store !== currentEntry.store ? currentEntry.total - best.total : 0;

  return (
    <section className="card overflow-hidden" aria-label="Porovnání nejlevnějšího jednoho obchodu">
      <button
        type="button"
        onClick={() => {
          haptic(6);
          setExpanded((v) => !v);
        }}
        aria-expanded={expanded}
        className="flex min-h-[52px] w-full items-center justify-between gap-2.5 px-4 py-3 text-left transition hover:bg-[var(--bg-elevated)]"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--gold-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--gold-text)]">
            <Trophy className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{isSingleStoreActive ? '1 obchod' : 'Nejlepší 1 obchod'}</span>
          </span>

          {isSingleStoreActive && activeSingleStore ? (
            <span className="min-w-0 text-xs font-medium text-[var(--text-muted)]">
              <strong className="font-display font-bold text-[var(--text-main)]">{activeSingleStore}</strong>
              {cheaperDiff >= 25 ? (
                <span>
                  {' '}
                  · <strong className="text-[var(--gold-text)]">{best.store}</strong> je tento týden o{' '}
                  <strong className="tabular-nums text-[var(--text-main)]">{czk(cheaperDiff)}</strong> levnější
                </span>
              ) : (
                <span> · nejvýhodnější volba pro 1 nákup</span>
              )}
            </span>
          ) : (
            <span className="min-w-0 text-xs font-medium text-[var(--text-muted)] tabular-nums">
              <strong className="font-display font-bold text-[var(--text-main)]">{best.store}</strong>{' '}
              ({czk(best.total)}
              {best.savings > 0 ? ` · −${czk(best.savings)} ze slev` : ''})
            </span>
          )}
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--brand-700)]">
          <span className="hidden sm:inline">{expanded ? 'Skrýt' : 'Porovnat'}</span>
          <motion.span
            animate={{ rotate: expanded ? 180 : 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="grid h-7 w-7 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)]"
            aria-hidden="true"
          >
            <ChevronDown className="h-4 w-4" />
          </motion.span>
        </span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="best-store-list"
            style={{ transformOrigin: 'top center' }}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={reduced ? { duration: 0.1 } : springInterruptible}
            className="border-t border-[var(--border-hairline)] px-4 py-3.5 space-y-2.5"
          >
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Nechceš objíždět víc obchodů? Tady je cena celého tvého jídelníčku (včetně zamknutých stálic), když
              nakoupíš <strong className="text-[var(--text-main)]">vše na jednom místě</strong>:
            </p>

            <div className="space-y-1.5">
              {ranking.map((row, idx) => {
                const isSelected = isSingleStoreActive && activeSingleStore === row.store;
                const dot = STORE_DOT[row.store] ?? 'var(--brand-600)';
                const isTop = idx === 0;
                return (
                  <div
                    key={row.store}
                    className={cx(
                      'flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 transition',
                      isSelected
                        ? 'border-[var(--brand-600)] bg-[var(--brand-50)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: dot }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-sm font-bold text-[var(--text-main)]">{row.store}</span>
                          {isTop && (
                            <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold-text)]">
                              Nejlevnější
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {row.dealItemsCount} {row.dealItemsCount === 1 ? 'akce' : row.dealItemsCount < 5 ? 'akce' : 'akcí'} v košíku
                          {row.savings > 0 ? ` · ušetříš ${czk(row.savings)}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex w-full items-center justify-between gap-2.5 shrink-0 sm:w-auto sm:justify-end">
                      <span className="font-display text-sm font-bold text-[var(--text-main)] tabular-nums">
                        {czk(row.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          haptic(8);
                          onSelectStores([row.store]);
                          setExpanded(false);
                        }}
                        disabled={isSelected}
                        className={cx(
                          'inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-xs font-semibold transition active:scale-95',
                          isSelected
                            ? 'bg-[var(--brand-600)] text-white cursor-default'
                            : 'bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-hairline)] hover:border-[var(--brand-600)] hover:text-[var(--brand-700)]',
                        )}
                      >
                        {isSelected ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Vybráno</span>
                          </>
                        ) : (
                          <span>Jen {row.store}</span>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {isSingleStoreActive && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    haptic(6);
                    onSelectStores(ALL_STORES);
                    setExpanded(false);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-main)] active:scale-95"
                >
                  <Store className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kombinovat všechny obchody</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
