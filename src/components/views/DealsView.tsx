import { CheckCircle2, MapPin, Plus, RotateCcw, Trash2, UploadCloud, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { INGREDIENTS } from '../../data/ingredients';
import kupiDealsData from '../../data/kupiDeals.json';
import type { Deal, NutritionCategory, UserProfile } from '../../types';
import { cx, czk, discountPct } from '../../lib/format';
import { haptic, staggerDelay } from '../../lib/motion';
import { CZECH_LOCATIONS } from '../../lib/presets';
import { FlyerUpload } from '../FlyerUpload';
import { Sheet } from '../Sheet';

const NUTR_CATS: ('all' | NutritionCategory)[] = ['all', 'bílkoviny', 'sacharidy', 'tuky', 'zelenina/ovoce'];

export function DealsView({
  deals,
  profile,
  onProfile,
  onAddDeals,
  onRemoveDeal,
  onResetDeals,
}: {
  deals: Deal[];
  profile?: UserProfile;
  onProfile?: (patch: Partial<UserProfile>) => void;
  onAddDeals: (newDeals: Deal[]) => void;
  onRemoveDeal: (id: string) => void;
  onResetDeals: () => void;
}) {
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<'all' | NutritionCategory>('all');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showUploadDrawer, setShowUploadDrawer] = useState(false);

  const currentLoc = profile?.location || 'Celá ČR (hlavní letáky)';

  const handleDownloadByLocation = () => {
    onAddDeals(kupiDealsData as Deal[]);
    setFeedback(`Staženy aktuální akce pro lokalitu ${currentLoc} (${kupiDealsData.length} položek).`);
    setTimeout(() => setFeedback(null), 5000);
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
      {/* Hlavička */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-main)] sm:text-2xl">
            Letáky & Slevy
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)] sm:text-sm">
            Aktivní akce s přesnou gramáží balení: <strong className="tabular-nums text-[var(--text-main)]">{deals.length}</strong> položek
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onProfile && (
            <div className="flex h-10 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3">
              <MapPin className="h-3.5 w-3.5 text-[var(--brand-700)] shrink-0" />
              <select
                aria-label="Lokalita pro letáky"
                value={currentLoc}
                onChange={(e) => onProfile({ location: e.target.value })}
                className="max-w-[160px] cursor-pointer bg-transparent text-xs font-semibold text-[var(--text-main)] outline-none"
              >
                {CZECH_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            type="button"
            className="btn-primary h-10 min-h-[40px] px-4 text-xs"
            onClick={() => setShowUploadDrawer(true)}
          >
            <Plus className="h-4 w-4" />
            Nahrát leták
          </button>
          <button
            type="button"
            className="btn-ghost h-10 min-h-[40px] px-3.5 text-xs"
            onClick={handleDownloadByLocation}
            title="Stáhne aktuální akční slevy pro vybrané město"
          >
            <MapPin className="h-3.5 w-3.5 text-[var(--brand-700)]" />
            <span>Stáhnout</span>
          </button>
          <button
            type="button"
            className="btn-ghost h-10 min-h-[40px] w-10 px-0 sm:w-auto sm:px-3.5 text-xs"
            onClick={onResetDeals}
            aria-label="Obnovit výchozí slevy"
            title="Vrátí základní letákové slevy"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden sm:inline">Obnovit</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-center gap-2 rounded-[22px] bg-[var(--brand-50)] px-4 py-3 text-xs font-semibold text-[var(--brand-700)] sm:text-sm"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Zaoblený souhrn akcí v letácích */}
      <div className="hero-surface p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-[20px] bg-white/12 px-4 py-3.5 backdrop-blur-[2px]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-white/75">
              Akční položky
            </span>
            <p className="mt-1 text-2xl font-extrabold text-white tabular-nums">
              {deals.length}
            </p>
          </div>
          <div className="rounded-[20px] bg-white/12 px-4 py-3.5 backdrop-blur-[2px]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-white/75">
              Zapojené obchody
            </span>
            <p className="mt-1 text-2xl font-extrabold text-white tabular-nums">
              {Math.max(0, stores.length - 1)}
            </p>
          </div>
          <div className="rounded-[20px] bg-white/12 px-4 py-3.5 backdrop-blur-[2px]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-white/75">
              Průměrná sleva
            </span>
            <p className="mt-1 text-2xl font-extrabold text-[#fde08d] tabular-nums">
              −{avgDiscount} %
            </p>
          </div>
        </div>
      </div>

      {/* Sheet pro nahrání vlastního letáku */}
      <AnimatePresence>
        {showUploadDrawer && (
          <Sheet
            onClose={() => setShowUploadDrawer(false)}
            labelledBy="upload-sheet-title"
            bodyClassName="p-5 sm:p-6"
            header={
              <header className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
                    <UploadCloud className="h-4.5 w-4.5" />
                  </span>
                  <h2 id="upload-sheet-title" className="text-base font-bold text-[var(--text-main)]">
                    Nahrát vlastní leták (PDF / foto)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowUploadDrawer(false)}
                  aria-label="Zavřít nahrávání letáku"
                  className="grid h-10 w-10 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </header>
            }
          >
            <FlyerUpload
              onAdd={(newDeals) => {
                onAddDeals(newDeals);
                setShowUploadDrawer(false);
              }}
            />
          </Sheet>
        )}
      </AnimatePresence>

      {/* Horizontálně scrollovatelné filtry obchodů a kategorií */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {stores.map((s) => {
            const active = storeFilter === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStoreFilter(s)}
                className={cx(
                  'relative min-h-[36px] shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors',
                  active
                    ? 'text-white'
                    : 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-hairline)] hover:text-[var(--text-main)]',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="deals-store-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--brand-600)]"
                  />
                )}
                <span className="relative z-10">{s === 'all' ? 'Všechny obchody' : s}</span>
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
                  'relative min-h-[34px] shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'text-[var(--brand-700)] font-semibold'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="deals-cat-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--brand-50)] ring-1 ring-[var(--brand-200)]"
                  />
                )}
                <span className="relative z-10">{c === 'all' ? 'Všechny kategorie' : c}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid slev */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
        {filtered.map((d, idx) => {
          const disc = discountPct(d.price, d.originalPrice);
          const ing = d.ingredientKey ? INGREDIENTS[d.ingredientKey] : undefined;
          return (
            <motion.div
              key={d.id}
              layout="position"
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1], delay: staggerDelay(idx, 0.025, 9) }}
              className="card card-interactive flex flex-col justify-between p-5"
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="chip bg-[var(--bg-subtle)] text-[var(--text-main)]">{d.store}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="chip bg-[var(--brand-50)] text-[var(--brand-700)]">{d.nutritionCategory}</span>
                    {d.source === 'upload' && (
                      <span className="chip bg-[var(--accent-sky-bg)] text-[var(--accent-sky-fg)]">Vlastní</span>
                    )}
                    {disc && (
                      <span className="chip bg-[var(--accent-amber-bg)] font-bold text-[var(--accent-amber-fg)] tabular-nums">
                        −{disc} %
                      </span>
                    )}
                  </div>
                </div>
                <h3 className="font-semibold text-[var(--text-main)]">{d.name}</h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Balení: {d.unitLabel}
                  {ing && (
                    <span className="text-[var(--brand-700)]"> · B {ing.per100.protein} g / 100 g</span>
                  )}
                </p>
              </div>
              <div className="mt-4 flex items-end justify-between border-t border-[var(--border-hairline)] pt-3">
                <div>
                  <span className="text-lg font-bold text-[var(--text-main)] tabular-nums">{czk(d.price, true)}</span>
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
            </motion.div>
          );
        })}
        </AnimatePresence>
      </div>
    </div>
  );
}
