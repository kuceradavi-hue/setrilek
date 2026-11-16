const recipes = require('../src/data/cookbookRecipes.json');
console.log('Total recipes:', recipes.length);
console.log('First recipe sample:', recipes[0]);
console.log('Has instructions count:', recipes.filter(r => r.instructions && r.instructions.length).length);
console.log('Keys in first recipe:', Object.keys(recipes[0]));
