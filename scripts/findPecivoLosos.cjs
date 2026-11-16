const cookbook = require('../src/data/cookbookRecipes.json');
const r = cookbook.find(x => x.name.toLowerCase().includes('pečivo s uzeným lososem'));
console.log(r);
