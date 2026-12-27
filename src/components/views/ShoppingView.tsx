import {
  Apple,
  Beef,
  Check,
  ChevronDown,
  Copy,
  Home,
  Mail,
  MessageCircle,
  Milk,
  Package,
  PackageCheck,
  Printer,
  RotateCcw,
  Scale,
  Share2,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Wheat,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { ShopDepartment } from '../../data/nutritionDb';
import { trackEvent } from '../../lib/analytics';
import { cx, czk } from '../../lib/format';
import { haptic, springInterruptible, springSnappy, useAppReducedMotion } from '../../lib/motion';
import { buildShoppingPdfHtml } from '../../lib/pdfExport';
import { STORE_DOT } from '../../lib/presets';
import {
  DEPARTMENT_CONFIG,
  type LeftoverStockItem,
  type ShoppingItem,
  type ShoppingSummary,
  formatGramsHuman,
  formatUnitLabelCs,
  groupShoppingByStoreAndDepartment,
  shoppingListToText,
} from '../../lib/shopping';
import { AnimatedNumber } from '../AnimatedNumber';
import { Sheet } from '../Sheet';

const PdfPreviewModal = lazy(() =>
  import('../PdfPreviewModal').then((m) => ({ default: m.PdfPreviewModal })),
);

function BoughtWeightEditor({
  item,
  onUpdate,
  onDone,
}: {
  item: ShoppingItem;
  onUpdate: (key: string, grams: number | null) => void;
  onDone: () => void;
}) {
  const [draft, setDraft] = useState(() => String(Math.round(item.boughtGrams)));

  useEffect(() => {
    setDraft(String(Math.round(item.boughtGrams)));
  }, [item.boughtGrams]);

  const commitDraft = () => {
    const parsed = Number(draft.trim());
    if (draft.trim() === '' || Number.isNaN(parsed) || parsed <= 0) {
      setDraft(String(Math.round(item.boughtGrams)));
      return;
    }
    const clamped = Math.max(Math.round(item.grams), Math.round(parsed));
    setDraft(String(clamped));
    onUpdate(item.key, clamped);
  };

  return (
    <div className="mx-2 mb-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[var(--text-muted)]">
          Spotřeba v plánu: <strong className="text-[var(--text-main)]">{formatGramsHuman(item.grams, item.key)}</strong> · Koupím reálně:
        </span>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={Math.round(item.grams)}
            step={50}
            value={draft}
            aria-label={`Koupené množství pro ${item.name} v gramech`}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitDraft();
              }
            }}
            className="w-20 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1 text-center font-semibold text-[var(--text-main)] tabular-nums"
          />
          <span className="font-semibold text-[var(--text-muted)]">g</span>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {[100, 250, 500].map((delta) => (
          <button
            key={delta}
            type="button"
            onClick={() => onUpdate(item.key, Math.round(item.boughtGrams) + delta)}
            className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-main)] hover:border-[var(--brand-600)]"
          >
            +{delta} g
          </button>
        ))}
        {item.isBoughtCustom && (
          <button
            type="button"
            onClick={() => onUpdate(item.key, null)}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            <RotateCcw className="h-3 w-3" /> Výchozí
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            commitDraft();
            onDone();
          }}
          className="ml-auto rounded-full bg-[var(--brand-600)] px-3 py-1 text-[11px] font-semibold text-white"
        >
          Hotovo
        </button>
      </div>
    </div>
  );
}

const DEPT_ICON: Record<ShopDepartment, typeof Apple> = {
  veg: Apple,
  meat: Beef,
  dairy: Milk,
  bakery: Wheat,
  pantry: Package,
};

const CELEBRATION_DOTS = [0, 60, 120, 180, 240, 300].map((deg, i) => {
  const rad = (deg * Math.PI) / 180;
  const dist = i % 2 === 0 ? 34 : 28;
  return {
    x: Math.cos(rad) * dist,
    y: Math.sin(rad) * dist,
    color: ['#2B593F', '#3F7A58', '#F6CF65', '#8DD6AA'][i % 4],
    size: i % 2 === 0 ? 5 : 4,
  };
});

export function ShoppingView({
  summary,
  persons,
  checkedKeys,
  onToggleKey,
  hidePantryStaples,
  onTogglePantryStaples,
  homeIngredients = [],
  homeStock = {},
  onSetBoughtOverride,
  pendingLeftovers = [],
  onApplyLeftoversAndNextPlan,
  onApplyLeftoversOnly,
  onOpenProfile,
}: {
  summary: ShoppingSummary;
  persons: number;
  checkedKeys: string[];
  onToggleKey: (key: string) => void;
  hidePantryStaples: boolean;
  onTogglePantryStaples: (val: boolean) => void;
  homeIngredients?: string[];
  homeStock?: Record<string, number>;
  onSetBoughtOverride: (key: string, grams: number | null) => void;
  pendingLeftovers?: LeftoverStockItem[];
  onApplyLeftoversAndNextPlan?: () => void;
  onApplyLeftoversOnly?: () => void;
  onOpenProfile?: () => void;
}) {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [showShareSheet, setShowShareSheet] = useState(false);
  const [pdfHtml, setPdfHtml] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [leftoversSavedMsg, setLeftoversSavedMsg] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(true);
  const [selectedStore, setSelectedStore] = useState<string>('all');
  const [checkingKeys, setCheckingKeys] = useState<Set<string>>(() => new Set());
  const timersRef = useRef<Set<number>>(new Set());
  const prefersReducedMotion = useAppReducedMotion();

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const activeHidePantry = hidePantryStaples;
  const setHidePantry = onTogglePantryStaples;
  const updateBoughtOverride = onSetBoughtOverride;
  const activeChecked = useMemo(() => new Set(checkedKeys), [checkedKeys]);
  const checkedLeftovers = pendingLeftovers;
  const toggle = onToggleKey;

  const handleSaveLeftoversOnly = () => {
    if (!onApplyLeftoversOnly) return;
    const count = checkedLeftovers.length;
    onApplyLeftoversOnly();
    setLeftoversSavedMsg(
      count > 0
        ? `Uloženo do „Co mám doma“ (${count} ${count === 1 ? 'surovina' : count < 5 ? 'suroviny' : 'surovin'}). Aktuální jídelníček zůstal beze změny.`
        : 'Zásoby uloženy do „Co mám doma“. Aktuální jídelníček zůstal beze změny.',
    );
    const timerId = window.setTimeout(() => {
      timersRef.current.delete(timerId);
      setLeftoversSavedMsg(null);
    }, 4000);
    timersRef.current.add(timerId);
  };

  const checkOffInstant = (key: string) => {
    if (checkingKeys.has(key)) return;
    haptic(6);
    setEditingKey((prev) => (prev === key ? null : prev));
    if (prefersReducedMotion) {
      toggle(key);
      return;
    }
    setCheckingKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
    const timerId = window.setTimeout(() => {
      timersRef.current.delete(timerId);
      setCheckingKeys((prev) => {
        if (!prev.has(key)) return prev;
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      toggle(key);
    }, 300);
    timersRef.current.add(timerId);
  };

  const shareText = useMemo(() => shoppingListToText(summary), [summary]);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      trackEvent('shopping_shared', 'copy');
      setCopied(true);
      const timerId = window.setTimeout(() => {
        timersRef.current.delete(timerId);
        setCopied(false);
      }, 2000);
      timersRef.current.add(timerId);
    } catch {
      /* clipboard blocked */
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: 'Šetřílek – Nákupní seznam',
        text: shareText,
      });
      trackEvent('shopping_shared', 'native');
      setShowShareSheet(false);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        await copyList();
      }
    }
  };

  const activeItems = useMemo(
    () => summary.items.filter((i) => !activeChecked.has(i.key)),
    [summary.items, activeChecked],
  );

  const completedItems = useMemo(
    () => summary.items.filter((i) => activeChecked.has(i.key)),
    [summary.items, activeChecked],
  );

  const stableStoreOrder = useMemo(
    () => groupShoppingByStoreAndDepartment(summary.items).map((g) => g.store),
    [summary.items],
  );

  const storeGroups = useMemo(
    () => groupShoppingByStoreAndDepartment(activeItems, stableStoreOrder),
    [activeItems, stableStoreOrder],
  );

  const activeStore = useMemo(
    () => (selectedStore === 'all' || storeGroups.some((g) => g.store === selectedStore) ? selectedStore : 'all'),
    [selectedStore, storeGroups],
  );

  const displayedStoreGroups = useMemo(() => {
    if (activeStore === 'all') return storeGroups;
    return storeGroups.filter((g) => g.store === activeStore);
  }, [storeGroups, activeStore]);

  const completedCost = completedItems.reduce((s, i) => s + i.price, 0);

  return (
    <div className="space-y-5">
      {/* Hlavička */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold leading-tight text-[var(--text-main)] sm:text-[26px]">
            Nákupní seznam
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)] sm:text-sm">
            {summary.days} {summary.days === 1 ? 'den' : summary.days < 5 ? 'dny' : 'dní'} pro {persons}{' '}
            {persons === 1 ? 'osobu' : persons < 5 ? 'osoby' : 'osob'} · rozděleno podle oddělení
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn-primary h-10 min-h-[40px] px-4 text-xs"
            onClick={() => setShowShareSheet(true)}
            title="Sdílet, zkopírovat nebo uložit nákupní seznam jako PDF"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Sdílet nákup</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showShareSheet && (
          <Sheet
            onClose={() => setShowShareSheet(false)}
            labelledBy="share-shopping-title"
            maxWidthClass="md:max-w-md"
            header={
              <header className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 id="share-shopping-title" className="text-base font-bold text-[var(--text-main)]">
                      Sdílet nákupní seznam
                    </h2>
                    <p className="truncate text-xs text-[var(--text-muted)] tabular-nums">
                      {summary.items.length} položek · {czk(summary.total)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowShareSheet(false)}
                  aria-label="Zavřít sdílení"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </header>
            }
            bodyClassName="p-4 sm:p-5 space-y-2.5"
            footer={
              <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-5 py-3">
                <button
                  type="button"
                  onClick={() => setShowShareSheet(false)}
                  className="btn-ghost min-h-[44px] w-full rounded-full text-sm font-semibold"
                >
                  Zpět na nákupní seznam
                </button>
              </footer>
            }
          >
            <div className="grouped-list">
              {canNativeShare && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--bg-elevated)] active:scale-[0.99]"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[var(--text-main)]">Sdílet přes aplikace v zařízení</div>
                    <div className="text-xs text-[var(--text-muted)]">WhatsApp, Zprávy, Poznámky, AirDrop…</div>
                  </div>
                </button>
              )}

              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShowShareSheet(false)}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--bg-elevated)] active:scale-[0.99]"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--accent-mint-bg)] text-[var(--accent-mint-fg)]">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[var(--text-main)]">Poslat přes WhatsApp</div>
                  <div className="text-xs text-[var(--text-muted)]">Otevře zprávu rozdělenou podle obchodů</div>
                </div>
              </a>

              <a
                href={`mailto:?subject=${encodeURIComponent('Šetřílek – Nákupní seznam')}&body=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShowShareSheet(false)}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--bg-elevated)] active:scale-[0.99]"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--accent-sky-bg)] text-[var(--accent-sky-fg)]">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[var(--text-main)]">Poslat e-mailem</div>
                  <div className="text-xs text-[var(--text-muted)]">Předvyplní celý seznam do nové zprávy</div>
                </div>
              </a>

              <button
                type="button"
                onClick={() => void copyList()}
                className={cx(
                  'flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--bg-elevated)] active:scale-[0.99]',
                  copied && 'confirm-pulse bg-[var(--brand-50)]/60',
                )}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-main)]">
                  {copied ? <Check className="h-4 w-4 text-[var(--brand-700)]" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[var(--text-main)]">
                    {copied ? 'Zkopírováno do schránky ✓' : 'Zkopírovat text do schránky'}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">Do Poznámek, Messengeru nebo SMS</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  trackEvent('pdf_exported', 'shopping');
                  setShowShareSheet(false);
                  setPdfHtml(buildShoppingPdfHtml(summary, persons, Array.from(activeChecked)));
                }}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--bg-elevated)] active:scale-[0.99]"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--accent-amber-bg)] text-[var(--accent-amber-fg)]">
                  <Printer className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[var(--text-main)]">Vytisknout / uložit jako PDF</div>
                  <div className="text-xs text-[var(--text-muted)]">Náhled A4 s návratem zpět do aplikace</div>
                </div>
              </button>
            </div>
          </Sheet>
        )}
      </AnimatePresence>

      <Suspense fallback={null}>
        <AnimatePresence>
          {pdfHtml && (
            <PdfPreviewModal
              title="Nákupní seznam (PDF)"
              html={pdfHtml}
              onClose={() => setPdfHtml(null)}
            />
          )}
        </AnimatePresence>
      </Suspense>

      {/* Zaoblený lesní cenový hero přehled s medově zlatou úsporou a lištou postupu */}
      <section className="hero-surface p-4 sm:p-5 tabular-nums">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-white/80">
              Celkem za nákup · {activeHidePantry ? 'bez spíže' : 'celá balení'}
            </p>
            <p className="font-display mt-1 text-3xl font-bold leading-none text-white sm:text-4xl">
              <AnimatedNumber value={summary.total} duration={0.25} format={(v) => czk(v)} />
            </p>
          </div>
          {summary.savings > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-3.5 py-1.5 text-xs font-bold text-[var(--gold-ink)] shadow-xs">
              <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Ušetříš <AnimatedNumber value={summary.savings} duration={0.25} format={(v) => czk(v)} />
              </span>
            </span>
          )}
        </div>

        {/* Medově zlatý indikátor průběhu nákupu */}
        {summary.items.length > 0 && (
          <div className="mt-3.5 h-2 overflow-hidden rounded-full bg-white/16" aria-hidden="true">
            <div
              className="h-full rounded-full bg-[var(--gold)] transition-[width] duration-300 ease-out"
              style={{
                width: `${Math.min(100, Math.round((completedItems.length / summary.items.length) * 100))}%`,
              }}
            />
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-white/80">
          <span>
            {activeItems.length === 0 && completedItems.length > 0
              ? 'Vše v košíku'
              : `Zbývá koupit ${activeItems.length} ${activeItems.length === 1 ? 'položka' : activeItems.length < 5 ? 'položky' : 'položek'}`}
            {completedItems.length > 0 && activeItems.length > 0
              ? ` · ${completedItems.length}/${summary.items.length} v košíku`
              : ''}
          </span>
          <span className="font-medium text-white/90">
            <AnimatedNumber value={summary.perPersonPerDay} duration={0.25} format={(v) => czk(v)} /> / os. / den
          </span>
        </div>
      </section>

      {/* Apple Grouped Inset: Spíž & domácí zásoby */}
      <div className="grouped-list">
        <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-[var(--bg-elevated)]">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--accent-amber-bg)] text-[var(--accent-amber-fg)]">
              <PackageCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--text-main)]">
                Mám doma základní spíž
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {activeHidePantry
                  ? 'Olivový olej, máslo, cibule, česnek, med a sójová omáčka jsou skryté.'
                  : 'Skrýt olivový olej, máslo, cibuli, česnek, med a sójovou omáčku ze seznamu.'}
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={activeHidePantry}
            onChange={(e) => setHidePantry(e.target.checked)}
            className="h-5 w-5 shrink-0 rounded-md accent-[var(--brand-600)]"
          />
        </label>

        {(homeIngredients.length > 0 || Object.keys(homeStock).length > 0 || (summary.homeExcludedCount ?? 0) > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--brand-50)] px-4 py-2.5 text-xs text-[var(--brand-700)]">
            <span className="flex items-center gap-2 font-medium">
              <Home className="h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>{summary.homeExcludedCount ?? 0}</strong>{' '}
                {(summary.homeExcludedCount ?? 0) === 1
                  ? 'položka plně pokryta'
                  : (summary.homeExcludedCount ?? 0) >= 2 && (summary.homeExcludedCount ?? 0) <= 4
                    ? 'položky plně pokryty'
                    : 'položek plně pokryto'}{' '}
                ze zásob doma ({Math.max(homeIngredients.length, Object.keys(homeStock).length)} nastaveno).
              </span>
            </span>
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="font-bold underline underline-offset-2 hover:opacity-80"
              >
                Upravit v profilu
              </button>
            )}
          </div>
        )}
      </div>

      {/* Stav: Vše nakoupeno */}
      <AnimatePresence>
        {activeItems.length === 0 && completedItems.length > 0 && (
          <motion.div
            key="shopping-all-done"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="card flex flex-col items-center p-6 sm:p-8 text-center"
          >
            <span className="relative mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
              {!prefersReducedMotion && (
                <span className="pointer-events-none absolute inset-0" aria-hidden="true">
                  <motion.span
                    className="absolute inset-0 rounded-2xl border-2 border-[var(--brand-500)]"
                    initial={{ scale: 0.85, opacity: 0.6 }}
                    animate={{ scale: 1.45, opacity: 0 }}
                    transition={{ duration: 0.45, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  />
                  {CELEBRATION_DOTS.map((d, idx) => (
                    <motion.span
                      key={idx}
                      className="absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        width: d.size,
                        height: d.size,
                        marginLeft: -d.size / 2,
                        marginTop: -d.size / 2,
                        backgroundColor: d.color,
                      }}
                      initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                      animate={{ x: d.x, y: d.y, scale: [0, 1.15, 0], opacity: [0, 0.9, 0] }}
                      transition={{ duration: 0.55, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    />
                  ))}
                </span>
              )}
              <svg viewBox="0 0 36 36" className="relative h-8 w-8" fill="none" aria-hidden="true">
                <motion.circle
                  cx="18"
                  cy="18"
                  r="14"
                  stroke="currentColor"
                  strokeWidth="2.25"
                  strokeOpacity="0.28"
                  initial={{ pathLength: prefersReducedMotion ? 1 : 0, opacity: prefersReducedMotion ? 1 : 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: [0.16, 1, 0.3, 1] }}
                />
                <motion.path
                  d="M11.5 18.5L16 23L25 13.5"
                  stroke="currentColor"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: prefersReducedMotion ? 1 : 0, opacity: prefersReducedMotion ? 1 : 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.32,
                    delay: prefersReducedMotion ? 0 : 0.14,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                />
              </svg>
            </span>
            <h3 className="text-lg font-semibold text-[var(--text-main)]">Vše nakoupeno</h3>
            <p className="mt-1 text-xs text-[var(--text-muted)] sm:text-sm">
              Všech {completedItems.length}{' '}
              {completedItems.length === 1 ? 'položka' : completedItems.length < 5 ? 'položky' : 'položek'} ze seznamu máte v košíku.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {summary.savings > 0 && (
                <motion.span
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.9, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={prefersReducedMotion ? { duration: 0 } : { ...springSnappy, delay: 0.2 }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3.5 py-1.5 text-xs font-bold text-[var(--gold-text)] tabular-nums"
                >
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  Ušetřeno celkem:{' '}
                  <AnimatedNumber value={summary.savings} duration={0.25} format={(v) => czk(v)} />
                </motion.span>
              )}
              <span className="inline-flex items-center rounded-full bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-muted)] tabular-nums">
                Celkem v košíku:{' '}
                <AnimatedNumber value={summary.total} duration={0.25} format={(v) => czk(v)} />
              </span>
            </div>

            {checkedLeftovers.length > 0 && (
              <div className="mt-5 w-full max-w-lg rounded-2xl border border-[var(--brand-200)] bg-[var(--brand-50)] p-4 text-left">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--brand-700)]">
                  <Home className="h-3.5 w-3.5 shrink-0" />
                  <span>Přebytky ze zakoupených balení se uloží do „Co mám doma“ na příště:</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {checkedLeftovers.map((leftover) => (
                    <span
                      key={leftover.key}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-card)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-700)] ring-1 ring-inset ring-[var(--brand-200)] tabular-nums"
                    >
                      + {leftover.name}: {formatGramsHuman(leftover.leftoverGrams, leftover.key)}
                    </span>
                  ))}
                </div>
                {(onApplyLeftoversAndNextPlan || onApplyLeftoversOnly) && (
                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    {onApplyLeftoversAndNextPlan && (
                      <button
                        type="button"
                        onClick={onApplyLeftoversAndNextPlan}
                        className="btn-primary h-10 px-4 text-xs"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Uložit zbytky a naplánovat další týden</span>
                      </button>
                    )}
                    {onApplyLeftoversOnly && (
                      <button
                        type="button"
                        onClick={handleSaveLeftoversOnly}
                        className="btn-ghost h-10 px-3.5 text-xs"
                      >
                        Jen uložit do zásob
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Průběžný přehled přebytků z odškrtnutých položek během nákupu */}
      {leftoversSavedMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--brand-200)] bg-[var(--brand-50)] px-4 py-3 text-xs font-medium text-[var(--brand-700)]"
        >
          <span className="inline-flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{leftoversSavedMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setLeftoversSavedMsg(null)}
            aria-label="Zavřít potvrzení"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
      {activeItems.length > 0 && checkedLeftovers.length > 0 && (
        <section className="rounded-2xl border border-[var(--brand-200)] bg-[var(--brand-50)] px-4 py-3 text-xs text-[var(--brand-700)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Home className="h-3.5 w-3.5 shrink-0" />
              <span>Z košíku zbyde doma na příště:</span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {onApplyLeftoversOnly && (
                <button
                  type="button"
                  onClick={handleSaveLeftoversOnly}
                  className="font-bold underline underline-offset-2 hover:opacity-80"
                >
                  Přidat do „Co mám doma“ hned
                </button>
              )}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {checkedLeftovers.map((leftover) => (
              <span
                key={leftover.key}
                className="inline-flex items-center rounded-full bg-[var(--bg-card)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-700)] ring-1 ring-inset ring-[var(--brand-200)] tabular-nums"
              >
                + {leftover.name}: {formatGramsHuman(leftover.leftoverGrams, leftover.key)}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Filtr obchodů s plynulou pilulkou (layoutScroll pro správnou pozici při horizontálním posunu) */}
      {storeGroups.length > 1 && (
        <motion.div layoutScroll className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {[
            { store: 'all', label: `Vše (${activeItems.length})`, dot: undefined as string | undefined, isDeal: false },
            ...storeGroups.map((g) => ({
              store: g.store,
              label: `${g.store} (${g.itemCount})`,
              dot: STORE_DOT[g.store],
              isDeal: g.isDealStore,
            })),
          ].map((tab) => {
            const active = activeStore === tab.store;
            return (
              <button
                key={tab.store}
                type="button"
                onClick={() => setSelectedStore(tab.store)}
                className={cx(
                  'relative flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-[color,transform] duration-150 active:scale-95',
                  active
                    ? 'text-white'
                    : 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-hairline)] hover:text-[var(--text-main)]',
                )}
              >
                {active && (
                  <motion.span
                    layoutId={prefersReducedMotion ? undefined : 'shopping-store-pill'}
                    transition={springInterruptible}
                    className="absolute inset-0 rounded-full bg-[var(--brand-600)] shadow-2xs"
                    aria-hidden="true"
                  />
                )}
                {tab.dot ? (
                  <span
                    className="relative z-10 h-2 w-2 rounded-full"
                    style={{ backgroundColor: active ? '#ffffff' : tab.dot }}
                    aria-hidden="true"
                  />
                ) : (
                  <Store className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </motion.div>
      )}

      {/* Aktivní položky k nákupu */}
      {displayedStoreGroups.length > 0 && (
        <div className="space-y-4">
          {displayedStoreGroups.map((sg) => {
            const dot = STORE_DOT[sg.store] ?? (sg.isDealStore ? 'var(--accent-amber-fg)' : 'var(--text-faint)');
            return (
              <section key={sg.store} className="card overflow-hidden">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: dot }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-bold text-[var(--text-main)]">{sg.store}</span>
                    <span className="text-xs text-[var(--text-faint)]">
                      {sg.itemCount} {sg.itemCount === 1 ? 'položka' : sg.itemCount < 5 ? 'položky' : 'položek'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {sg.totalSavings > 0 && (
                      <span className="chip bg-[var(--gold-soft)] font-bold text-[var(--gold-text)] tabular-nums">
                        Ušetříš {czk(sg.totalSavings)}
                      </span>
                    )}
                    <span className="font-display text-sm font-bold text-[var(--text-main)] tabular-nums">
                      {czk(sg.totalPrice)}
                    </span>
                  </div>
                </header>

                <div className="grid divide-y divide-[var(--border-hairline)] md:grid-cols-2 md:divide-x md:divide-y-0">
                  {sg.departments.map((dept) => {
                    const DeptIcon = DEPT_ICON[dept.department] ?? Package;
                    const deptLabel = DEPARTMENT_CONFIG[dept.department]?.label ?? dept.title;
                    return (
                    <div key={dept.department} className="p-3 sm:p-4 space-y-1.5">
                      <div className="flex items-center justify-between px-1 pb-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          <DeptIcon className="h-3.5 w-3.5 text-[var(--brand-700)]" aria-hidden="true" />
                          <span>{deptLabel}</span>
                        </span>
                        <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
                          {dept.items.length}
                        </span>
                      </div>

                      <ul className="relative divide-y divide-[var(--border-hairline)]">
                          {dept.items.map((item) => {
                            const isEditing = editingKey === item.key;
                            const isChecking = checkingKeys.has(item.key);
                            return (
                            <li
                              key={item.key}
                              className="t-row"
                              data-state={isChecking ? 'closed' : 'open'}
                            >
                              <div className="t-row-clip">
                              <div className="t-row-inner flex items-center gap-1">
                                <button
                                  type="button"
                                  role="checkbox"
                                  onClick={() => checkOffInstant(item.key)}
                                  aria-checked={isChecking}
                                  className="group flex min-h-[52px] min-w-0 flex-1 items-center gap-3.5 rounded-2xl px-2.5 py-2.5 text-left transition-[transform,background-color] duration-150 ease-out hover:bg-[var(--bg-elevated)] active:scale-[0.985]"
                                >
                                  <span
                                    aria-hidden="true"
                                    data-checked={isChecking ? 'true' : 'false'}
                                    className="t-check grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-[var(--border-strong)] text-white group-hover:border-[var(--brand-600)]"
                                  >
                                    <svg
                                      viewBox="0 0 12 12"
                                      className="h-3.5 w-3.5"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2.2"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    >
                                      <path d="M2.2 6.4L4.9 9.1L9.8 3.2" />
                                    </svg>
                                  </span>
                                  <span className="min-w-0 flex-1 text-sm">
                                    <span className="flex flex-wrap items-baseline gap-x-1.5">
                                      <span
                                        className={cx(
                                          'font-semibold transition-colors duration-150',
                                          isChecking
                                            ? 'line-through text-[var(--text-muted)]'
                                            : 'text-[var(--text-main)]',
                                        )}
                                      >
                                        {item.name}
                                      </span>
                                      <span className="font-bold text-[var(--text-main)] tabular-nums">
                                        · {item.deal && item.packs ? `${item.packs}× ${formatUnitLabelCs(item.deal.unitLabel)}` : item.amountLabel}
                                      </span>
                                    </span>

                                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                                      {(item.leftoverGrams > 0 || (item.deal && item.packs)) && (
                                        <span>Spotřeba: {formatGramsHuman(item.grams, item.key)}</span>
                                      )}
                                      {item.deal && (
                                        <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-amber-fg)]">
                                          <Tag className="h-3 w-3 shrink-0" />
                                          {item.packs
                                            ? `${item.deal.store} (${czk(item.deal.price, true)}/ks)`
                                            : `${item.deal.store}: ${czk(item.deal.price, true)} / ${formatUnitLabelCs(item.deal.unitLabel)}`}
                                        </span>
                                      )}
                                      {item.homeUsedGrams && (
                                        <span className="inline-flex items-center gap-1 font-medium text-[var(--brand-700)]">
                                          <Home className="h-3 w-3 shrink-0" /> −{formatGramsHuman(item.homeUsedGrams, item.key)} doma
                                        </span>
                                      )}
                                      {item.leftoverGrams > 0 && (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-50)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-700)] tabular-nums">
                                          <Home className="h-2.5 w-2.5 shrink-0" /> +{formatGramsHuman(item.leftoverGrams, item.key)} na příště
                                        </span>
                                      )}
                                    </span>
                                  </span>
                                  <span className="shrink-0 text-right text-sm font-bold text-[var(--text-main)] tabular-nums">
                                    {czk(item.price)}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setEditingKey(isEditing ? null : item.key)}
                                  title="Upravit skutečně koupenou hmotnost"
                                  aria-label={`Upravit koupenou hmotnost pro ${item.name}`}
                                  aria-expanded={isEditing}
                                  className={cx(
                                    'grid h-9 w-9 shrink-0 place-items-center rounded-xl transition active:scale-95',
                                    isEditing || item.isBoughtCustom
                                      ? 'bg-[var(--brand-50)] text-[var(--brand-700)]'
                                      : 'text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]',
                                  )}
                                >
                                  <Scale className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <AnimatePresence initial={false}>
                                {isEditing && (
                                  <motion.div
                                    key={`edit-${item.key}`}
                                    style={{ transformOrigin: 'top right' }}
                                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -6 }}
                                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -4 }}
                                    transition={prefersReducedMotion ? { duration: 0.08 } : springInterruptible}
                                  >
                                      <BoughtWeightEditor
                                        item={item}
                                        onUpdate={updateBoughtOverride}
                                        onDone={() => setEditingKey(null)}
                                      />
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </li>
                            );
                          })}
                      </ul>
                    </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Sbalitelná spodní sekce: V košíku */}
      {completedItems.length > 0 && (
        <section className="card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            aria-expanded={showCompleted}
            className="flex min-h-[52px] w-full items-center justify-between bg-[var(--brand-50)] px-4 py-3 text-sm font-bold text-[var(--brand-700)] transition hover:brightness-95"
          >
            <span className="flex items-center gap-2.5">
              <ShoppingBag className="h-4 w-4" />
              <span>
                V košíku ({completedItems.length}{' '}
                {completedItems.length === 1 ? 'položka' : completedItems.length < 5 ? 'položky' : 'položek'})
              </span>
            </span>
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold tabular-nums">{czk(completedCost)}</span>
              <motion.span
                animate={{ rotate: showCompleted ? 180 : 0 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              >
                <ChevronDown className="h-4 w-4" />
              </motion.span>
            </div>
          </button>

          <AnimatePresence initial={false}>
            {showCompleted && (
              <motion.ul
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="relative divide-y divide-[var(--border-hairline)]"
              >
                {completedItems.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => {
                        haptic(6);
                        toggle(item.key);
                      }}
                      className="flex min-h-[50px] w-full items-center gap-3.5 px-4 py-2.5 text-left opacity-55 transition-[transform,opacity] duration-150 hover:opacity-85 active:scale-[0.985]"
                    >
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--brand-600)] text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 text-sm text-[var(--text-muted)]">
                        <span className="line-through font-medium">{item.name}</span>
                        <span className="line-through text-[var(--text-faint)]"> · {item.amountLabel}</span>
                        <span className="ml-2 text-xs text-[var(--text-faint)] font-normal">
                          ({item.deal?.store ?? 'Běžný nákup'})
                        </span>
                        {item.leftoverGrams > 0 && (
                          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[var(--brand-50)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-700)] tabular-nums">
                            +{formatGramsHuman(item.leftoverGrams, item.key)} → Co mám doma
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-right text-sm font-semibold line-through text-[var(--text-faint)] tabular-nums">
                        {czk(item.price)}
                      </span>
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </section>
      )}
    </div>
  );
}
