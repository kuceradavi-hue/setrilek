import { generateMealPlan } from '../src/lib/planner.js';
import { buildShoppingList } from '../src/lib/shopping.js';
import { DEFAULT_PROFILE } from '../src/lib/presets.js';
import kupiDeals from '../src/data/kupiDeals.json' with { type: 'json' };

const plan = generateMealPlan(DEFAULT_PROFILE, kupiDeals as any, { seed: 101 });
const shop = buildShoppingList(plan, 1);

console.log('=== NÁKUPNÍ SEZNAM PRO 1 OSOBU NA 7 DNÍ ===');
for (const item of shop.items) {
  console.log(`${item.department.toUpperCase()} | ${item.name} | ${item.amountLabel} | ${item.price} Kč | ${item.deal ? `${item.deal.store} ${item.deal.unitLabel} (${item.deal.price} Kč)` : 'běžná cena'}`);
}
console.log(`\nCELKOVÁ CENA NÁKUPU: ${shop.total} Kč (na den/osoba: ${shop.perPersonPerDay} Kč)`);
