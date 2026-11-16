import {
  Apple,
  Beef,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileDown,
  Home,
  Milk,
  Package,
  PackageCheck,
  ShoppingBag,
  Store,
  Tag,
  Wheat,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { ShopDepartment } from '../../data/nutritionDb';
import type { MealPlan } from '../../types';
import { cx, czk } from '../../lib/format';
import { haptic, springBouncy } from '../../lib/motion';
import { exportShoppingToPDF } from '../../lib/pdfExport';
import {
  DEPARTMENT_CONFIG,
  buildShoppingList,
  groupShoppingByStoreAndDepartment,
  shoppingListToText,
} from '../../lib/shopping';
import { AnimatedNumber } from '../AnimatedNumber';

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
  onOpenProfile?: () => void;
}) {
  const [localChecked, setLocalChecked] = useState<Set<string>>(new Set(checkedKeys ?? []));
  const [localHidePantry, setLocalHidePantry] = useState<boolean>(hidePantryStaples ?? false);
  const [copied, setCopied] = useState(false);
  const [showCompleted, setShowCompleted] = useState(true);
  const [selectedStore, setSelectedStore] = useState<string>('all');
  const [poppingKeys, setPoppingKeys] = useState<Set<string>>(new Set());

  const activeHidePantry = hidePantryStaples ?? localHidePantry;
  const setHidePantry = onTogglePantryStaples ?? setLocalHidePantry;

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

  const checkOffWithPop = (key: string) => {
    if (poppingKeys.has(key)) return;
    haptic([6, 22, 8]);
    setPoppingKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
    window.setTimeout(() => {
      toggle(key);
      setPoppingKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }, 200);
  };

  const summary = useMemo(
    () => buildShoppingList(plan, persons, { hidePantryStaples: activeHidePantry, homeIngredients, homeStock }),
    [plan, persons, activeHidePantry, homeIngredients, homeStock],
  );

  const copyList = async () => {
    await navigator.clipboard.writeText(shoppingListToText(summary));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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

  const displayedStoreGroups = useMemo(() => {
    if (selectedStore === 'all') return storeGroups;
    return storeGroups.filter((g) => g.store === selectedStore);
  }, [storeGroups, selectedStore]);

  const completedCost = completedItems.reduce((s, i) => s + i.price, 0);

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
            className="btn-ghost h-10 min-h-[40px] px-3.5 text-xs"
            onClick={() => exportShoppingToPDF(summary, persons)}
            title="Otevře tiskový náhled pro PDF"
          >
            <FileDown className="h-4 w-4 text-[var(--brand-700)]" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            className={cx('btn h-10 min-h-[40px] px-4 text-xs', copied ? 'btn-primary' : 'btn-primary')}
            onClick={copyList}
            title="Zkopíruje seznam pro WhatsApp nebo Poznámky"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Zkopírováno' : 'Kopírovat seznam'}</span>
          </button>
        </div>
      </div>

      {/* Zaoblený botanický cenový hero přehled (sladěný s DaySummary) */}
      <section className="hero-surface p-4 sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -right-12 h-44 w-44 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative grid grid-cols-3 gap-2.5 sm:gap-3.5">
          <div className="rounded-[20px] bg-white/14 px-3 py-3 backdrop-blur-xs sm:px-4 sm:py-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75 sm:text-xs">
              Celkem nákup
            </p>
            <p className="mt-1 text-lg font-extrabold tabular-nums text-white sm:text-2xl">
              <AnimatedNumber value={summary.total} format={(v) => czk(v)} />
            </p>
            <p className="mt-0.5 hidden text-[11px] text-white/75 sm:block">
              {activeHidePantry ? 'Bez spížních základů' : 'Celá akční balení'}
            </p>
          </div>
          <div className="rounded-[20px] bg-white/14 px-3 py-3 backdrop-blur-xs sm:px-4 sm:py-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75 sm:text-xs">
              Osoba / den
            </p>
            <p className="mt-1 text-lg font-extrabold tabular-nums text-white sm:text-2xl">
              <AnimatedNumber value={summary.perPersonPerDay} format={(v) => czk(v)} />
            </p>
            <p className="mt-0.5 hidden text-[11px] text-white/75 sm:block">Dle spotřeby</p>
          </div>
          <div className="rounded-[20px] bg-white/18 px-3 py-3 backdrop-blur-xs sm:px-4 sm:py-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/80 sm:text-xs">
              Úspora v akcích
            </p>
            <p className="mt-1 text-lg font-extrabold tabular-nums text-[#B4F5C8] sm:text-2xl">
              <AnimatedNumber value={summary.savings} format={(v) => czk(v)} />
            </p>
            <p className="mt-0.5 hidden text-[11px] text-white/75 sm:block">Oproti regálovým cenám</p>
          </div>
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
      {activeItems.length === 0 && completedItems.length > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="card flex flex-col items-center p-6 text-center"
        >
          <span className="mb-2 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <h3 className="text-base font-bold text-[var(--text-main)]">Všechno je v košíku</h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Všechny položky ze seznamu máte odškrtnuté.</p>
        </motion.div>
      )}

      {/* Filtr obchodů s plynulou pilulkou */}
      {storeGroups.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {[
            { store: 'all', label: `Vše (${activeItems.length})`, dot: undefined as string | undefined, isDeal: false },
            ...storeGroups.map((g) => ({
              store: g.store,
              label: `${g.store} (${g.itemCount})`,
              dot: STORE_DOT[g.store],
              isDeal: g.isDealStore,
            })),
          ].map((tab) => {
            const active = selectedStore === tab.store;
            return (
              <button
                key={tab.store}
                type="button"
                onClick={() => setSelectedStore(tab.store)}
                className={cx(
                  'relative flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors active:scale-95',
                  active
                    ? 'text-white'
                    : 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-hairline)] hover:text-[var(--text-main)]',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="shopping-store-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--brand-600)]"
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
        </div>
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
                      <span className="chip bg-[var(--brand-50)] text-[var(--brand-700)] tabular-nums">
                        Ušetříš {czk(sg.totalSavings)}
                      </span>
                    )}
                    <span className="text-sm font-bold text-[var(--text-main)] tabular-nums">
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
                        <AnimatePresence mode="popLayout" initial={false}>
                          {dept.items.map((item) => {
                            const isPopping = poppingKeys.has(item.key);
                            return (
                            <motion.li
                              key={item.key}
                              layout
                              initial={{ opacity: 0, scale: 0.98 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, x: 18, scale: 0.96 }}
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            >
                              <button
                                type="button"
                                onClick={() => checkOffWithPop(item.key)}
                                className="group flex min-h-[52px] w-full items-center gap-3.5 rounded-2xl px-2.5 py-2.5 text-left transition hover:bg-[var(--bg-elevated)] active:scale-[0.985]"
                              >
                                {/* iOS Reminders kruhový checkbox s pružinovým odškrtnutím */}
                                <motion.span
                                  aria-hidden="true"
                                  animate={isPopping ? { scale: [1, 1.24, 1] } : { scale: 1 }}
                                  transition={springBouncy}
                                  className={cx(
                                    'grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors',
                                    isPopping
                                      ? 'border-[var(--brand-600)] bg-[var(--brand-600)] text-white'
                                      : 'border-[var(--border-strong)] group-hover:border-[var(--brand-600)]',
                                  )}
                                >
                                  {isPopping && <Check className="h-3.5 w-3.5" />}
                                </motion.span>
                                <span className={cx('min-w-0 flex-1 text-sm transition-opacity', isPopping && 'line-through opacity-55')}>
                                  <span className="flex flex-wrap items-baseline gap-x-1.5">
                                    <span className="font-semibold text-[var(--text-main)]">{item.name}</span>
                                    <span className="font-bold text-[var(--text-main)] tabular-nums">
                                      · {item.deal && item.packs ? `${item.packs}× ${item.deal.unitLabel}` : item.amountLabel}
                                    </span>
                                  </span>

                                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                                    {item.deal && item.packs && (
                                      <span>Potřeba: {item.amountLabel}</span>
                                    )}
                                    {item.deal && (
                                      <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-amber-fg)]">
                                        <Tag className="h-3 w-3 shrink-0" />
                                        {item.packs
                                          ? `${item.deal.store} (${czk(item.deal.price, true)}/ks)`
                                          : `${item.deal.store}: ${czk(item.deal.price, true)} / ${item.deal.unitLabel}`}
                                      </span>
                                    )}
                                    {item.homeUsedGrams && (
                                      <span className="inline-flex items-center gap-1 font-medium text-[var(--brand-700)]">
                                        <Home className="h-3 w-3 shrink-0" /> −{item.homeUsedGrams} g doma
                                      </span>
                                    )}
                                  </span>
                                </span>
                                <span className="shrink-0 text-right text-sm font-bold text-[var(--text-main)] tabular-nums">
                                  {czk(item.price)}
                                </span>
                              </button>
                            </motion.li>
                            );
                          })}
                        </AnimatePresence>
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
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                style={{ overflow: 'hidden' }}
                className="divide-y divide-[var(--border-hairline)]"
              >
                {completedItems.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => toggle(item.key)}
                      className="flex min-h-[50px] w-full items-center gap-3.5 px-4 py-2.5 text-left opacity-55 transition hover:opacity-85"
                    >
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--brand-600)] text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 text-sm line-through text-[var(--text-muted)]">
                        <span className="font-medium">{item.name}</span>
                        <span className="text-[var(--text-faint)]"> · {item.amountLabel}</span>
                        <span className="ml-2 text-xs text-[var(--text-faint)] font-normal">
                          ({item.deal?.store ?? 'Běžný nákup'})
                        </span>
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
