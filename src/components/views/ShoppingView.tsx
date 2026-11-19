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
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ShopDepartment } from '../../data/nutritionDb';
import type { MealPlan } from '../../types';
import { cx, czk, discountPct } from '../../lib/format';
import { haptic, useAppReducedMotion } from '../../lib/motion';
import { buildShoppingPdfHtml } from '../../lib/pdfExport';
import {
  DEPARTMENT_CONFIG,
  type ShoppingItem,
  buildShoppingList,
  formatGramsHuman,
  getCheckedLeftovers,
  groupShoppingByStoreAndDepartment,
  shoppingListToText,
} from '../../lib/shopping';
import { AnimatedNumber } from '../AnimatedNumber';
import { PdfPreviewModal } from '../PdfPreviewModal';
import { Sheet } from '../Sheet';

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
          Spotřeba v plánu: <strong className="text-[var(--text-main)]">{formatGramsHuman(item.grams)}</strong> · Koupím reálně:
        </span>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={Math.round(item.grams)}
            step={50}
            value={draft}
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

const STORE_DOT: Record<string, string> = {
  Lidl: '#2563eb',
  Kaufland: '#dc2626',
  Albert: '#0284c7',
  Billa: '#d97706',
  Penny: '#e11d48',
  Tesco: '#4f46e5',
  Globus: '#ea580c',
};

export function ShoppingView({
  plan,
  persons,
  checkedKeys,
  onToggleKey,
  hidePantryStaples,
  onTogglePantryStaples,
  homeIngredients = [],
  homeStock = {},
  boughtOverrides,
  onSetBoughtOverride,
  onApplyLeftoversAndNextPlan,
  onApplyLeftoversOnly,
  onOpenProfile,
}: {
  plan: MealPlan;
  persons: number;
  checkedKeys?: string[];
  onToggleKey?: (key: string) => void;
  hidePantryStaples?: boolean;
  onTogglePantryStaples?: (val: boolean) => void;
  homeIngredients?: string[];
  homeStock?: Record<string, number>;
  boughtOverrides?: Record<string, number>;
  onSetBoughtOverride?: (key: string, grams: number | null) => void;
  onApplyLeftoversAndNextPlan?: () => void;
  onApplyLeftoversOnly?: () => void;
  onOpenProfile?: () => void;
}) {
  const [localChecked, setLocalChecked] = useState<Set<string>>(new Set(checkedKeys ?? []));
  const [localHidePantry, setLocalHidePantry] = useState<boolean>(hidePantryStaples ?? false);
  const [localBoughtOverrides, setLocalBoughtOverrides] = useState<Record<string, number>>({});
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [showShareSheet, setShowShareSheet] = useState(false);
  const [pdfHtml, setPdfHtml] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showCompleted, setShowCompleted] = useState(true);
  const [selectedStore, setSelectedStore] = useState<string>('all');
  const timersRef = useRef<Set<number>>(new Set());
  const prefersReducedMotion = useAppReducedMotion();

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const activeHidePantry = hidePantryStaples ?? localHidePantry;
  const setHidePantry = onTogglePantryStaples ?? setLocalHidePantry;
  const activeBoughtOverrides = boughtOverrides ?? localBoughtOverrides;
  const updateBoughtOverride = (key: string, grams: number | null) => {
    if (onSetBoughtOverride) {
      onSetBoughtOverride(key, grams);
    } else {
      setLocalBoughtOverrides((prev) => {
        const next = { ...prev };
        if (grams === null || grams <= 0) delete next[key];
        else next[key] = Math.round(grams);
        return next;
      });
    }
  };

  const activeChecked = useMemo(() => {
    return checkedKeys ? new Set(checkedKeys) : localChecked;
  }, [checkedKeys, localChecked]);

  const toggle = (key: string) => {
    if (onToggleKey) {
      onToggleKey(key);
    } else {
      const next = new Set(localChecked);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      setLocalChecked(next);
    }
  };

  const checkOffInstant = (key: string) => {
    haptic(6);
    setEditingKey((prev) => (prev === key ? null : prev));
    toggle(key);
  };

  const summary = useMemo(
    () =>
      buildShoppingList(plan, persons, {
        hidePantryStaples: activeHidePantry,
        homeIngredients,
        homeStock,
        boughtOverrides: activeBoughtOverrides,
      }),
    [plan, persons, activeHidePantry, homeIngredients, homeStock, activeBoughtOverrides],
  );

  const checkedLeftovers = useMemo(
    () => getCheckedLeftovers(summary, Array.from(activeChecked)),
    [summary, activeChecked],
  );

  const shareText = useMemo(() => shoppingListToText(summary), [summary]);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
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

  const storeGroups = useMemo(() => groupShoppingByStoreAndDepartment(activeItems), [activeItems]);

  const activeStore = useMemo(
    () => (selectedStore === 'all' || storeGroups.some((g) => g.store === selectedStore) ? selectedStore : 'all'),
    [selectedStore, storeGroups],
  );

  const displayedStoreGroups = useMemo(() => {
    if (activeStore === 'all') return storeGroups;
    return storeGroups.filter((g) => g.store === activeStore);
  }, [storeGroups, activeStore]);

  const completedCost = completedItems.reduce((s, i) => s + i.price, 0);
  const remainingCost = activeItems.reduce((s, i) => s + i.price, 0);
  const progressPct =
    summary.items.length > 0 ? Math.round((completedItems.length / summary.items.length) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Hlavička */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-main)] sm:text-2xl">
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
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[var(--bg-elevated)] active:scale-[0.99]"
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
                  setShowShareSheet(false);
                  setPdfHtml(buildShoppingPdfHtml(summary, persons));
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

      <AnimatePresence>
        {pdfHtml && (
          <PdfPreviewModal
            title="Nákupní seznam (PDF)"
            html={pdfHtml}
            onClose={() => setPdfHtml(null)}
          />
        )}
      </AnimatePresence>

      {/* Zaoblený lesně zelený cenový hero přehled s průběhem nákupu (Wise / Rohlík / Bring!) */}
      <section className="hero-surface p-3.5 sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:block absolute -top-12 right-0 h-36 w-36 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative grid grid-cols-3 gap-2 sm:gap-3.5">
          <div className="rounded-[18px] sm:rounded-[20px] bg-white/14 px-2.5 py-2.5 sm:px-4 sm:py-3.5">
            <p className="text-[11px] font-medium text-white/80 sm:text-xs">
              <span className="sm:hidden">Celkem</span>
              <span className="hidden sm:inline">Celkem nákup</span>
            </p>
            <p className="mt-1 text-[16px] leading-tight font-bold tabular-nums whitespace-nowrap text-white sm:text-2xl">
              <AnimatedNumber value={summary.total} duration={0.25} format={(v) => czk(v)} />
            </p>
            <p className="mt-0.5 hidden text-[11px] text-white/75 sm:block">
              {activeHidePantry ? 'Bez spížních základů' : 'Celá akční balení'}
            </p>
          </div>
          <div className="rounded-[18px] sm:rounded-[20px] bg-white/14 px-2.5 py-2.5 sm:px-4 sm:py-3.5">
            <p className="text-[11px] font-medium text-white/80 sm:text-xs">
              Osoba / den
            </p>
            <p className="mt-1 text-[16px] leading-tight font-bold tabular-nums whitespace-nowrap text-white sm:text-2xl">
              <AnimatedNumber value={summary.perPersonPerDay} duration={0.25} format={(v) => czk(v)} />
            </p>
            <p className="mt-0.5 hidden text-[11px] text-white/75 sm:block">Dle spotřeby</p>
          </div>
          <div className="rounded-[18px] sm:rounded-[20px] bg-white/18 px-2.5 py-2.5 sm:px-4 sm:py-3.5">
            <p className="text-[11px] font-medium text-white/85 sm:text-xs">
              <span className="sm:hidden">Ušetříš</span>
              <span className="hidden sm:inline">Ušetříš v akcích</span>
            </p>
            <p className="mt-1 text-[16px] leading-tight font-bold tabular-nums whitespace-nowrap text-[var(--hero-sale-fg)] sm:text-2xl">
              <AnimatedNumber value={summary.savings} duration={0.25} format={(v) => czk(v)} />
            </p>
            <p className="mt-0.5 hidden text-[11px] text-white/75 sm:block">Oproti běžným cenám</p>
          </div>
        </div>

        {summary.items.length > 0 && (
          <div className="relative mt-3 border-t border-white/14 pt-3">
            <div className="flex items-center justify-between gap-2 text-xs text-white/85 tabular-nums">
              <span className="font-medium">
                V košíku <strong className="font-bold text-white">{completedItems.length}</strong> z {summary.items.length}
              </span>
              <span className="font-semibold text-white">
                {activeItems.length === 0 ? 'Vše v košíku' : `Zbývá ${czk(remainingCost)}`}
              </span>
            </div>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/18"
              role="progressbar"
              aria-label="Průběh nákupu"
              aria-valuenow={completedItems.length}
              aria-valuemin={0}
              aria-valuemax={summary.items.length}
            >
              <div
                className="h-full rounded-full bg-[var(--hero-sale-fg)] transition-[width] duration-200 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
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
                  ? 'Olej, máslo, sůl, pepř, koření, cibule a česnek jsou skryté.'
                  : 'Skrýt olej, máslo, sůl, koření, cibuli a česnek ze seznamu.'}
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
            <span className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
              <svg viewBox="0 0 36 36" className="h-8 w-8" fill="none" aria-hidden="true">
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
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-50)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-700)] tabular-nums">
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  Ušetřeno celkem:{' '}
                  <AnimatedNumber value={summary.savings} duration={0.25} format={(v) => czk(v)} />
                </span>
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
                      + {leftover.name}: {formatGramsHuman(leftover.leftoverGrams)}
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
                        onClick={onApplyLeftoversOnly}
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
                  onClick={onApplyLeftoversOnly}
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
                + {leftover.name}: {formatGramsHuman(leftover.leftoverGrams)}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Filtr obchodů – velké palcové pilulky bez layoutId */}
      {storeGroups.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { store: 'all', label: `Vše (${activeItems.length})`, dot: undefined as string | undefined },
            ...storeGroups.map((g) => ({
              store: g.store,
              label: `${g.store} (${g.itemCount})`,
              dot: STORE_DOT[g.store],
            })),
          ].map((tab) => {
            const active = activeStore === tab.store;
            return (
              <button
                key={tab.store}
                type="button"
                onClick={() => setSelectedStore(tab.store)}
                className={cx(
                  'relative flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold tabular-nums transition-[background-color,color,border-color,transform] duration-150 active:scale-95',
                  active
                    ? 'bg-[var(--brand-600)] text-white shadow-2xs'
                    : 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--text-main)]',
                )}
              >
                {tab.dot ? (
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: active ? '#ffffff' : tab.dot }}
                    aria-hidden="true"
                  />
                ) : (
                  <Store className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Aktivní položky k nákupu (Bring! & Rohlík ergonomie na jednu ruku) */}
      {displayedStoreGroups.length > 0 && (
        <div className="space-y-4">
          {displayedStoreGroups.map((sg) => {
            const dot = STORE_DOT[sg.store] ?? (sg.isDealStore ? 'var(--accent-amber-fg)' : 'var(--text-faint)');
            return (
              <section key={sg.store} className="card overflow-hidden">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3.5 sm:px-5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: dot }}
                      aria-hidden="true"
                    />
                    <span className="text-[15px] font-bold text-[var(--text-main)]">{sg.store}</span>
                    <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                      {sg.itemCount} {sg.itemCount === 1 ? 'položka' : sg.itemCount < 5 ? 'položky' : 'položek'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 tabular-nums">
                    {sg.totalSavings >= 1 && (
                      <span className="inline-flex items-center rounded-full bg-[var(--accent-mint-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-mint-fg)]">
                        Ušetříš {czk(sg.totalSavings)}
                      </span>
                    )}
                    <span className="text-[15px] font-bold text-[var(--text-main)]">
                      {czk(sg.totalPrice)}
                    </span>
                  </div>
                </header>

                <div className="grid divide-y divide-[var(--border-hairline)] md:grid-cols-2 md:divide-x md:divide-y-0">
                  {sg.departments.map((dept) => {
                    const DeptIcon = DEPT_ICON[dept.department] ?? Package;
                    const deptLabel = DEPARTMENT_CONFIG[dept.department]?.label ?? dept.title;
                    return (
                    <div key={dept.department} className="p-2.5 sm:p-4 space-y-1">
                      <div className="flex items-center justify-between px-2 pt-1 pb-2">
                        <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          <span className="grid h-6 w-6 place-items-center rounded-lg bg-[var(--brand-50)] text-[var(--brand-700)]">
                            <DeptIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <span>{deptLabel}</span>
                        </span>
                        <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
                          {dept.items.length}
                        </span>
                      </div>

                      <ul className="relative divide-y divide-[var(--border-hairline)]">
                          {dept.items.map((item) => {
                            const isEditing = editingKey === item.key;
                            const quantityText =
                              item.deal && item.packs ? `${item.packs}× ${item.deal.unitLabel}` : item.amountLabel;
                            const hasSavings = item.savings >= 1;
                            const regularPrice =
                              hasSavings && Math.round(item.price + item.savings) > Math.round(item.price)
                                ? item.price + item.savings
                                : null;
                            const disc = item.deal ? discountPct(item.deal.price, item.deal.originalPrice) : null;

                            return (
                            <li key={item.key}>
                              <div className="flex items-center gap-1 py-0.5">
                                <button
                                  type="button"
                                  onClick={() => checkOffInstant(item.key)}
                                  className="group flex min-h-[60px] min-w-0 flex-1 cursor-pointer items-center gap-3.5 rounded-2xl px-2.5 py-2.5 text-left transition-[transform,background-color] duration-150 ease-out hover:bg-[var(--bg-elevated)] active:scale-[0.985] active:bg-[var(--bg-subtle)]"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full border-2 border-[var(--border-strong)] bg-[var(--bg-card)] transition-colors duration-150 group-hover:border-[var(--brand-600)] group-active:bg-[var(--brand-50)]"
                                  />
                                  <span className="min-w-0 flex-1">
                                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                      <span className="text-[15px] font-semibold leading-snug text-[var(--text-main)]">
                                        {item.name}
                                      </span>
                                      <span className="inline-flex items-center rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-bold text-[var(--text-main)] tabular-nums">
                                        {quantityText}
                                      </span>
                                    </span>

                                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)] tabular-nums">
                                      {item.deal && (
                                        <span className="inline-flex items-center gap-1 font-medium text-[var(--brand-700)]">
                                          <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
                                          {item.packs
                                            ? `${item.deal.store} · ${czk(item.deal.price, true)}/ks`
                                            : `${item.deal.store} · ${czk(item.deal.price, true)} / ${item.deal.unitLabel}`}
                                        </span>
                                      )}
                                      {disc ? (
                                        <span className="inline-flex items-center rounded-full bg-[var(--accent-mint-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-mint-fg)]">
                                          −{disc} %
                                        </span>
                                      ) : null}
                                      {(item.leftoverGrams > 0 || (item.deal && item.packs)) && (
                                        <span>Spotřeba {formatGramsHuman(item.grams)}</span>
                                      )}
                                      {item.homeUsedGrams && (
                                        <span className="inline-flex items-center gap-1 font-medium text-[var(--brand-700)]">
                                          <Home className="h-3 w-3 shrink-0" aria-hidden="true" /> −{formatGramsHuman(item.homeUsedGrams)} doma
                                        </span>
                                      )}
                                      {item.leftoverGrams > 0 && (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-50)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-700)]">
                                          <Home className="h-2.5 w-2.5 shrink-0" aria-hidden="true" /> +{formatGramsHuman(item.leftoverGrams)} zbyde
                                        </span>
                                      )}
                                    </span>
                                  </span>

                                  <span className="shrink-0 pl-1 text-right tabular-nums">
                                    <span className="block text-[15px] font-bold leading-tight text-[var(--text-main)]">
                                      {czk(item.price)}
                                    </span>
                                    {regularPrice !== null && (
                                      <span className="mt-0.5 block text-[11px] font-medium text-[var(--text-faint)] line-through">
                                        {czk(regularPrice)}
                                      </span>
                                    )}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setEditingKey(isEditing ? null : item.key)}
                                  title="Upravit skutečně koupenou hmotnost"
                                  aria-label={`Upravit koupenou hmotnost pro ${item.name}`}
                                  aria-expanded={isEditing}
                                  className={cx(
                                    'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl transition active:scale-95',
                                    isEditing || item.isBoughtCustom
                                      ? 'bg-[var(--brand-50)] text-[var(--brand-700)]'
                                      : 'text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]',
                                  )}
                                >
                                  <Scale className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>

                              {isEditing && (
                                <BoughtWeightEditor
                                  item={item}
                                  onUpdate={updateBoughtOverride}
                                  onDone={() => setEditingKey(null)}
                                />
                              )}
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

      {/* Sbalitelná spodní sekce: V košíku (okamžitá bez animovaného sekání při rychlém odškrtávání) */}
      {completedItems.length > 0 && (
        <section className="card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            aria-expanded={showCompleted}
            className="flex min-h-[54px] w-full cursor-pointer items-center justify-between bg-[var(--brand-50)] px-4 py-3 text-sm font-bold text-[var(--brand-700)] transition hover:brightness-95"
          >
            <span className="flex items-center gap-2.5 tabular-nums">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>
                V košíku ({completedItems.length}{' '}
                {completedItems.length === 1 ? 'položka' : completedItems.length < 5 ? 'položky' : 'položek'})
              </span>
            </span>
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold tabular-nums">{czk(completedCost)}</span>
              <ChevronDown
                className={cx('h-4 w-4 transition-transform duration-150', showCompleted && 'rotate-180')}
                aria-hidden="true"
              />
            </div>
          </button>

          {showCompleted && (
            <ul className="relative divide-y divide-[var(--border-hairline)]">
              {completedItems.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => {
                      haptic(6);
                      toggle(item.key);
                    }}
                    className="flex min-h-[54px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left opacity-65 transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.985]"
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--brand-600)] text-white">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 text-sm text-[var(--text-muted)]">
                      <span className="line-through font-medium">{item.name}</span>
                      <span className="line-through text-[var(--text-faint)] tabular-nums"> · {item.amountLabel}</span>
                      <span className="ml-2 text-xs font-normal text-[var(--text-faint)]">
                        ({item.deal?.store ?? 'Běžný nákup'})
                      </span>
                      {item.leftoverGrams > 0 && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[var(--brand-50)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-700)] tabular-nums">
                          +{formatGramsHuman(item.leftoverGrams)} doma
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-right text-sm font-semibold line-through text-[var(--text-faint)] tabular-nums">
                      {czk(item.price)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
