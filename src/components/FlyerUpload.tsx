import { AlertCircle, CheckCircle2, FileText, UploadCloud, X } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import type { Deal } from '../types';
import { cx, czk, discountPct } from '../lib/format';
import { LLM_MODE, MAX_FILE_MB, parseFlyer, validateFlyerFile, verifyFlyerMagicBytes } from '../lib/llm/client';
import { PARSE_STAGES, type FlyerParseResult, type ParseProgress } from '../lib/llm/flyer';
import { INGREDIENTS } from '../data/ingredients';

type State =
  | { kind: 'idle' }
  | { kind: 'parsing'; progress: ParseProgress }
  | { kind: 'done'; result: FlyerParseResult; selected: Set<string> }
  | { kind: 'error'; message: string };

export function FlyerUpload({ onAdd }: { onAdd: (deals: Deal[]) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
    abortRef.current?.abort();
  }, [preview]);

  const start = async (f: File) => {
    const err = validateFlyerFile(f) ?? (await verifyFlyerMagicBytes(f));
    if (err) {
      setState({ kind: 'error', message: err });
      return;
    }
    setFile(f);
    setPreview(f.type.startsWith('image/') ? URL.createObjectURL(f) : null);
    setState({ kind: 'parsing', progress: { stageIndex: 0, percent: 0 } });
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const result = await parseFlyer(f, (progress) => setState({ kind: 'parsing', progress }), ac.signal);
      setState({ kind: 'done', result, selected: new Set(result.deals.map((d) => d.id)) });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setState({ kind: 'error', message: (e as Error).message || 'Zpracování letáku selhalo.' });
    }
  };

  const reset = () => {
    abortRef.current?.abort();
    setFile(null);
    setPreview(null);
    setState({ kind: 'idle' });
    if (inputRef.current) inputRef.current.value = '';
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void start(f);
  };

  const toggle = (id: string) => {
    if (state.kind !== 'done') return;
    const s = new Set(state.selected);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    setState({ ...state, selected: s });
  };

  return (
    <section className="space-y-4" aria-labelledby="upload-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 id="upload-title" className="text-sm font-bold text-[var(--text-main)]">
            Vlastní leták
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            PDF nebo fotka letáku se automaticky převede na slevy.
          </p>
        </div>
        <span
          className={cx(
            'chip',
            LLM_MODE === 'remote'
              ? 'bg-[var(--brand-50)] text-[var(--brand-700)]'
              : 'bg-[var(--accent-amber-bg)] text-[var(--accent-amber-fg)]',
          )}
        >
          {LLM_MODE === 'remote' ? 'LLM aktivní' : 'Simulovaný režim'}
        </span>
      </div>

      {state.kind === 'idle' || state.kind === 'error' ? (
        <>
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={cx(
              'flex cursor-pointer flex-col items-center justify-center rounded-[26px] border-2 border-dashed px-6 py-10 text-center transition',
              dragOver
                ? 'border-[var(--brand-600)] bg-[var(--brand-50)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:border-[var(--brand-500)]',
            )}
          >
            <UploadCloud className={cx('mb-3 h-10 w-10', dragOver ? 'text-[var(--brand-700)]' : 'text-[var(--text-faint)]')} />
            <p className="font-semibold text-[var(--text-main)]">Přetáhněte leták sem nebo klikněte pro výběr</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">PDF, JPG, PNG · max {MAX_FILE_MB} MB</p>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
              className="sr-only"
              onChange={(e) => e.target.files?.[0] && void start(e.target.files[0])}
              aria-label="Vybrat soubor letáku"
            />
          </div>
          {state.kind === 'error' && (
            <p role="alert" className="flex items-center gap-2 text-sm text-[var(--accent-rose-fg)]">
              <AlertCircle className="h-4 w-4 shrink-0" /> {state.message}
            </p>
          )}
        </>
      ) : (
        <div className="grid gap-5 md:grid-cols-[180px_1fr]">
          <div className="flex flex-col items-center gap-2">
            <div className="grid aspect-[3/4] w-full place-items-center overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
              {preview ? (
                <img src={preview} alt="Náhled letáku" className="h-full w-full object-cover" />
              ) : (
                <FileText className="h-12 w-12 text-[var(--text-faint)]" />
              )}
            </div>
            <p className="w-full truncate text-center text-xs text-[var(--text-muted)]" title={file?.name}>
              {file?.name}
            </p>
            <button type="button" className="btn-ghost w-full py-1.5 text-xs" onClick={reset}>
              <X className="h-3.5 w-3.5" /> {state.kind === 'parsing' ? 'Zrušit' : 'Nahrát další'}
            </button>
          </div>

          {state.kind === 'parsing' && (
            <div aria-live="polite" className="space-y-4 fade-in-panel">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full w-full origin-left rounded-full bg-[var(--brand-600)] transition-transform duration-300 ease-out"
                  style={{ transform: `scaleX(${Math.max(0.05, state.progress.percent / 100)})` }}
                />
              </div>
              <ol className="space-y-2.5">
                {PARSE_STAGES.map((s, i) => {
                  const done = i < state.progress.stageIndex;
                  const active = i === state.progress.stageIndex;
                  return (
                    <li
                      key={s.id}
                      className={cx(
                        'flex items-center gap-2.5 text-sm',
                        done ? 'text-[var(--brand-700)]' : active ? 'font-medium text-[var(--text-main)]' : 'text-[var(--text-faint)]',
                      )}
                    >
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--brand-600)]" />
                      ) : active ? (
                        <span className="relative flex h-4 w-4 items-center justify-center">
                          <span className="absolute h-3 w-3 animate-ping rounded-full bg-[var(--brand-500)]/45" />
                          <span className="h-2 w-2 rounded-full bg-[var(--brand-600)]" />
                        </span>
                      ) : (
                        <span className="h-4 w-4 rounded-full border-2 border-[var(--border-strong)]" />
                      )}
                      {s.label}
                    </li>
                  );
                })}
              </ol>
              <div className="space-y-2 pt-1" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    style={{ '--stagger-idx': i } as React.CSSProperties}
                    className="card-stagger flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] p-3"
                  >
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-3/5 rounded-full skeleton-box" />
                      <div className="h-2.5 w-2/5 rounded-full skeleton-box" />
                    </div>
                    <div className="h-5 w-14 rounded-full skeleton-box" />
                  </div>
                ))}
              </div>
              <p className="text-xs text-[var(--text-faint)] tabular-nums">{state.progress.percent} %</p>
            </div>
          )}

          {state.kind === 'done' && (
            <div className="space-y-3 fade-in-panel">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-main)]">
                    Rozpoznáno {state.result.deals.length} akčních položek
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {state.result.store}
                    {state.result.validUntil ? ` · platí do ${state.result.validUntil}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-primary text-xs"
                  disabled={state.selected.size === 0}
                  onClick={() => {
                    onAdd(state.result.deals.filter((d) => state.selected.has(d.id)));
                    reset();
                  }}
                >
                  Přidat vybrané ({state.selected.size})
                </button>
              </div>
              <ul className="grouped-list max-h-64 overflow-y-auto">
                {state.result.deals.map((d) => {
                  const disc = discountPct(d.price, d.originalPrice);
                  const linked = d.ingredientKey ? INGREDIENTS[d.ingredientKey]?.name : null;
                  return (
                    <li key={d.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-3.5 py-2.5 text-sm hover:bg-[var(--bg-elevated)]">
                        <input
                          type="checkbox"
                          checked={state.selected.has(d.id)}
                          onChange={() => toggle(d.id)}
                          className="h-4 w-4 rounded accent-[var(--brand-600)]"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="font-semibold text-[var(--text-main)]">{d.name}</span>
                          <span className="ml-2 text-xs text-[var(--text-muted)]">
                            {d.store} · {d.unitLabel}
                          </span>
                          {linked && (
                            <span className="ml-2 text-xs font-medium text-[var(--brand-700)]">→ {linked}</span>
                          )}
                        </div>
                        <span className="font-bold text-[var(--text-main)] tabular-nums">{czk(d.price, true)}</span>
                        {disc && (
                          <span className="chip bg-[var(--accent-amber-bg)] text-[var(--accent-amber-fg)]">−{disc} %</span>
                        )}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
