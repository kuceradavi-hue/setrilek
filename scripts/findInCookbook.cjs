const recipes = require('../src/data/cookbookRecipes.json');
const found = recipes.filter(r => r.name.toLowerCase().includes('asijsk') || r.name.toLowerCase().includes('stir'));
console.log(found.map(f => ({ id: f.id, name: f.name, ings: f.ingredients })));
