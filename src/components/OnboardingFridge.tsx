import { Check, Minus, Plus, Refrigerator, Search, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { NUTRITION_DB, NUTRITION_DB_LIST } from '../data/nutritionDb';
import type { UserProfile } from '../types';
import { normalize } from '../lib/blacklist';
import { cx } from '../lib/format';
import { haptic } from '../lib/motion';

interface OnboardingFridgeProps {
  profile: UserProfile;
  onProfile: (patch: Partial<UserProfile>) => void;
  reduced: boolean;
}

const FRIDGE_SHELF_KEYS = [
  'vejce',
  'tvaroh',
  'skyr',
  'mleko',
  'eidam',
  'kureci_prsa',
  'mlete_mix',
  'sunka',
  'cottage',
] as const;

const PANTRY_SHELF_KEYS = [
  'ryze',
  'brambory',
  'testoviny',
  'vlocky',
  'cibule',
  'cesnek',
  'mrkev',
  'tunak',
] as const;

const SHORT_LABEL: Record<string, string> = {
  kureci_prsa: 'Kuřecí prsa',
  mlete_mix: 'Mleté maso',
  sunka: 'Šunka',
  vejce: 'Vejce',
  tvaroh: 'Tvaroh',
  skyr: 'Skyr',
  mleko: 'Mléko',
  eidam: 'Eidam',
  cottage: 'Cottage',
  ryze: 'Rýže',
  brambory: 'Brambory',
  testoviny: 'Těstoviny',
  vlocky: 'Vločky',
  cibule: 'Cibule',
  cesnek: 'Česnek',
  mrkev: 'Mrkev',
  tunak: 'Tuňák',
};

function getDefaultFridgeGrams(key: string): number {
  const db = NUTRITION_DB[key];
  if (db?.pieceGrams) {
    return (key === 'vejce' ? 6 : 2) * db.pieceGrams;
  }
  if (key === 'tvaroh' || key === 'tvaroh_light' || key === 'eidam') return 250;
  if (key === 'cottage' || key === 'tofu' || key === 'uzene_tofu') return 180;
  if (key === 'tunak') return 130;
  if (key === 'sunka') return 100;
  if (key === 'mleko' || key === 'sojove_mleko') return 1000;
  return 500;
}

function formatCompactStock(key: string, grams: number): string {
  const db = NUTRITION_DB[key];
  if (db?.pieceGrams) {
    const pcs = Math.max(1, Math.round(grams / db.pieceGrams));
    return `${pcs} ks`;
  }
  if (key === 'mleko' || key === 'sojove_mleko' || key === 'olivovy_olej') {
    return grams >= 1000 ? `${(grams / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} l` : `${grams} ml`;
  }
  return grams >= 1000 ? `${(grams / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} kg` : `${grams} g`;
}

export function OnboardingFridge({ profile, onProfile, reduced }: OnboardingFridgeProps) {
  const homeStock = profile.homeStock ?? {};

  const homeKeys = useMemo(() => {
    const set = new Set<string>([
      ...(profile.homeIngredients ?? []),
      ...Object.entries(homeStock)
        .filter(([, g]) => g > 0)
        .map(([k]) => k),
    ]);
    return Array.from(set).filter((k) => Boolean(NUTRITION_DB[k]));
  }, [profile.homeIngredients, homeStock]);

  const [isOpen, setIsOpen] = useState(() => homeKeys.length > 0);
  const [query, setQuery] = useState('');

  const setItemGrams = (key: string, grams: number) => {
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

  const toggleItem = (key: string) => {
    haptic(6);
    if (homeKeys.includes(key)) {
      setItemGrams(key, 0);
    } else {
      setItemGrams(key, getDefaultFridgeGrams(key));
    }
  };

  const stepAmount = (key: string, dir: 1 | -1) => {
    haptic(5);
    const db = NUTRITION_DB[key];
    const current = homeStock[key] ?? getDefaultFridgeGrams(key);
    const delta = db?.pieceGrams ? db.pieceGrams : current >= 500 ? 250 : 100;
    const next = current + dir * delta;
    setItemGrams(key, next <= 0 ? 0 : next);
  };

  const searchMatches = useMemo(() => {
    const q = normalize(query);
    if (!q) return [];
    return NUTRITION_DB_LIST.filter(
      (item) =>
        !homeKeys.includes(item.key) &&
        (normalize(item.name).includes(q) || item.synonyms.some((s) => normalize(s).includes(q))),
    ).slice(0, 6);
  }, [query, homeKeys]);

  const handleOpenFridge = () => {
    haptic(12);
    setIsOpen(true);
  };

  const handleCloseFridge = () => {
    haptic(8);
    setIsOpen(false);
  };

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: 0.05 }}
      className="space-y-3"
    >
      {/* Interaktivní 3D lednice — zavřená scéna vs. rozevřené police */}
      <div className="relative" style={{ perspective: '1000px' }}>
        <AnimatePresence mode="wait" initial={false}>
          {!isOpen ? (
            <motion.button
              key="fridge-closed"
              type="button"
              onClick={handleOpenFridge}
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={
                reduced
                  ? { opacity: 0, transition: { duration: 0.14 } }
                  : {
                      rotateY: -88,
                      opacity: 0,
                      transition: { duration: 0.34, ease: [0.32, 0.72, 0, 1] },
                    }
              }
              whileHover={reduced ? undefined : { y: -2 }}
              whileTap={reduced ? undefined : { scale: 0.98 }}
              style={{ transformOrigin: 'left center' }}
              className="group relative mx-auto flex w-full max-w-[248px] cursor-pointer flex-col overflow-hidden rounded-[28px] border-2 border-[var(--border-hairline)] bg-gradient-to-b from-[var(--bg-card)] via-[var(--bg-elevated)] to-[var(--bg-subtle)] p-0 text-left shadow-[0_18px_40px_-14px_rgba(21,24,22,0.22),inset_0_1px_0_rgba(255,255,255,0.65)] transition-colors hover:border-[var(--brand-500)]"
              aria-label="Otevřít lednici a přidat suroviny, které máš doma"
            >
              {/* Horní mrazák lednice */}
              <div className="relative flex items-center justify-between border-b-2 border-[var(--border-hairline)] px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-xl bg-[var(--brand-600)] font-display text-xs font-extrabold text-white shadow-xs">
                    Š
                  </span>
                  <span className="text-[11px] font-semibold tracking-wide text-[var(--text-faint)] uppercase">
                    Moje lednice
                  </span>
                </div>
                {/* Madlo horních dvířek */}
                <span
                  aria-hidden="true"
                  className="h-7 w-1.5 rounded-full bg-gradient-to-b from-[#d9be78] to-[#b89748] shadow-xs transition-transform group-hover:scale-y-110"
                />
              </div>

              {/* Hlavní dvířka lednice */}
              <div className="relative flex min-h-[178px] flex-col items-center justify-center px-5 py-6 text-center">
                {/* Svislé kovové madlo vpravo */}
                <span
                  aria-hidden="true"
                  className="absolute top-5 right-4 h-16 w-1.5 rounded-full bg-gradient-to-b from-[#d9be78] via-[#f2c451] to-[#b89748] shadow-xs transition-transform duration-200 group-hover:scale-y-105"
                />

                {/* Magnet na lednici */}
                <div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[var(--brand-50)] to-[var(--gold-soft)] text-[var(--brand-700)] ring-1 ring-[var(--border-hairline)] shadow-xs transition-transform duration-200 group-hover:scale-105">
                  <Refrigerator className="h-7 w-7" aria-hidden="true" />
                </div>

                <p className="font-display text-base font-extrabold text-[var(--text-main)]">
                  Klepni a otevři lednici
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Naklikej, co už máš doma – recepty s tím dostanou přednost za 0 Kč.
                </p>

                <span className="mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-600)] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition group-hover:brightness-105">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {homeKeys.length > 0 ? `Upravit zásoby (${homeKeys.length})` : 'Otevřít lednici'}
                </span>
              </div>
            </motion.button>
          ) : (
            <motion.div
              key="fridge-open"
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="relative overflow-hidden rounded-[26px] border-2 border-[var(--brand-500)]/45 bg-[var(--bg-elevated)] shadow-[inset_0_16px_28px_-14px_rgba(250,224,140,0.38)]"
            >
              {/* Horní světýlko a hlavička otevřené lednice */}
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-gradient-to-b from-[var(--gold-soft)]/55 to-transparent px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <Refrigerator className="h-4 w-4 text-[var(--brand-700)]" aria-hidden="true" />
                  <span className="text-xs font-bold text-[var(--text-main)]">
                    Otevřená lednice
                    {homeKeys.length > 0 && (
                      <span className="ml-1.5 rounded-full bg-[var(--brand-600)] px-2 py-0.5 text-[10.5px] font-bold text-white">
                        {homeKeys.length}
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {homeKeys.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        haptic(6);
                        onProfile({ homeIngredients: [], homeStock: {} });
                      }}
                      className="cursor-pointer text-[11px] font-semibold text-[var(--text-muted)] underline hover:text-[var(--text-main)]"
                    >
                      Vyprázdnit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCloseFridge}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-[var(--bg-card)] px-2.5 text-[11px] font-semibold text-[var(--text-muted)] ring-1 ring-[var(--border-hairline)] transition hover:text-[var(--text-main)]"
                  >
                    Zavřít
                  </button>
                </div>
              </div>

              <div className="space-y-3 p-3.5">
                {/* Police 1: V lednici */}
                <div>
                  <p className="mb-1.5 text-[10.5px] font-bold tracking-wide text-[var(--text-faint)] uppercase">
                    Chlazené v lednici
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {FRIDGE_SHELF_KEYS.map((key) => {
                      const active = homeKeys.includes(key);
                      return (
                        <motion.button
                          key={key}
                          type="button"
                          whileTap={reduced ? undefined : { scale: 0.93 }}
                          onClick={() => toggleItem(key)}
                          className={cx(
                            'inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors',
                            active
                              ? 'border-[var(--brand-600)] bg-[var(--brand-600)] text-white shadow-xs'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-main)] hover:border-[var(--brand-500)]',
                          )}
                        >
                          {active && <Check className="h-3 w-3 shrink-0" strokeWidth={3} aria-hidden="true" />}
                          <span>{SHORT_LABEL[key] ?? NUTRITION_DB[key]?.name}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Skleněná linka police */}
                <div className="h-px w-full bg-gradient-to-r from-transparent via-[var(--border-hairline)] to-transparent" />

                {/* Police 2: Spíž a zelenina */}
                <div>
                  <p className="mb-1.5 text-[10.5px] font-bold tracking-wide text-[var(--text-faint)] uppercase">
                    Spíž a zelenina
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {PANTRY_SHELF_KEYS.map((key) => {
                      const active = homeKeys.includes(key);
                      return (
                        <motion.button
                          key={key}
                          type="button"
                          whileTap={reduced ? undefined : { scale: 0.93 }}
                          onClick={() => toggleItem(key)}
                          className={cx(
                            'inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors',
                            active
                              ? 'border-[var(--brand-600)] bg-[var(--brand-600)] text-white shadow-xs'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-main)] hover:border-[var(--brand-500)]',
                          )}
                        >
                          {active && <Check className="h-3 w-3 shrink-0" strokeWidth={3} aria-hidden="true" />}
                          <span>{SHORT_LABEL[key] ?? NUTRITION_DB[key]?.name}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Vyhledání jakékoliv další suroviny z 68 položek */}
                <div
                  className="relative"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-faint)]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Přidat další (např. losos, tofu, špenát)…"
                    className="min-h-[38px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] py-1.5 pr-8 pl-8 text-xs text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none focus:border-[var(--brand-500)]"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Vymazat hledání"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[var(--text-faint)] hover:text-[var(--text-main)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {searchMatches.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {searchMatches.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          toggleItem(item.key);
                          setQuery('');
                        }}
                        className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-dashed border-[var(--brand-500)] bg-[var(--brand-50)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-700)] transition hover:brightness-95"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        <span>{item.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Přehled přidaných položek s rychlým +/- množstvím */}
                {homeKeys.length > 0 && (
                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2.5">
                    <p className="mb-1.5 text-[10.5px] font-bold tracking-wide text-[var(--brand-700)] uppercase">
                      Uloženo v lednici ({homeKeys.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {homeKeys.map((key) => {
                        const grams = homeStock[key] ?? getDefaultFridgeGrams(key);
                        return (
                          <div
                            key={key}
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-50)] py-0.5 pr-1 pl-2.5 text-[11.5px] font-semibold text-[var(--brand-700)]"
                          >
                            <span>{SHORT_LABEL[key] ?? NUTRITION_DB[key]?.name}</span>
                            <span className="text-[10.5px] font-bold opacity-80 tabular-nums">
                              · {formatCompactStock(key, grams)}
                            </span>
                            <button
                              type="button"
                              onClick={() => stepAmount(key, -1)}
                              aria-label={`Ubrat ${NUTRITION_DB[key]?.name}`}
                              className="grid h-5 w-5 cursor-pointer place-items-center rounded-full bg-white/75 text-[var(--brand-700)] transition hover:bg-white"
                            >
                              <Minus className="h-2.5 w-2.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => stepAmount(key, 1)}
                              aria-label={`Přidat ${NUTRITION_DB[key]?.name}`}
                              className="grid h-5 w-5 cursor-pointer place-items-center rounded-full bg-white/75 text-[var(--brand-700)] transition hover:bg-white"
                            >
                              <Plus className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
