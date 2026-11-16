const { generateMealPlan } = require('../src/lib/planner.ts');
const { SEED_DEALS } = require('../src/data/seedDeals.ts');
const { DEFAULT_PROFILE } = require('../src/lib/presets.ts');

const testCases = [
  { dailyKcal: 2000, mealsPerDay: 3 },
  { dailyKcal: 2000, mealsPerDay: 4 },
  { dailyKcal: 2500, mealsPerDay: 3 },
  { dailyKcal: 2500, mealsPerDay: 4 },
  { dailyKcal: 3000, mealsPerDay: 3 },
  { dailyKcal: 3000, mealsPerDay: 4 },
];

let excessiveCount = 0;
for (const tc of testCases) {
  for (let seed = 1; seed <= 10; seed++) {
    const prof = { ...DEFAULT_PROFILE, ...tc };
    const plan = generateMealPlan(prof, SEED_DEALS, { seed });
    for (const d of plan.days) {
      for (const m of d.meals) {
        for (const i of m.ingredients) {
          const isMeat = i.key.includes('maso') || i.key.includes('kureci') || i.key.includes('kruti') || i.key.includes('hovezi') || i.key.includes('veprova') || i.key.includes('losos');
          if ((i.key === 'brambory' && i.grams > 400) || (isMeat && i.grams > 250)) {
            excessiveCount++;
            if (excessiveCount <= 20) {
              console.log(`[${tc.dailyKcal} kcal, ${tc.mealsPerDay} meals, seed ${seed}, Day ${d.day}] ${m.slot} - ${m.name}: ${i.name} = ${i.grams}g (${i.displayAmount})`);
            }
          }
        }
      }
    }
  }
}
console.log('Total excessive ingredient cases:', excessiveCount);
