import { Check, Minus, Plus, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { NUTRITION_DB, NUTRITION_DB_LIST } from '../data/nutritionDb';
import type { UserProfile } from '../types';
import { getEffectiveBlacklist, isBlacklisted, normalize } from '../lib/blacklist';
import { cx } from '../lib/format';
import { haptic } from '../lib/motion';
import { LIQUID_KEYS } from '../lib/shopping';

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
  'tofu',
  'uzene_tofu',
  'sojove_mleko',
  'spenat',
  'avokado',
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
  'cizrna',
  'cocka',
] as const;

const ITEM_META: Record<string, { label: string; emoji: string }> = {
  kureci_prsa: { label: 'Kuřecí prsa', emoji: '🍗' },
  mlete_mix: { label: 'Mleté maso', emoji: '🥩' },
  sunka: { label: 'Šunka', emoji: '🥓' },
  vejce: { label: 'Vejce', emoji: '🥚' },
  tvaroh: { label: 'Tvaroh', emoji: '🥣' },
  skyr: { label: 'Skyr', emoji: '🥄' },
  mleko: { label: 'Mléko', emoji: '🥛' },
  eidam: { label: 'Eidam', emoji: '🧀' },
  cottage: { label: 'Cottage', emoji: '🫙' },
  tofu: { label: 'Tofu', emoji: '🧊' },
  uzene_tofu: { label: 'Uzené tofu', emoji: '🧈' },
  sojove_mleko: { label: 'Sójový nápoj', emoji: '🥛' },
  spenat: { label: 'Špenát', emoji: '🥬' },
  avokado: { label: 'Avokádo', emoji: '🥑' },
  ryze: { label: 'Rýže', emoji: '🍚' },
  brambory: { label: 'Brambory', emoji: '🥔' },
  testoviny: { label: 'Těstoviny', emoji: '🍝' },
  vlocky: { label: 'Vločky', emoji: '🌾' },
  cibule: { label: 'Cibule', emoji: '🧅' },
  cesnek: { label: 'Česnek', emoji: '🧄' },
  mrkev: { label: 'Mrkev', emoji: '🥕' },
  tunak: { label: 'Tuňák', emoji: '🐟' },
  cizrna: { label: 'Cizrna', emoji: '🫘' },
  cocka: { label: 'Čočka', emoji: '🥣' },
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
  if (LIQUID_KEYS.has(key)) {
    return grams >= 1000 ? `${(grams / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} l` : `${grams} ml`;
  }
  return grams >= 1000 ? `${(grams / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} kg` : `${grams} g`;
}

/** Retro-moderní smaltovaná lesní lednice se zlatými madly a lístečkem na dvířkách. */
function RetroFridgeIllustration({ itemCount }: { itemCount: number }) {
  return (
    <svg
      viewBox="0 0 240 286"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="mx-auto h-[232px] w-auto select-none drop-shadow-[0_18px_28px_rgba(20,42,30,0.24)] transition-transform duration-300 group-hover:scale-[1.025] sm:h-[246px]"
      aria-hidden="true"
    >
      <defs>
        {/* Lesní smaltované tělo lednice */}
        <linearGradient id="fridgeBody" x1="36" y1="12" x2="204" y2="262" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3c7654" />
          <stop offset="48%" stopColor="#28543b" />
          <stop offset="100%" stopColor="#1b3b29" />
        </linearGradient>

        {/* Mírně odlišný spodní mrazák pro plastickou hloubku */}
        <linearGradient id="freezerBody" x1="36" y1="184" x2="204" y2="264" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2c5c41" />
          <stop offset="100%" stopColor="#183424" />
        </linearGradient>

        {/* Boční lesklý odlesk smaltu */}
        <linearGradient id="enamelSheen" x1="40" y1="16" x2="92" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#ffffff" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        {/* Horní světelný okraj */}
        <linearGradient id="topRim" x1="120" y1="14" x2="120" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9cd9b3" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#9cd9b3" stopOpacity="0" />
        </linearGradient>

        {/* Zlaté kartáčované madlo */}
        <linearGradient id="goldHandle" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff2be" />
          <stop offset="42%" stopColor="#f4ca5e" />
          <stop offset="100%" stopColor="#b88424" />
        </linearGradient>

        {/* Chromové nožičky */}
        <linearGradient id="footMetal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#9da7a0" />
          <stop offset="50%" stopColor="#e5ebe7" />
          <stop offset="100%" stopColor="#6f7a73" />
        </linearGradient>

        {/* Stín na podlaze */}
        <radialGradient id="floorShadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#122318" stopOpacity="0.34" />
          <stop offset="70%" stopColor="#122318" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#122318" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Stín pod lednicí */}
      <ellipse cx="120" cy="272" rx="82" ry="10" fill="url(#floorShadow)" />

      {/* Nožičky */}
      <rect x="54" y="256" width="18" height="12" rx="5" fill="url(#footMetal)" />
      <rect x="168" y="256" width="18" height="12" rx="5" fill="url(#footMetal)" />

      {/* Vnější zadní obrys / korpus pro 3D hloubku */}
      <rect x="33" y="12" width="174" height="248" rx="34" fill="#142b1e" />

      {/* Hlavní korpus lednice (horní dvířka) */}
      <path
        d="M36 44C36 26.3269 50.3269 12 68 12H172C189.673 12 204 26.3269 204 44V176H36V44Z"
        fill="url(#fridgeBody)"
      />

      {/* Spodní mrazák */}
      <path
        d="M36 182H204V228C204 245.673 189.673 260 172 260H68C50.3269 260 36 245.673 36 228V182Z"
        fill="url(#freezerBody)"
      />

      {/* Těsnění mezi horními dvířky a mrazákem */}
      <rect x="36" y="175" width="168" height="7" fill="#12261a" />
      <line x1="42" y1="182.5" x2="198" y2="182.5" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1" />

      {/* Lesklý smaltovaný odlesk vlevo */}
      <path
        d="M44 42C44 29 53 20 66 18H86C74 22 66 31 66 44V248C53 246 44 236 44 224V42Z"
        fill="url(#enamelSheen)"
      />
      {/* Horní zaoblený odlesk */}
      <rect x="46" y="14" width="148" height="18" rx="9" fill="url(#topRim)" />

      {/* Jemný vnitřní okraj dvířek */}
      <rect
        x="37"
        y="13"
        width="166"
        height="246"
        rx="33"
        stroke="#ffffff"
        strokeOpacity="0.16"
        strokeWidth="1.5"
      />

      {/* Retro kovový štítek ŠETŘÍLEK uprostřed nahoře */}
      <g transform="translate(84, 34)">
        <rect x="0" y="0" width="72" height="18" rx="9" fill="#173322" fillOpacity="0.65" />
        <rect x="0.75" y="0.75" width="70.5" height="16.5" rx="8.25" stroke="url(#goldHandle)" strokeWidth="1.2" />
        <text
          x="36"
          y="12.5"
          textAnchor="middle"
          fill="#fae08c"
          fontSize="8.2"
          fontWeight="800"
          letterSpacing="1.6"
          fontFamily="Plus Jakarta Sans Variable, system-ui, sans-serif"
        >
          ŠETŘÍLEK
        </text>
      </g>

      {/* Krémový přichycený nákupní lísteček na magnetku */}
      <g transform="translate(58, 72) rotate(-3.5)">
        {/* Stín lístečku */}
        <rect x="2" y="4" width="76" height="68" rx="8" fill="#0d1e14" fillOpacity="0.28" />
        {/* Papírek */}
        <rect x="0" y="0" width="76" height="68" rx="8" fill="#fffaf0" />
        <rect x="0.5" y="0.5" width="75" height="67" rx="7.5" stroke="#eadfc6" strokeWidth="1" />
        {/* Řádky na lístečku */}
        <text
          x="10"
          y="23"
          fill="#204530"
          fontSize="8.5"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans Variable, system-ui, sans-serif"
        >
          {itemCount > 0 ? `Doma: ${itemCount}×` : 'Co zbylo?'}
        </text>
        <rect x="10" y="31" width="10" height="10" rx="3" fill="#ebf3ed" stroke="#3b7454" strokeWidth="1.2" />
        <path d="M12.5 36L14.3 37.8L17.8 33.8" stroke="#2b593f" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="25" y="34" width="38" height="4" rx="2" fill="#d4ddd6" />

        <rect x="10" y="46" width="10" height="10" rx="3" fill="#fff5d6" stroke="#d4a238" strokeWidth="1.2" />
        <rect x="25" y="49" width="30" height="4" rx="2" fill="#e5dec9" />

        {/* Zlatý kulatý magnet nahoře uprostřed */}
        <circle cx="38" cy="2" r="6" fill="#0f2116" fillOpacity="0.25" />
        <circle cx="38" cy="1" r="5.5" fill="url(#goldHandle)" />
        <circle cx="36.2" cy="-0.6" r="1.5" fill="#ffffff" fillOpacity="0.7" />
      </g>

      {/* Druhý malý lístkový magnetek dole vlevo */}
      <g transform="translate(124, 142)">
        <circle cx="1" cy="2" r="8" fill="#0d1e14" fillOpacity="0.24" />
        <circle cx="0" cy="0" r="8" fill="#f6cf65" />
        <path
          d="M-3.2 2.2C-2.5 -2.2 0.8 -3.6 3.5 -3.2C3.2 0.2 1.2 2.8 -3.2 2.2Z"
          fill="#204530"
        />
      </g>

      {/* Zlaté retro madlo horních dvířek (vpravo) */}
      <g>
        {/* Stín madla */}
        <rect x="176" y="76" width="12" height="72" rx="6" fill="#0b1a11" fillOpacity="0.38" />
        {/* Úchyty ke dvířkům */}
        <rect x="172" y="84" width="14" height="8" rx="3" fill="#9d6f1b" />
        <rect x="172" y="130" width="14" height="8" rx="3" fill="#9d6f1b" />
        {/* Hlavní tyč madla */}
        <rect x="177" y="74" width="10" height="72" rx="5" fill="url(#goldHandle)" />
        {/* Odlesk na madle */}
        <rect x="179.5" y="80" width="2.4" height="60" rx="1.2" fill="#ffffff" fillOpacity="0.55" />
      </g>

      {/* Zlaté retro madlo spodního mrazáku */}
      <g>
        <rect x="176" y="196" width="12" height="40" rx="6" fill="#0b1a11" fillOpacity="0.38" />
        <rect x="172" y="201" width="14" height="7" rx="3" fill="#9d6f1b" />
        <rect x="172" y="224" width="14" height="7" rx="3" fill="#9d6f1b" />
        <rect x="177" y="194" width="10" height="40" rx="5" fill="url(#goldHandle)" />
        <rect x="179.5" y="199" width="2.4" height="30" rx="1.2" fill="#ffffff" fillOpacity="0.55" />
      </g>
    </svg>
  );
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

  const effectiveBlacklist = useMemo(
    () => getEffectiveBlacklist(profile.diet, profile.blacklist),
    [profile.diet, profile.blacklist],
  );

  const visibleFridgeKeys = useMemo(() => {
    const allowed = FRIDGE_SHELF_KEYS.filter((k) => {
      const db = NUTRITION_DB[k];
      return db && (homeKeys.includes(k) || !isBlacklisted(db, effectiveBlacklist));
    });
    return allowed.slice(0, 9);
  }, [effectiveBlacklist, homeKeys]);

  const visiblePantryKeys = useMemo(() => {
    const allowed = PANTRY_SHELF_KEYS.filter((k) => {
      const db = NUTRITION_DB[k];
      return db && (homeKeys.includes(k) || !isBlacklisted(db, effectiveBlacklist));
    });
    return allowed.slice(0, 8);
  }, [effectiveBlacklist, homeKeys]);

  const searchMatches = useMemo(() => {
    const q = normalize(query);
    if (!q) return [];
    return NUTRITION_DB_LIST.filter(
      (item) =>
        !homeKeys.includes(item.key) &&
        !isBlacklisted(item, effectiveBlacklist) &&
        (normalize(item.name).includes(q) || item.synonyms.some((s) => normalize(s).includes(q))),
    ).slice(0, 6);
  }, [query, homeKeys, effectiveBlacklist]);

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
      <div className="relative" style={{ perspective: '1100px' }}>
        <AnimatePresence mode="wait" initial={false}>
          {!isOpen ? (
            <motion.button
              key="fridge-closed"
              type="button"
              onClick={handleOpenFridge}
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={
                reduced
                  ? { opacity: 0, transition: { duration: 0.14 } }
                  : {
                      rotateY: -94,
                      opacity: 0,
                      transition: { duration: 0.36, ease: [0.32, 0.72, 0, 1] },
                    }
              }
              whileTap={reduced ? undefined : { scale: 0.98 }}
              style={{ transformOrigin: 'left center' }}
              className="group relative mx-auto flex w-full cursor-pointer flex-col items-center justify-center rounded-[28px] bg-gradient-to-b from-[var(--brand-50)]/70 via-[var(--bg-elevated)] to-[var(--bg-subtle)]/80 px-4 pt-3 pb-4 text-center ring-1 ring-[var(--border-hairline)] transition hover:ring-[var(--brand-500)]/50"
              aria-label="Otevřít lednici a přidat suroviny, které máš doma"
            >
              <RetroFridgeIllustration itemCount={homeKeys.length} />

              <span className="mt-1.5 inline-flex items-center gap-2 rounded-full bg-[var(--brand-600)] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_20px_-6px_rgba(32,69,48,0.45)] transition group-hover:brightness-110">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-[var(--gold)] shadow-[0_0_8px_#f6cf65]"
                />
                {homeKeys.length > 0
                  ? `Otevřít lednici (${homeKeys.length} uvnitř)`
                  : 'Klepni a otevři lednici'}
              </span>
              <span className="mt-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                Co už máš doma, počítáme za 0 Kč a odečteme z nákupu
              </span>
            </motion.button>
          ) : (
            <motion.div
              key="fridge-open"
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onPointerDown={(e) => e.stopPropagation()}
              className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#28543b] to-[#1b3b29] p-[6px] shadow-[0_18px_38px_-14px_rgba(20,42,30,0.32)]"
            >
              {/* Osvětlený vnitřek otevřené lednice */}
              <div className="relative overflow-hidden rounded-[22px] bg-[var(--bg-elevated)]">
                {/* LED stropní světlo uvnitř lednice */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 top-0 h-1.5 rounded-b-full bg-gradient-to-r from-transparent via-[#fff4c4] to-transparent opacity-90 shadow-[0_6px_24px_4px_rgba(246,207,101,0.45)]"
                />

                {/* Hlavička uvnitř lednice */}
                <div className="relative flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-gradient-to-b from-[var(--gold-soft)]/60 to-transparent px-3.5 pt-3.5 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm" aria-hidden="true">
                      ❄️
                    </span>
                    <span className="font-display text-xs font-extrabold text-[var(--text-main)]">
                      Vnitřek lednice
                      {homeKeys.length > 0 && (
                        <span className="ml-1.5 rounded-full bg-[var(--brand-600)] px-2 py-0.5 text-[10.5px] font-bold text-white tabular-nums">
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
                      Zavřít dvířka
                    </button>
                  </div>
                </div>

                <div className="space-y-3 p-3.5">
                  {/* 1. skleněná police: Chlazené v lednici */}
                  <div className="rounded-2xl border-b-[3px] border-[var(--brand-200)] bg-[var(--bg-card)]/75 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
                    <p className="mb-1.5 text-[10.5px] font-bold tracking-wide text-[var(--text-faint)] uppercase">
                      Horní police · Chlazené
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {visibleFridgeKeys.map((key) => {
                        const active = homeKeys.includes(key);
                        const meta = ITEM_META[key];
                        return (
                          <motion.button
                            key={key}
                            type="button"
                            aria-pressed={active}
                            whileTap={reduced ? undefined : { scale: 0.92 }}
                            onClick={() => toggleItem(key)}
                            className={cx(
                              'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors',
                              active
                                ? 'border-[var(--brand-600)] bg-[var(--brand-600)] text-white shadow-xs'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-main)] hover:border-[var(--brand-500)]',
                            )}
                          >
                            <span aria-hidden="true" className="text-[13px] leading-none">
                              {active ? <Check className="h-3 w-3" strokeWidth={3} /> : meta?.emoji}
                            </span>
                            <span>{meta?.label ?? NUTRITION_DB[key]?.name}</span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. šuplík: Zelenina a spíž */}
                  <div className="rounded-2xl border-b-[3px] border-[var(--brand-200)] bg-[var(--brand-50)]/45 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]">
                    <p className="mb-1.5 text-[10.5px] font-bold tracking-wide text-[var(--text-faint)] uppercase">
                      Šuplík · Zelenina a spíž
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {visiblePantryKeys.map((key) => {
                        const active = homeKeys.includes(key);
                        const meta = ITEM_META[key];
                        return (
                          <motion.button
                            key={key}
                            type="button"
                            aria-pressed={active}
                            whileTap={reduced ? undefined : { scale: 0.92 }}
                            onClick={() => toggleItem(key)}
                            className={cx(
                              'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors',
                              active
                                ? 'border-[var(--brand-600)] bg-[var(--brand-600)] text-white shadow-xs'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-main)] hover:border-[var(--brand-500)]',
                            )}
                          >
                            <span aria-hidden="true" className="text-[13px] leading-none">
                              {active ? <Check className="h-3 w-3" strokeWidth={3} /> : meta?.emoji}
                            </span>
                            <span>{meta?.label ?? NUTRITION_DB[key]?.name}</span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Vyhledání jakékoliv další suroviny z 68 položek */}
                  <div className="relative" onPointerDown={(e) => e.stopPropagation()}>
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-faint)]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      aria-label="Hledat surovinu do lednice"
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
                          const meta = ITEM_META[key];
                          return (
                            <div
                              key={key}
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-50)] py-0.5 pr-1 pl-2.5 text-[11.5px] font-semibold text-[var(--brand-700)]"
                            >
                              <span>{meta?.label ?? NUTRITION_DB[key]?.name}</span>
                              <span className="text-[10.5px] font-bold opacity-80 tabular-nums">
                                · {formatCompactStock(key, grams)}
                              </span>
                              <button
                                type="button"
                                onClick={() => stepAmount(key, -1)}
                                aria-label={`Ubrat ${NUTRITION_DB[key]?.name}`}
                                className="grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-[var(--bg-card)] text-[var(--brand-700)] ring-1 ring-[var(--border-hairline)] transition hover:bg-[var(--bg-elevated)] active:scale-95"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => stepAmount(key, 1)}
                                aria-label={`Přidat ${NUTRITION_DB[key]?.name}`}
                                className="grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-[var(--bg-card)] text-[var(--brand-700)] ring-1 ring-[var(--border-hairline)] transition hover:bg-[var(--bg-elevated)] active:scale-95"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
