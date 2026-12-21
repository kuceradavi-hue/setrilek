import { AlertTriangle, CheckCircle2, RotateCcw, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import kupiDealsData from '../../data/kupiDeals.json';
import { NUTRITION_DB } from '../../data/nutritionDb';
import { SEED_DEALS } from '../../data/seedDeals';
import type { Deal, NutritionCategory } from '../../types';
import { cx, czk, discountPct } from '../../lib/format';
import { haptic } from '../../lib/motion';
import { STORE_DOT } from '../../lib/presets';
import { SetrilekMascot } from '../DishMedallion';

const PAGE_SIZE = 30;
const NUTR_CATS: ('all' | NutritionCategory)[] = ['all', 'bílkoviny', 'sacharidy', 'tuky', 'zelenina/ovoce'];

export function DealsView({
  deals,
  onRemoveDeal,
  onResetDeals,
}: {
  deals: Deal[];
  onRemoveDeal: (id: string) => void;
  onResetDeals: () => void;
}) {
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<'all' | NutritionCategory>('all');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [storeFilter, catFilter]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const { updatedLabel, isStale } = useMemo(() => {
    const firstWithDate =
      deals.find((d) => d.updatedAt) ??
      (kupiDealsData as Deal[]).find((d) => d.updatedAt) ??
      (kupiDealsData as Deal[]).find((d) => d.validUntil) ??
      deals[0];
    const iso = firstWithDate?.updatedAt ?? firstWithDate?.validUntil;
    if (!iso) return { updatedLabel: 'aktuálně', isStale: false };
    const parsed = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) return { updatedLabel: iso, isStale: false };
    const ageDays = (Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24);
    return {
      updatedLabel: parsed.toLocaleDateString('cs-CZ'),
      isStale: ageDays > 10,
    };
  }, [deals]);

  const handleRefresh = () => {
    haptic(6);
    onResetDeals();
    setFeedback(`Obnoveny aktuální slevy (${SEED_DEALS.length} položek).`);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 4000);
  };

  const stores = useMemo(() => ['all', ...Array.from(new Set(deals.map((d) => d.store)))], [deals]);
  const avgDiscount = useMemo(() => {
    const diffs = deals
      .map((d) => discountPct(d.price, d.originalPrice))
      .filter((v): v is number => typeof v === 'number' && v > 0);
    if (diffs.length === 0) return 0;
    return Math.round(diffs.reduce((sum, v) => sum + v, 0) / diffs.length);
  }, [deals]);
  const filtered = useMemo(
    () => deals.filter((d) => (storeFilter === 'all' || d.store === storeFilter) && (catFilter === 'all' || d.nutritionCategory === catFilter)),
    [deals, storeFilter, catFilter],
  );

  return (
    <div className="space-y-5">
      {/* Čistá dvousložková hlavička: stav aktuálnosti + jedno hlavní tlačítko nahrání */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold leading-tight text-[var(--text-main)] sm:text-[26px]">
            Letáky & Slevy
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)] sm:text-sm">
            Aktuální letáky · aktualizováno {updatedLabel}
          </p>
        </div>

        <button
          type="button"
          className="btn-ghost h-10 min-h-[40px] shrink-0 px-4 text-xs"
          onClick={handleRefresh}
        >
          <RotateCcw className="h-4 w-4 text-[var(--brand-700)]" aria-hidden="true" />
          <span>Obnovit slevy</span>
        </button>
      </div>

      {isStale && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[22px] bg-[var(--accent-amber-bg)] px-4 py-3 text-xs font-medium text-[var(--accent-amber-fg)] sm:text-sm"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Letáky jsou starší než 10 dní — zkus klepnout na Obnovit slevy.</span>
        </div>
      )}

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="confirm-pulse flex items-center gap-2 rounded-[22px] bg-[var(--brand-50)] px-4 py-3 text-xs font-semibold text-[var(--brand-700)] sm:text-sm"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Zaoblený souhrn akcí v letácích */}
      <div className="hero-surface p-3.5 sm:p-5">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-[18px] sm:rounded-[20px] bg-white/14 px-2.5 py-2.5 sm:px-4 sm:py-3.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/75 sm:text-[11px]">
              <span className="sm:hidden">Položky</span>
              <span className="hidden sm:inline">Akční položky</span>
            </span>
            <p className="font-display mt-1 text-lg font-bold text-white tabular-nums sm:text-2xl">
              {deals.length}
            </p>
          </div>
          <div className="rounded-[18px] sm:rounded-[20px] bg-white/14 px-2.5 py-2.5 sm:px-4 sm:py-3.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/75 sm:text-[11px]">
              Obchody
            </span>
            <p className="font-display mt-1 text-lg font-bold text-white tabular-nums sm:text-2xl">
              {Math.max(0, stores.length - 1)}
            </p>
          </div>
          <div className="rounded-[18px] sm:rounded-[20px] bg-white/14 px-2.5 py-2.5 sm:px-4 sm:py-3.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/75 sm:text-[11px]">
              <span className="sm:hidden">Ø Sleva</span>
              <span className="hidden sm:inline">Průměrná sleva</span>
            </span>
            <p className="font-display mt-1 text-lg font-bold text-[var(--gold)] tabular-nums whitespace-nowrap sm:text-2xl">
              −{avgDiscount} %
            </p>
          </div>
        </div>
      </div>

      {/* Horizontálně scrollovatelné filtry obchodů a kategorií */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {stores.map((s) => {
            const active = storeFilter === s;
            const dot = STORE_DOT[s];
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStoreFilter(s)}
                className={cx(
                  'inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-95',
                  active
                    ? 'bg-[var(--brand-600)] text-white shadow-2xs'
                    : 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-hairline)] hover:text-[var(--text-main)]',
                )}
              >
                {dot && (
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: active ? 'var(--gold)' : dot }}
                    aria-hidden="true"
                  />
                )}
                <span>{s === 'all' ? 'Všechny obchody' : s}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {NUTR_CATS.map((c) => {
            const active = catFilter === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={cx(
                  'min-h-[34px] shrink-0 rounded-full px-3 py-1 text-xs transition-[background-color,color,transform] duration-150 active:scale-95',
                  active
                    ? 'bg-[var(--brand-50)] font-semibold text-[var(--brand-700)] ring-1 ring-[var(--brand-200)]'
                    : 'bg-[var(--bg-subtle)] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)]',
                )}
              >
                {c === 'all' ? 'Všechny kategorie' : c}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid slev nebo prázdný stav */}
      {filtered.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-10 text-center">
          <SetrilekMascot size="md" />
          <div>
            <h3 className="text-base font-semibold text-[var(--text-main)]">Žádné akční položky pro tento filtr</h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Zkuste vybrat jiný supermarket nebo kategorii surovin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStoreFilter('all');
              setCatFilter('all');
            }}
            className="btn-soft text-xs"
          >
            Zobrazit všechny slevy
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 fade-in-panel">
          {filtered.slice(0, visibleLimit).map((d, idx) => {
            const disc = discountPct(d.price, d.originalPrice);
            const ing = d.ingredientKey ? NUTRITION_DB[d.ingredientKey] : undefined;
            return (
              <div
                key={d.id}
                style={{ '--stagger-idx': Math.min(idx, 11) } as CSSProperties}
                className="card card-interactive card-stagger flex flex-col justify-between p-5"
              >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="chip bg-[var(--bg-subtle)] text-[var(--text-main)]">
                    {STORE_DOT[d.store] && (
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: STORE_DOT[d.store] }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{d.store}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="chip bg-[var(--brand-50)] text-[var(--brand-700)]">{d.nutritionCategory}</span>
                    {d.source === 'upload' && (
                      <span className="chip bg-[var(--accent-sky-bg)] text-[var(--accent-sky-fg)]">Vlastní</span>
                    )}
                    {disc && (
                      <span className="chip bg-[var(--gold-soft)] font-bold text-[var(--gold-text)] tabular-nums">
                        −{disc} %
                      </span>
                    )}
                  </div>
                </div>
                <h3 className="font-display text-[16px] font-bold leading-snug text-[var(--text-main)]">{d.name}</h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Balení: {d.unitLabel}
                  {ing && (
                    <span className="text-[var(--brand-700)]"> · B {ing.per100.protein} g / 100 g</span>
                  )}
                </p>
              </div>
              <div className="mt-4 flex items-end justify-between border-t border-[var(--border-hairline)] pt-3">
                <div>
                  <span className="font-display text-lg font-bold text-[var(--text-main)] tabular-nums">{czk(d.price, true)}</span>
                  {d.originalPrice && (
                    <span className="ml-2 text-xs text-[var(--text-faint)] line-through tabular-nums">
                      {czk(d.originalPrice, true)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Odebrat ${d.name}`}
                  onClick={() => {
                    haptic(8);
                    onRemoveDeal(d.id);
                  }}
                  className="grid h-9 w-9 place-items-center rounded-full text-[var(--text-faint)] transition hover:bg-[var(--accent-rose-bg)] hover:text-[var(--accent-rose-fg)] active:scale-90"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {filtered.length > visibleLimit && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
            className="btn-ghost px-5 text-sm"
          >
            Zobrazit další akce ({filtered.length - visibleLimit} zbývá)
          </button>
        </div>
      )}
    </div>
  );
}
