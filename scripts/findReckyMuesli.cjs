const cookbook = require('../src/data/cookbookRecipes.json');
const r = cookbook.find(x => x.name.toLowerCase().includes('řecký jogurt s müsli') || x.name.toLowerCase().includes('jogurt s müsli'));
console.log(r);
