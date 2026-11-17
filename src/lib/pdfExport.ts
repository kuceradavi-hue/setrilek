import type { MealPlan, UserProfile } from '../types';
import { czk, num } from './format';
import {
  type ShoppingSummary,
  buildShoppingList,
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  groupShoppingByStoreAndDepartment,
} from './shopping';

const ESCAPE_HTML_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(text: unknown): string {
  return String(text ?? '').replace(/[&<>"']/g, (ch) => ESCAPE_HTML_MAP[ch] ?? ch);
}

export function exportPlanToPDF(
  plan: MealPlan,
  profile: UserProfile,
  options?: { shopSummary?: ShoppingSummary; hidePantryStaples?: boolean; boughtOverrides?: Record<string, number> },
) {
  const shopping =
    options?.shopSummary ??
    buildShoppingList(plan, profile.persons, {
      hidePantryStaples: options?.hidePantryStaples,
      homeIngredients: profile.homeIngredients,
      homeStock: profile.homeStock,
      boughtOverrides: options?.boughtOverrides,
    });
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Povolte vyskakovací okna pro export receptů do PDF.');
    return;
  }

  const dietLabel =
    profile.diet === 'vegan'
      ? 'Vegan (rostlinná)'
      : profile.diet === 'vegetarian'
      ? 'Vegetarián'
      : 'Klasická';

  const html = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="UTF-8">
  <title>Šetřílek – Jídelníček a recepty (PDF)</title>
  <style>
    @page {
      size: A4;
      margin: 12mm 15mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #1e293b;
      line-height: 1.45;
      font-size: 11pt;
      margin: 0;
      padding: 0;
    }
    .header {
      border-bottom: 2px solid #059669;
      padding-bottom: 12px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .brand {
      font-size: 24pt;
      font-weight: 800;
      color: #065f46;
      letter-spacing: -0.5px;
    }
    .brand span {
      color: #059669;
      font-size: 13pt;
      font-weight: 500;
      margin-left: 8px;
    }
    .meta-pills {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-top: 6px;
    }
    .pill {
      background: #ecfdf5;
      color: #065f46;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 9pt;
      font-weight: 600;
      border: 1px solid #a7f3d0;
    }
    .day-block {
      page-break-after: always;
      margin-bottom: 24px;
    }
    .day-block:last-child {
      page-break-after: avoid;
    }
    .day-title {
      font-size: 16pt;
      font-weight: 700;
      background: #f1f5f9;
      padding: 8px 12px;
      border-radius: 8px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-left: 4px solid #059669;
    }
    .recipe-card {
      page-break-inside: avoid;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 14px;
      margin-bottom: 14px;
      background: #ffffff;
    }
    .recipe-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 6px;
      margin-bottom: 8px;
    }
    .recipe-name {
      font-size: 13pt;
      font-weight: 700;
      color: #0f172a;
    }
    .recipe-slot {
      font-size: 9pt;
      font-weight: 600;
      text-transform: uppercase;
      color: #059669;
      margin-right: 8px;
    }
    .macros {
      font-size: 9pt;
      color: #475569;
      font-weight: 600;
    }
    .two-col {
      display: grid;
      grid-template-columns: 1fr 1.3fr;
      gap: 16px;
      margin-top: 8px;
    }
    .subhead {
      font-size: 9pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #64748b;
      margin-bottom: 4px;
    }
    ul, ol {
      margin: 0;
      padding-left: 18px;
      font-size: 9.5pt;
    }
    li {
      margin-bottom: 3px;
    }
    .seasoning-box {
      margin-top: 8px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 6px;
      padding: 6px 8px;
      font-size: 8.5pt;
      color: #14532d;
    }
    .chef-tip {
      margin-top: 6px;
      background: #fffbeb;
      border: 1px solid #fef3c7;
      border-radius: 6px;
      padding: 6px 8px;
      font-size: 8.5pt;
      color: #92400e;
    }
    .shopping-section {
      page-break-inside: avoid;
      margin-top: 24px;
      border-top: 2px dashed #cbd5e1;
      padding-top: 16px;
    }
    .shopping-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .action-badge {
      color: #e11d48;
      font-weight: 600;
      font-size: 8.5pt;
    }
    @media screen {
      body {
        max-width: 900px;
        margin: 20px auto;
        padding: 20px;
        background: #f8fafc;
      }
      .recipe-card, .header, .day-title {
        box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">🥗 Šetřílek <span>jídelníček ze slev</span></div>
      <div class="meta-pills">
        <span class="pill">Cíl: ${num(plan.targets.kcal)} kcal / den</span>
        <span class="pill">Bílkoviny: ${plan.targets.protein} g · Sacharidy: ${plan.targets.carbs} g · Tuky: ${plan.targets.fat} g</span>
        <span class="pill">Strava: ${dietLabel}</span>
        <span class="pill">Osob: ${profile.persons}</span>
      </div>
    </div>
    <div style="text-align: right; font-size: 9pt; color: #64748b;">
      Vygenerováno: ${new Date().toLocaleDateString('cs-CZ')}
    </div>
  </div>

  ${plan.days
    .map(
      (day) => `
    <div class="day-block">
      <div class="day-title">
        <span>Den ${day.day}</span>
        <span style="font-size: 11pt; font-weight: normal; color: #475569;">
          Celkem: <strong>${num(day.totals.kcal)} kcal</strong> (B ${num(day.totals.protein)} g · S ${num(day.totals.carbs)} g · T ${num(day.totals.fat)} g) · orientačně ${czk(day.cost * profile.persons)}
        </span>
      </div>

      ${day.meals
        .map(
          (m) => `
        <div class="recipe-card">
          <div class="recipe-header">
            <div>
              <span class="recipe-slot">${escapeHtml(m.slotLabel)}</span>
              <span class="recipe-name">${escapeHtml(m.name)}</span>
              <span style="font-size: 9pt; color: #64748b; margin-left: 6px;">⏱ ${m.prepMinutes} min</span>
            </div>
            <div class="macros">
              ${num(m.nutrition.kcal)} kcal (B: ${num(m.nutrition.protein)} g, S: ${num(m.nutrition.carbs)} g, T: ${num(m.nutrition.fat)} g)
            </div>
          </div>

          <div class="two-col">
            <div>
              <div class="subhead">Suroviny (${profile.persons} ${profile.persons === 1 ? 'osoba' : 'osoby'}):</div>
              <ul>
                ${m.ingredients
                  .map(
                    (ing) => `
                  <li>
                    <strong>${escapeHtml(ing.name)}</strong> – ${Math.round(ing.grams * profile.persons)} g
                    ${
                      ing.deal
                        ? `<span class="action-badge">[AKCE ${escapeHtml(ing.deal.store)}]</span>`
                        : ''
                    }
                  </li>
                `,
                  )
                  .join('')}
              </ul>

              ${
                m.seasoning && m.seasoning.length > 0
                  ? `
                <div class="seasoning-box">
                  <strong>🌿 Koření a dochucení:</strong> ${m.seasoning.map(escapeHtml).join(', ')}
                </div>
              `
                  : ''
              }

              ${
                m.chefTip
                  ? `
                <div class="chef-tip">
                  <strong>💡 Trik šéfkuchaře:</strong> ${escapeHtml(m.chefTip)}
                </div>
              `
                  : ''
              }
            </div>

            <div>
              <div class="subhead">Kuchařský postup:</div>
              <ol>
                ${m.steps.map((st) => `<li>${escapeHtml(st)}</li>`).join('')}
              </ol>
            </div>
          </div>
        </div>
      `,
        )
        .join('')}
    </div>
  `,
    )
    .join('')}

  <div class="day-block shopping-section">
    <div class="day-title">
      <span>🛒 Souhrnný nákupní seznam (${shopping.days} dní, ${profile.persons} os.)</span>
      <span style="font-size: 11pt; font-weight: normal; color: #475569;">
        Odhad nákupu: <strong>${czk(shopping.total)}</strong>
      </span>
    </div>
    <div class="shopping-grid">
      ${CATEGORY_ORDER.map((cat) => {
        const items = shopping.items.filter((i) => i.category === cat);
        if (items.length === 0) return '';
        return `
          <div style="margin-bottom: 12px; font-size: 9pt;">
            <strong style="color: #065f46; display: block; border-bottom: 1px solid #cbd5e1; padding-bottom: 2px; margin-bottom: 4px;">
              ${CATEGORY_LABEL[cat]}
            </strong>
            <ul style="padding-left: 16px;">
              ${items
                .map(
                  (i) => `
                <li>
                  [ ] ${escapeHtml(i.name)} – <strong>${escapeHtml(i.amountLabel)}</strong>
                  ${
                    i.deal
                      ? `<span class="action-badge">(${escapeHtml(i.deal.store)} ${i.packs}×)</span>`
                      : ''
                  }
                </li>
              `,
                )
                .join('')}
            </ul>
          </div>
        `;
      }).join('')}
    </div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 300);
    };
  </script>
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

export function exportShoppingToPDF(shopping: ReturnType<typeof buildShoppingList>, persons: number) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Povolte vyskakovací okna pro export nákupního seznamu do PDF.');
    return;
  }

  const storeGroups = groupShoppingByStoreAndDepartment(shopping.items);

  const html = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="UTF-8">
  <title>Šetřílek – Nákupní seznam (PDF)</title>
  <style>
    @page {
      size: A4;
      margin: 14mm 16mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #0f172a;
      line-height: 1.4;
      font-size: 10.5pt;
      margin: 0;
      padding: 0;
    }
    .header {
      border-bottom: 2px solid #059669;
      padding-bottom: 12px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .brand {
      font-size: 22pt;
      font-weight: 800;
      color: #065f46;
    }
    .brand span {
      color: #059669;
      font-size: 12pt;
      font-weight: 500;
      margin-left: 6px;
    }
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 18px;
    }
    .summary-card {
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      border-radius: 8px;
      padding: 10px 12px;
    }
    .summary-label {
      font-size: 8pt;
      text-transform: uppercase;
      font-weight: 700;
      color: #64748b;
    }
    .summary-val {
      font-size: 16pt;
      font-weight: 800;
      color: #0f172a;
      margin-top: 2px;
    }
    .savings {
      color: #e11d48;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .category-block {
      page-break-inside: avoid;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 12px;
      background: #ffffff;
    }
    .category-title {
      font-size: 11pt;
      font-weight: 700;
      color: #065f46;
      border-bottom: 1.5px solid #e2e8f0;
      padding-bottom: 4px;
      margin-bottom: 8px;
    }
    .item-row {
      display: flex;
      align-items: flex-start;
      margin-bottom: 6px;
      font-size: 9.5pt;
    }
    .checkbox {
      width: 14px;
      height: 14px;
      border: 1.5px solid #64748b;
      border-radius: 3px;
      margin-right: 8px;
      margin-top: 2px;
      flex-shrink: 0;
    }
    .item-name {
      font-weight: 600;
      color: #1e293b;
    }
    .item-deal {
      color: #e11d48;
      font-size: 8.5pt;
      font-weight: 600;
      display: block;
    }
    .item-price {
      margin-left: auto;
      font-weight: 700;
      font-size: 9.5pt;
      white-space: nowrap;
      padding-left: 8px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">🛒 Šetřílek <span>Nákupní seznam</span></div>
      <div style="font-size: 9pt; color: #475569; margin-top: 4px;">
        Rozpis pro <strong>${persons} ${persons === 1 ? 'osobu' : persons < 5 ? 'osoby' : 'osob'}</strong> na <strong>${shopping.days} ${shopping.days === 1 ? 'den' : shopping.days < 5 ? 'dny' : 'dní'}</strong> stravování
      </div>
    </div>
    <div style="text-align: right; font-size: 9pt; color: #64748b;">
      Vytištěno: ${new Date().toLocaleDateString('cs-CZ')}
    </div>
  </div>

  <div class="summary-cards">
    <div class="summary-card">
      <div class="summary-label">Odhadovaná cena nákupu</div>
      <div class="summary-val">${czk(shopping.total)}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Cena / osoba / den</div>
      <div class="summary-val" style="color: #047857;">${czk(shopping.perPersonPerDay)}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Úspora z akcí</div>
      <div class="summary-val savings">${czk(shopping.savings)}</div>
    </div>
  </div>

  <div class="store-list">
    ${storeGroups
      .map(
        (sg) => `
      <div class="store-section" style="margin-bottom: 20px; page-break-inside: avoid;">
        <div style="background: #0f172a; color: white; padding: 7px 12px; border-radius: 6px; font-weight: 700; font-size: 11pt; display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <span>${sg.isDealStore ? '🏷️' : '🛒'} ${escapeHtml(sg.store)} (${sg.itemCount} ${sg.itemCount === 1 ? 'položka' : 'položek'})</span>
          <span style="font-size: 9.5pt;">Mezisoučet: <strong>${czk(sg.totalPrice)}</strong> ${
            sg.totalSavings > 0
              ? `<span style="color: #fda4af; margin-left: 8px;">(Úspora ${czk(sg.totalSavings)})</span>`
              : ''
          }</span>
        </div>
        <div class="grid">
          ${sg.departments
            .map(
              (dept) => `
            <div class="category-block">
              <div class="category-title">${escapeHtml(dept.emoji)} ${escapeHtml(dept.title)} (${dept.items.length})</div>
              ${dept.items
                .map(
                  (i) => `
                <div class="item-row">
                  <div class="checkbox"></div>
                  <div>
                    <span class="item-name">${escapeHtml(i.name)}</span>
                    <span style="color: #64748b;"> · ${escapeHtml(i.amountLabel)}</span>
                    ${
                      i.deal
                        ? `<span class="item-deal">🔥 AKCE ${escapeHtml(i.deal.store)}: ${i.packs ? `${i.packs}× ${escapeHtml(i.deal.unitLabel)}` : 'akce'} (${czk(i.deal.price, true)})</span>`
                        : ''
                    }
                  </div>
                  <div class="item-price ${i.deal ? 'savings' : ''}">${czk(i.price)}</div>
                </div>
              `,
                )
                .join('')}
            </div>
          `,
            )
            .join('')}
        </div>
      </div>
    `,
      )
      .join('')}
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 300);
    };
  </script>
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
