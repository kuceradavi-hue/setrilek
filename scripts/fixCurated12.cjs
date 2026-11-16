const fs = require('fs');
const curated = require('../src/data/userCuratedRecipes.json');

const r12 = curated.find(r => r.id === 'custom-fit-m-12');
if (r12) {
  // Ensure rice noodles are in ingredients
  const hasCarb = r12.ingredients.some(i => i.key === 'testoviny' || i.key === 'ryze');
  if (!hasCarb) {
    r12.ingredients.push({ key: 'testoviny', grams: 70 });
  }
  r12.seasoning = r12.seasoning.filter(s => !s.toLowerCase().includes('nudle'));
  fs.writeFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/userCuratedRecipes.json', JSON.stringify(curated, null, 2), 'utf8');
  console.log('Updated custom-fit-m-12:', r12);
} else {
  console.log('Not found');
}
