const { materializeMeal } = require('../src/lib/planner.ts');
const cookbook = require('../src/data/cookbookRecipes.json');
const r = cookbook.find(x => x.name.toLowerCase().includes('pečivo s uzeným lososem'));
const meal = materializeMeal(r, 0.3, 'snack1', new Map());
console.log('Resulting meal with factor 0.3:', meal);
