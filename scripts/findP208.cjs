const recipes = require('../src/data/cookbookRecipes.json');
const p208 = recipes.find(r => r.id === 'kucharka-p208' || r.name.toLowerCase().includes('fajita'));
console.log(p208);
