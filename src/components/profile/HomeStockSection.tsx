import { Check, Home, Minus, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NUTRITION_DB, NUTRITION_DB_LIST } from '../../data/nutritionDb';
import type { UserProfile } from '../../types';
import { cx } from '../../lib/format';

const QUICK_HOME_STAPLES = [
  'kureci_prsa',
  'hovezi_mlete',
  'mlete_mix',
  'vejce',
  'tvaroh',
  'ryze',
  'brambory',
  'testoviny',
  'cibule',
  'cesnek',
  'eidam',
  'tunak',
  'vlocky',
];

function getDefaultHomeGrams(key: string): number {
  const db = NUTRITION_DB[key];
  if (db?.pieceGrams) {
    return (key === 'vejce' ? 6 : 2) * db.pieceGrams;
  }
  if (key === 'tvaroh' || key === 'eidam' || key === 'tunak') return 250;
  return 500;
}

function StockAmountInput({
  value,
  step,
  max = 50000,
  ariaLabel,
  onCommit,
}: {
  value: number;
  step: number;
  max?: number;
  ariaLabel: string;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState(() => String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Number(draft.trim());
    if (draft.trim() === '' || !Number.isFinite(parsed) || parsed < 1) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(1, Math.round(parsed)));
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <input
      type="number"
      min={1}
      max={max}
      step={step}
      aria-label={ariaLabel}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        }
      }}
      className="w-16 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 text-center text-xs font-semibold text-[var(--text-main)] tabular-nums"
    />
  );
}

export function HomeStockSection({
  profile,
  onProfile,
  pendingLeftovers = [],
  onApplyPendingLeftovers,
}: {
  profile: UserProfile;
  onProfile: (patch: Partial<UserProfile>) => void;
  pendingLeftovers?: { key: string; name: string; leftoverGrams: number }[];
  onApplyPendingLeftovers?: () => void;
}) {
  const [homeSearch, setHomeSearch] = useState('');
  const homeStock = profile.homeStock ?? {};

  const homeIngredients = useMemo(() => {
    const keys = new Set([
      ...(profile.homeIngredients ?? []),
      ...Object.entries(homeStock)
        .filter(([, g]) => g > 0)
        .map(([k]) => k),
    ]);
    return Array.from(keys);
  }, [profile.homeIngredients, homeStock]);

  const setHomeGrams = (key: string, grams: number) => {
    const nextStock = { ...homeStock };
    if (grams <= 0) {
      delete nextStock[key];
      onProfile({
        homeStock: nextStock,
        homeIngredients: (profile.homeIngredients ?? []).filter((k) => k !== key),
      });
    } else {
      nextStock[key] = Math.round(grams);
      const nextIngs = Array.from(new Set([...(profile.homeIngredients ?? []), key]));
      onProfile({ homeStock: nextStock, homeIngredients: nextIngs });
    }
  };

  const toggleHomeIngredient = (key: string) => {
    if (homeIngredients.includes(key)) {
      setHomeGrams(key, 0);
    } else {
      setHomeGrams(key, getDefaultHomeGrams(key));
    }
  };

  const homeSearchResults = useMemo(() => {
    const q = homeSearch.trim().toLowerCase();
    if (!q) return [];
    return NUTRITION_DB_LIST.filter(
      (item) => item.name.toLowerCase().includes(q) && !homeIngredients.includes(item.key),
    ).slice(0, 8);
  }, [homeSearch, homeIngredients]);

  return (
    <div className="p-4 sm:p-5 space-y-3 bg-[var(--bg-elevated)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Home className="h-4 w-4 text-[var(--brand-700)]" />
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-main)]">Co mám zrovna doma</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Recepty s těmito surovinami dostanou přednost a odečtou se z nákupu.
            </p>
          </div>
        </div>
        {homeIngredients.length > 0 && (
          <button
            type="button"
            onClick={() => onProfile({ homeIngredients: [], homeStock: {} })}
            className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] underline"
          >
            Vyčistit ({homeIngredients.length})
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_HOME_STAPLES.map((key) => {
          const dbItem = NUTRITION_DB[key];
          if (!dbItem) return null;
          const active = homeIngredients.includes(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleHomeIngredient(key)}
              className={cx(
                'inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95',
                active
                  ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)]',
              )}
            >
              {active ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              {dbItem.name}
            </button>
          );
        })}
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]"
          aria-hidden="true"
        />
        <input
          type="text"
          value={homeSearch}
          onChange={(e) => setHomeSearch(e.target.value)}
          placeholder="Přidat další surovinu z domova…"
          aria-label="Přidat další surovinu z domova"
          className="input pl-10"
        />
      </div>

      {homeSearchResults.length > 0 && (
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2">
          {homeSearchResults.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                toggleHomeIngredient(item.key);
                setHomeSearch('');
              }}
              className="rounded-full bg-[var(--brand-50)] px-3 py-1 text-xs font-semibold text-[var(--brand-700)] hover:brightness-95"
            >
              + {item.name}
            </button>
          ))}
        </div>
      )}

      {pendingLeftovers.length > 0 && (
        <div className="rounded-2xl border border-[var(--brand-200)] bg-[var(--brand-50)] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--brand-700)]">
              Zbyde z nákupního košíku na příště (přidá se při dalším plánu):
            </span>
            {onApplyPendingLeftovers && (
              <button
                type="button"
                onClick={onApplyPendingLeftovers}
                className="rounded-full bg-[var(--brand-600)] px-3 py-1 text-[11px] font-semibold text-white transition hover:brightness-105 active:scale-95"
              >
                Přičíst do zásob hned
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {pendingLeftovers.map((item) => (
              <span
                key={item.key}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-700)] ring-1 ring-inset ring-[var(--brand-200)] tabular-nums"
              >
                + {item.name}:{' '}
                {item.leftoverGrams >= 1000
                  ? `${(item.leftoverGrams / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 2 })} kg`
                  : `${item.leftoverGrams} g`}
              </span>
            ))}
          </div>
        </div>
      )}

      {homeIngredients.length > 0 && (
        <div className="grouped-list">
          {homeIngredients.map((key) => {
            const dbItem = NUTRITION_DB[key];
            const pieceG = dbItem?.pieceGrams;
            const currentGrams = homeStock[key] ?? getDefaultHomeGrams(key);
            const step = pieceG ?? 50;
            const displayVal = pieceG ? Math.max(1, Math.round(currentGrams / pieceG)) : currentGrams;
            const unitLabel = pieceG ? 'ks' : 'g';

            return (
              <div key={key} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-[var(--text-main)]">{dbItem?.name ?? key}</span>
                  {pieceG && <span className="ml-1.5 text-[11px] text-[var(--text-faint)]">({currentGrams} g)</span>}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHomeGrams(key, Math.max(step, currentGrams - step))}
                    className="grid h-8 w-8 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-main)]"
                    aria-label="Snížit množství"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <StockAmountInput
                    value={displayVal}
                    step={pieceG ? 1 : 10}
                    max={pieceG ? 200 : 25000}
                    ariaLabel={`Množství pro ${dbItem?.name ?? key} (${unitLabel})`}
                    onCommit={(val) => setHomeGrams(key, pieceG ? val * pieceG : val)}
                  />
                  <span className="w-5 text-xs font-semibold text-[var(--text-muted)]">{unitLabel}</span>
                  <button
                    type="button"
                    onClick={() => setHomeGrams(key, currentGrams + step)}
                    className="grid h-8 w-8 place-items-center rounded-full bg-[var(--brand-50)] text-[var(--brand-700)]"
                    aria-label="Zvýšit množství"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHomeGrams(key, 0)}
                    className="ml-1 grid h-8 w-8 place-items-center rounded-full text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
                    aria-label="Odebrat surovinu"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
