import { Ban, Plus, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { addTerm, normalize } from '../lib/blacklist';
import { cx } from '../lib/format';

interface Props {
  value: string[];
  onChange: (next: string[]) => void;
  suggestions?: string[];
  placeholder?: string;
  compact?: boolean;
  id?: string;
}

/** Taggovací input s rychlými volbami. Enter / čárka přidá, Backspace smaže poslední. */
export function TagInput({ value, onChange, suggestions = [], placeholder = 'Přidat surovinu…', compact, id }: Props) {
  const [draft, setDraft] = useState('');
  const has = (t: string) => value.some((v) => normalize(v) === normalize(t));

  const commit = () => {
    const parts = draft.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length) onChange(parts.reduce(addTerm, value));
    setDraft('');
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  const toggle = (t: string) => onChange(has(t) ? value.filter((v) => normalize(v) !== normalize(t)) : addTerm(value, t));

  return (
    <div className="space-y-2.5">
      <div
        className={cx(
          'flex flex-wrap items-center gap-1.5 rounded-[20px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 transition focus-within:border-[var(--brand-500)]',
          compact ? 'py-1.5' : 'py-2.5',
        )}
      >
        {value.map((t) => (
          <span key={t} className="chip bg-[var(--accent-rose-bg)] text-[var(--accent-rose-fg)]">
            <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{t}</span>
            <button
              type="button"
              aria-label={`Odebrat ${t}`}
              onClick={() => toggle(t)}
              className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          onBlur={commit}
          placeholder={value.length ? '' : placeholder}
          className="min-w-[7rem] flex-1 bg-transparent px-1 py-0.5 text-sm text-[var(--text-main)] outline-none placeholder:text-[var(--text-faint)]"
        />
      </div>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((s) => {
            const active = has(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => toggle(s)}
                aria-pressed={active}
                className={cx(
                  'chip border',
                  active
                    ? 'border-transparent bg-[var(--accent-rose-fg)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]',
                )}
              >
                {active ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                {s}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
