const curated = require('../src/data/userCuratedRecipes.json');
curated.forEach((r, idx) => {
  console.log(`=== #${idx + 1} ${r.id}: ${r.name} ===`);
  console.log('Ingredients:', r.ingredients);
  console.log('Seasoning:', r.seasoning);
});
