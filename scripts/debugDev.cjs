const { generateMealPlan } = require('../src/lib/planner.ts');
const { SEED_DEALS } = require('../src/data/seedDeals.ts');
const { DEFAULT_PROFILE, GOAL_PRESETS } = require('../src/lib/presets.ts');

const base = DEFAULT_PROFILE;
const patch = { dailyKcal: 2000, mealsPerDay: 3, goal: 'loss', macros: GOAL_PRESETS.loss.macros };

for (let seed = 1; seed <= 20; seed++) {
  const plan = generateMealPlan({ ...base, ...patch }, SEED_DEALS, { seed });
  for (const d of plan.days) {
    const dev = Math.abs(d.totals.kcal - plan.targets.kcal) / plan.targets.kcal;
    if (dev > 0.05) {
      console.log(`Seed ${seed}, Day ${d.day}: target=${plan.targets.kcal}, actual=${d.totals.kcal}, dev=${dev}`);
      d.meals.forEach(m => {
        console.log(`  ${m.slot}: ${m.name} (${m.nutrition.kcal} kcal, ${m.nutrition.protein}g P)`);
        m.ingredients.forEach(i => console.log(`    - ${i.name}: ${i.grams}g (${i.displayAmount})`));
      });
    }
  }
}
