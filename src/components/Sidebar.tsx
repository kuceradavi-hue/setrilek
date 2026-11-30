import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  ShoppingCart,
  Tags,
  UserRound,
} from 'lucide-react';
import type { UserProfile } from '../types';
import { cx, num } from '../lib/format';
import { BrandMark } from './DishMedallion';
import { ThemeQuickToggle } from './ThemeSwitch';

export type Page = 'profile' | 'plan' | 'recipes' | 'shopping' | 'deals';

export const NAV_ITEMS: { id: Page; label: string; shortLabel: string; icon: typeof CalendarDays }[] = [
  { id: 'plan', label: 'Jídelníček ze slev', shortLabel: 'Plán', icon: CalendarDays },
  { id: 'shopping', label: 'Nákupní seznam', shortLabel: 'Nákup', icon: ShoppingCart },
  { id: 'recipes', label: 'Databáze receptů', shortLabel: 'Recepty', icon: BookOpen },
  { id: 'deals', label: 'Letáky & Slevy', shortLabel: 'Letáky', icon: Tags },
  { id: 'profile', label: 'Osobní profil', shortLabel: 'Profil', icon: UserRound },
];

interface Props {
  page: Page;
  onNavigate: (p: Page) => void;
  profile: UserProfile;
  dealCount: number;
  shoppingCount?: number;
  resolvedTheme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function Sidebar({
  page,
  onNavigate,
  profile,
  dealCount,
  shoppingCount = 0,
  resolvedTheme,
  onToggleTheme,
}: Props) {
  return (
    <aside className="sticky top-0 flex h-screen flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
      <div className="space-y-6">
        {/* Hlavička sidebaru s logem a rychlým přepínačem režimu */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark />
            <div className="min-w-0">
              <p className="font-display text-[17px] font-bold leading-tight text-[var(--text-main)] truncate">Šetřílek</p>
              <p className="text-[11px] font-medium text-[var(--text-faint)] truncate">jídelníček ze slev</p>
            </div>
          </div>
          <ThemeQuickToggle resolvedTheme={resolvedTheme} onToggle={onToggleTheme} />
        </div>

        {/* Navigace s okamžitým GPU přechodem */}
        <nav className="space-y-1" aria-label="Hlavní navigace">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = page === id;
            const badge = id === 'deals' ? dealCount : id === 'shopping' && shoppingCount > 0 ? shoppingCount : null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative flex min-h-[44px] w-full items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97]',
                  active
                    ? 'bg-[var(--brand-600)] text-white shadow-xs'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]',
                )}
              >
                <Icon
                  className={cx('h-4 w-4 shrink-0 transition-transform duration-150', active && 'scale-105')}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
                {badge !== null && (
                  <span
                    className={cx(
                      'ml-auto shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
                      id === 'shopping'
                        ? active
                          ? 'bg-[var(--gold)] text-[var(--gold-ink)]'
                          : 'bg-[var(--gold-soft)] text-[var(--gold-text)]'
                        : active
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]',
                    )}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Spodní kompaktní přehled aktuálního nastavení */}
      <button
        type="button"
        onClick={() => onNavigate('profile')}
        className="card-subtle group w-full rounded-[24px] p-4 text-left transition hover:border-[var(--border-strong)]"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--text-faint)]">
            Aktuální nastavení
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-faint)] transition group-hover:translate-x-0.5 group-hover:text-[var(--brand-700)]" />
        </div>
        <p className="mt-1 text-sm font-semibold text-[var(--text-main)] tabular-nums">
          {profile.persons} {profile.persons === 1 ? 'osoba' : profile.persons < 5 ? 'osoby' : 'osob'} ·{' '}
          {profile.days} {profile.days === 1 ? 'den' : profile.days < 5 ? 'dny' : 'dní'}
        </p>
        <p className="mt-0.5 text-xs text-[var(--text-muted)] truncate">
          {profile.diet === 'vegan' ? 'Vegan' : profile.diet === 'vegetarian' ? 'Vegetarián' : 'Klasická strava'} ·{' '}
          {num(profile.dailyKcal)} kcal/den
        </p>
        <span className="mt-2 inline-block text-xs font-semibold text-[var(--brand-700)]">
          Upravit v profilu →
        </span>
      </button>
    </aside>
  );
}
