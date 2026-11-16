import { Check, Leaf, MapPin, Minus, Plus, SlidersHorizontal, Sparkles, UtensilsCrossed, X } from 'lucide-react';
import type { UserProfile } from '../types';
import { QUICK_BLACKLIST } from '../lib/blacklist';
import { cx } from '../lib/format';
import { ALL_STORES, CZECH_LOCATIONS, GOAL_PRESETS, KCAL_PRESETS, computeTargets } from '../lib/presets';
import { Sheet } from './Sheet';
import { TagInput } from './TagInput';

interface Props {
  profile: UserProfile;
  onProfile: (patch: Partial<UserProfile>) => void;
  onClose: () => void;
  onRegenerate: () => void;
}

export function PreferencesModal({ profile, onProfile, onClose, onRegenerate }: Props) {
  const targets = computeTargets(profile);

  const header = (
    <header className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
          <SlidersHorizontal className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0">
          <h2 id="prefs-dialog-title" className="text-lg font-bold text-[var(--text-main)]">
            Preference a filtry
          </h2>
          <p className="text-xs text-[var(--text-muted)] truncate">
            Kalorie, strávníci, obchody a vyloučené suroviny
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Zavřít preference"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
      >
        <X className="h-4.5 w-4.5" />
      </button>
    </header>
  );

  const footer = (
    <footer className="flex items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-5 py-3.5">
      <button type="button" onClick={onClose} className="btn-ghost py-2 px-4 text-xs">
        Zrušit
      </button>
      <button
        type="button"
        onClick={() => {
          onRegenerate();
          onClose();
        }}
        className="btn-primary py-2 px-5 text-xs"
      >
        <Sparkles className="h-3.5 w-3.5" />
        Použít a přepočítat
      </button>
    </footer>
  );

  return (
    <Sheet
      onClose={onClose}
      labelledBy="prefs-dialog-title"
      header={header}
      footer={footer}
      bodyClassName="space-y-6 p-5 sm:p-6"
    >
      {/* 1. Počet osob a dní */}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="card-subtle p-3.5">
          <span className="label mb-2">Počet osob</span>
          <div className="flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-1">
            <button
              type="button"
              aria-label="Méně osob"
              className="grid h-10 w-10 place-items-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-30"
              disabled={profile.persons <= 1}
              onClick={() => onProfile({ persons: profile.persons - 1 })}
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="flex-1 text-center text-sm font-bold text-[var(--text-main)] tabular-nums">
              {profile.persons} {profile.persons === 1 ? 'osoba' : profile.persons < 5 ? 'osoby' : 'osob'}
            </span>
            <button
              type="button"
              aria-label="Více osob"
              className="grid h-10 w-10 place-items-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-30"
              disabled={profile.persons >= 8}
              onClick={() => onProfile({ persons: profile.persons + 1 })}
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="card-subtle p-3.5">
          <span className="label mb-2">Délka plánu</span>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 3, 5, 7].map((d) => {
              const active = profile.days === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onProfile({ days: d })}
                  className={cx(
                    'min-h-[40px] rounded-2xl text-xs font-semibold transition',
                    active
                      ? 'bg-[var(--brand-600)] text-white shadow-xs'
                      : 'bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-hairline)]',
                  )}
                >
                  {d} {d === 1 ? 'den' : d < 5 ? 'dny' : 'dní'}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Typ stravy */}
      <div>
        <span className="label mb-2">Typ stravy</span>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['omnivore', 'Klasická', 'Vše včetně masa', UtensilsCrossed],
              ['vegetarian', 'Vegetarián', 'Bez masa a ryb', Leaf],
              ['vegan', 'Vegan', 'Rostlinná strava', Sparkles],
            ] as const
          ).map(([dietKey, label, desc, Icon]) => {
            const active = (profile.diet ?? 'omnivore') === dietKey;
            return (
              <button
                key={dietKey}
                type="button"
                onClick={() => onProfile({ diet: dietKey })}
                className={cx(
                  'rounded-[22px] border p-3 text-left transition',
                  active
                    ? 'border-[var(--brand-600)] bg-[var(--brand-50)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)]',
                )}
              >
                <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-main)]">
                  <Icon className={cx('h-3.5 w-3.5', active ? 'text-[var(--brand-700)]' : 'text-[var(--text-faint)]')} />
                  <span>{label}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Cook Once, Eat Twice */}
      <label className="flex cursor-pointer items-start gap-3 rounded-[22px] bg-[var(--brand-50)] p-3.5 transition">
        <input
          type="checkbox"
          checked={profile.cookOnceEatTwice}
          onChange={(e) => onProfile({ cookOnceEatTwice: e.target.checked })}
          className="mt-0.5 h-4 w-4 rounded-md accent-[var(--brand-600)]"
        />
        <div>
          <span className="text-sm font-bold text-[var(--text-main)]">
            Vařit oběd na 2 dny (Cook Once, Eat Twice)
          </span>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
            V sudých dnech využijete druhou porci oběda z předchozího dne. Šetří čas i nákupní košík.
          </p>
        </div>
      </label>

      {/* 4. Kalorie a makra */}
      <div className="card-subtle space-y-3 p-4">
        <div className="flex items-center justify-between">
          <span className="label mb-0">Denní kalorický cíl</span>
          <span className="text-sm font-bold text-[var(--text-main)] tabular-nums">{profile.dailyKcal} kcal</span>
        </div>
        <div className="space-y-2">
          <input
            type="range"
            min={1400}
            max={3800}
            step={50}
            value={profile.dailyKcal}
            onChange={(e) => onProfile({ dailyKcal: Number(e.target.value) })}
            className="w-full accent-[var(--brand-600)]"
          />
          <div className="flex flex-wrap gap-1.5">
            {KCAL_PRESETS.map((k) => {
              const active = profile.dailyKcal === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onProfile({ dailyKcal: k })}
                  className={cx(
                    'rounded-full px-2.5 py-1 text-xs font-semibold transition tabular-nums',
                    active
                      ? 'bg-[var(--brand-600)] text-white'
                      : 'bg-[var(--bg-card)] text-[var(--text-muted)] border border-[var(--border-hairline)]',
                  )}
                >
                  {k} kcal
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-1">
          <span className="label mb-1.5">Nutriční cíl</span>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(GOAL_PRESETS) as (keyof typeof GOAL_PRESETS)[]).map((key) => {
              const g = GOAL_PRESETS[key];
              const active = profile.goal === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onProfile({ goal: key, macros: g.macros })}
                  className={cx(
                    'rounded-2xl border p-2.5 text-left text-xs transition',
                    active
                      ? 'border-[var(--brand-600)] bg-[var(--bg-card)] font-bold text-[var(--brand-700)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-main)]',
                  )}
                >
                  <div>{g.label}</div>
                  <div className="mt-1 text-[10px] font-normal text-[var(--text-faint)] tabular-nums">
                    B {g.macros.protein}% · S {g.macros.carbs}% · T {g.macros.fat}%
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-card)] px-3.5 py-2.5 text-xs font-semibold border border-[var(--border-hairline)]">
          <span className="text-[var(--text-muted)]">Cíl v gramech:</span>
          <span className="tabular-nums">
            <span className="text-[var(--brand-700)]">{targets.protein}g B</span> ·{' '}
            <span className="text-[var(--accent-amber-fg)]">{targets.carbs}g S</span> ·{' '}
            <span className="text-[var(--accent-sky-fg)]">{targets.fat}g T</span>
          </span>
        </div>
      </div>

      {/* 5. Supermarkety */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label mb-0">Supermarkety v okolí</span>
          <button
            type="button"
            onClick={() =>
              onProfile({
                stores: profile.stores?.length === ALL_STORES.length ? ['Lidl'] : [...ALL_STORES],
              })
            }
            className="text-xs font-semibold text-[var(--brand-700)] hover:underline"
          >
            {profile.stores?.length === ALL_STORES.length ? 'Zrušit vše kromě 1' : 'Označit všechny'}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_STORES.map((s) => {
            const active = (profile.stores ?? ALL_STORES).includes(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  const cur = profile.stores ?? ALL_STORES;
                  const next = active ? cur.filter((x) => x !== s) : [...cur, s];
                  if (next.length > 0) onProfile({ stores: next });
                }}
                className={cx(
                  'inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                  active
                    ? 'border-[var(--brand-600)] bg-[var(--brand-50)] text-[var(--brand-700)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)]',
                )}
              >
                {active ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                {s}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Lokalita */}
      <div>
        <label htmlFor="pref-loc" className="label mb-1.5 flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-[var(--brand-700)]" />
          <span>Město / Region</span>
        </label>
        <select
          id="pref-loc"
          value={profile.location || 'Celá ČR (hlavní letáky)'}
          onChange={(e) => onProfile({ location: e.target.value })}
          className="input rounded-2xl py-2.5 text-xs font-semibold"
        >
          {CZECH_LOCATIONS.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
      </div>

      {/* 7. Blacklist */}
      <div>
        <label htmlFor="pref-blacklist" className="label mb-1.5">
          Vyloučené suroviny a alergie
        </label>
        <TagInput
          id="pref-blacklist"
          value={profile.blacklist}
          onChange={(blacklist) => onProfile({ blacklist })}
          suggestions={QUICK_BLACKLIST}
          placeholder="Napište surovinu (např. brokolice, houby) a stiskněte Enter…"
        />
      </div>
    </Sheet>
  );
}
