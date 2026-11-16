const { generateMealPlan } = require('../src/lib/planner.ts');
const { SEED_DEALS } = require('../src/data/seedDeals.ts');
const { DEFAULT_PROFILE, GOAL_PRESETS } = require('../src/lib/presets.ts');

const base = DEFAULT_PROFILE;
for (let seed = 1; seed <= 20; seed++) {
  const plan = generateMealPlan({ ...base, dailyKcal: 2500, goal: 'gain', macros: GOAL_PRESETS.gain.macros }, SEED_DEALS, { seed });
  for (const d of plan.days) {
    if (d.totals.protein < plan.targets.protein * 0.9) {
      console.log(`Seed ${seed}, Day ${d.day}: targetProtein=${plan.targets.protein}, 90%=${plan.targets.protein * 0.9}, actual=${d.totals.protein}`);
      d.meals.forEach(m => console.log(`  ${m.slot}: ${m.name} (${m.nutrition.protein}g P, ${m.nutrition.kcal} kcal)`));
    }
  }
}
