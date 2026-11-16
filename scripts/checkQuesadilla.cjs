const recipes = require('../src/data/cookbookRecipes.json');
const f = recipes.find(r => r.name.toLowerCase().includes('fajitas') || r.name.toLowerCase().includes('quesadilla'));
console.log('Found:', f ? { id: f.id, name: f.name, instructions: f.instructions } : 'none');
