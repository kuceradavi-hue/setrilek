const cookbook = require('../src/data/cookbookRecipes.json');
const p253 = cookbook.find(r => r.id === 'kucharka-p253' || r.name.toLowerCase().includes('tacos s trhaným'));
console.log('p253:', p253);
