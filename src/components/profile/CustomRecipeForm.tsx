import { Check, Plus, Search, Tag, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NUTRITION_DB, NUTRITION_DB_LIST } from '../../data/nutritionDb';
import type { Deal, Recipe, RecipeIngredient } from '../../types';
import { cx } from '../../lib/format';
import { recipeNutrition } from '../../lib/planner';

function DraftNumberField({
  id,
  value,
  min,
  max,
  step,
  ariaLabel,
  className,
  onCommit,
}: {
  id?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  ariaLabel?: string;
  className: string;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState(() => String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Number(draft.trim());
    if (draft.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <input
      id={id}
      type="number"
      min={min}
      max={max}
      step={step}
      aria-label={ariaLabel}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        }
      }}
      className={className}
    />
  );
}

export function CustomRecipeForm({
  dealIndex,
  onSave,
  onClose,
}: {
  dealIndex: Map<string, Deal>;
  onSave: (recipe: Recipe) => void;
  onClose: () => void;
}) {
  const [customName, setCustomName] = useState('');
  const [customType, setCustomType] = useState<'breakfast' | 'main' | 'snack'>('main');
  const [customPrep, setCustomPrep] = useState(20);
  const [customIngredients, setCustomIngredients] = useState<RecipeIngredient[]>([
    { key: 'kureci_prsa', grams: 150 },
    { key: 'ryze', grams: 80 },
    { key: 'brokolice', grams: 120 },
  ]);
  const [customIngSearch, setCustomIngSearch] = useState('');
  const [customFilterSaleOnly, setCustomFilterSaleOnly] = useState(false);
  const [customStepText, setCustomStepText] = useState('');

  const filteredIngredients = useMemo(() => {
    const q = customIngSearch.trim().toLowerCase();
    return NUTRITION_DB_LIST.filter((item) => {
      const hasDeal = dealIndex.has(item.key);
      if (customFilterSaleOnly && !hasDeal) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.synonyms.some((s) => s.toLowerCase().includes(q)) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [customIngSearch, customFilterSaleOnly, dealIndex]);

  const addIngredientDirect = (key: string, grams?: number) => {
    const db = NUTRITION_DB[key];
    const defaultG = grams ?? db?.pieceGrams ?? (db?.scalingRole === 'carb_side' ? 80 : 120);
    setCustomIngredients((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, grams: i.grams + defaultG } : i));
      }
      return [...prev, { key, grams: defaultG }];
    });
    setCustomIngSearch('');
  };

  const updateCustomIngGrams = (key: string, grams: number) => {
    setCustomIngredients((prev) => prev.map((i) => (i.key === key ? { ...i, grams: Math.max(5, grams) } : i)));
  };

  const removeCustomIng = (key: string) => {
    setCustomIngredients((prev) => prev.filter((i) => i.key !== key));
  };

  const customPreviewNutrition = useMemo(
    () =>
      recipeNutrition({
        id: 'preview',
        name: customName || 'Vlastní jídlo',
        type: customType,
        prepMinutes: customPrep,
        ingredients: customIngredients,
        steps: [],
      }),
    [customName, customType, customPrep, customIngredients],
  );

  const customPreviewSaleCount = useMemo(
    () => customIngredients.filter((i) => dealIndex.has(i.key)).length,
    [customIngredients, dealIndex],
  );

  const handleSave = () => {
    if (!customName.trim() || customIngredients.length === 0) return;
    const steps = customStepText.trim()
      ? customStepText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean)
      : [
          `Připravte a odvažte všechny suroviny pro pokrm „${customName.trim()}“.`,
          'Tepelně upravte hlavní surovinu a přílohu dle běžného postupu a dochuťte solí, pepřem a bylinkami.',
          'Naservírujte na talíř. Gramáže se v jídelníčku upraví podle vašeho kalorického cíle.',
        ];

    onSave({
      id: `custom-${Date.now()}`,
      name: customName.trim(),
      type: customType,
      prepMinutes: Math.max(5, Number(customPrep) || 20),
      ingredients: customIngredients,
      seasoning: ['sůl', 'čerstvě mletý pepř', 'oblíbené bylinky'],
      chefTip: 'Vlastní recept s automatickým přepočtem porcí.',
      steps,
      isCustom: true,
    });
    setCustomName('');
    setCustomStepText('');
    onClose();
  };

  return (
    <div className="card-subtle p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--text-main)]">Nové vlastní jídlo</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Zavřít formulář"
          className="grid h-8 w-8 place-items-center rounded-full text-[var(--text-faint)] hover:bg-[var(--bg-card)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-3">
        <div>
          <label htmlFor="custom-meal-name" className="label">
            Název jídla
          </label>
          <input
            id="custom-meal-name"
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="např. Kuřecí čína s rýží…"
            className="input"
          />
        </div>
        <div>
          <label htmlFor="custom-meal-type" className="label">
            Kategorie
          </label>
          <select
            id="custom-meal-type"
            value={customType}
            onChange={(e) => setCustomType(e.target.value as 'breakfast' | 'main' | 'snack')}
            className="input"
          >
            <option value="main">Oběd nebo večeře</option>
            <option value="breakfast">Snídaně</option>
            <option value="snack">Svačina</option>
          </select>
        </div>
        <div>
          <label htmlFor="custom-meal-prep" className="label">
            Příprava (min)
          </label>
          <DraftNumberField
            id="custom-meal-prep"
            value={customPrep}
            min={5}
            max={120}
            step={5}
            onCommit={setCustomPrep}
            className="input tabular-nums"
          />
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="label mb-0">Suroviny</span>
          <button
            type="button"
            onClick={() => setCustomFilterSaleOnly((v) => !v)}
            className={cx(
              'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition',
              customFilterSaleOnly
                ? 'bg-[var(--brand-50)] text-[var(--brand-700)]'
                : 'bg-[var(--bg-card)] text-[var(--text-muted)]',
            )}
          >
            <Tag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{customFilterSaleOnly ? 'Pouze v akci' : 'Filtrovat: Jen v akci'}</span>
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
          <input
            id="custom-ing-search-input"
            type="text"
            value={customIngSearch}
            onChange={(e) => setCustomIngSearch(e.target.value)}
            placeholder="Hledat surovinu…"
            className="input pl-10"
          />
        </div>

        <div className="grid max-h-44 gap-1.5 overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredIngredients.length === 0 ? (
            <div className="col-span-full py-4 text-center text-xs text-[var(--text-faint)]">
              Žádná surovina neodpovídá zadání „{customIngSearch}“.
            </div>
          ) : (
            filteredIngredients.slice(0, 18).map((item) => {
              const deal = dealIndex.get(item.key);
              const isAlreadyAdded = customIngredients.some((i) => i.key === item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => addIngredientDirect(item.key)}
                  className={cx(
                    'flex items-center justify-between rounded-xl border px-3 py-1.5 text-left text-xs transition',
                    isAlreadyAdded
                      ? 'border-[var(--brand-200)] bg-[var(--brand-50)] text-[var(--text-main)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-main)] hover:bg-[var(--bg-subtle)]',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-semibold">{item.name}</span>
                    {deal ? (
                      <span className="ml-1.5 inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold bg-[var(--accent-amber-bg)] text-[var(--accent-amber-fg)]">
                        {deal.store} ({deal.price} Kč)
                      </span>
                    ) : (
                      <span className="ml-1 text-[11px] text-[var(--text-faint)]">~{item.pricePerKg} Kč/kg</span>
                    )}
                  </div>
                  <Plus className="h-3.5 w-3.5 shrink-0 ml-1 text-[var(--brand-700)]" />
                </button>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {customIngredients.map((ing) => {
            const db = NUTRITION_DB[ing.key];
            const deal = dealIndex.get(ing.key);
            return (
              <div
                key={ing.key}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1 text-xs"
              >
                <span className="font-semibold text-[var(--text-main)]">{db?.name ?? ing.key}</span>
                <DraftNumberField
                  value={ing.grams}
                  min={5}
                  max={1000}
                  step={5}
                  ariaLabel={`Gramáž pro ${db?.name ?? ing.key}`}
                  onCommit={(val) => updateCustomIngGrams(ing.key, val)}
                  className="w-14 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-center font-semibold tabular-nums text-[var(--text-main)]"
                />
                <span className="text-[var(--text-faint)]">g</span>
                {deal && <span className="text-[11px] font-semibold text-[var(--accent-amber-fg)]">{deal.store}</span>}
                <button
                  type="button"
                  onClick={() => removeCustomIng(ing.key)}
                  aria-label={`Odebrat ${db?.name ?? ing.key}`}
                  className="text-[var(--text-faint)] hover:text-[var(--accent-rose-fg)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="custom-meal-steps" className="label">
          Postup přípravy (volitelné)
        </label>
        <textarea
          id="custom-meal-steps"
          rows={2}
          value={customStepText}
          onChange={(e) => setCustomStepText(e.target.value)}
          placeholder="Každý krok na nový řádek…"
          className="input text-xs"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
        <div className="text-xs text-[var(--text-muted)] tabular-nums">
          Základ: <strong className="text-[var(--text-main)]">{Math.round(customPreviewNutrition.kcal)} kcal</strong> (
          {Math.round(customPreviewNutrition.protein)}B · {Math.round(customPreviewNutrition.carbs)}S ·{' '}
          {Math.round(customPreviewNutrition.fat)}T) ·{' '}
          <strong className="text-[var(--brand-700)]">
            {customPreviewSaleCount}/{customIngredients.length} v akci
          </strong>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={!customName.trim() || customIngredients.length === 0}
          className="btn-primary h-10 min-h-[40px] px-4 text-xs"
        >
          <Check className="h-4 w-4" />
          Uložit jídlo
        </button>
      </div>
    </div>
  );
}
