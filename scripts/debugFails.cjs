const { generateMealPlan } = require('../src/lib/planner.ts');
const { SEED_DEALS } = require('../src/data/seedDeals.ts');
const { DEFAULT_PROFILE, GOAL_PRESETS } = require('../src/lib/presets.ts');

const base = DEFAULT_PROFILE;

console.log('--- 3000 kcal / 5 meals / high-protein ---');
for (let seed = 1; seed <= 20; seed++) {
  const plan = generateMealPlan({ ...base, dailyKcal: 3000, mealsPerDay: 5, goal: 'gain', macros: GOAL_PRESETS.gain.macros }, SEED_DEALS, { seed });
  for (const d of plan.days) {
    const dev = Math.abs(d.totals.kcal - plan.targets.kcal) / plan.targets.kcal;
    if (dev > 0.05) {
      console.log(`Seed ${seed}, Day ${d.day}: target=${plan.targets.kcal}, actual=${d.totals.kcal}, dev=${dev.toFixed(3)}`);
      d.meals.forEach(m => {
        console.log(`  ${m.slot}: ${m.name} (${m.nutrition.kcal} kcal, ${m.nutrition.protein}g P)`);
      });
    }
  }
}

console.log('--- 1800 kcal / 5 meals ---');
for (let seed = 1; seed <= 20; seed++) {
  const plan = generateMealPlan({ ...base, dailyKcal: 1800, mealsPerDay: 5 }, SEED_DEALS, { seed });
  for (const d of plan.days) {
    const dev = Math.abs(d.totals.kcal - plan.targets.kcal) / plan.targets.kcal;
    if (dev > 0.05) {
      console.log(`Seed ${seed}, Day ${d.day}: target=${plan.targets.kcal}, actual=${d.totals.kcal}, dev=${dev.toFixed(3)}`);
      d.meals.forEach(m => {
        console.log(`  ${m.slot}: ${m.name} (${m.nutrition.kcal} kcal, ${m.nutrition.protein}g P)`);
      });
    }
  }
}
