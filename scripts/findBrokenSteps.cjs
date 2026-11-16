const recipes = require('../src/data/cookbookRecipes.json');

const broken = [];
recipes.forEach(r => {
  if (!r.steps) return;
  r.steps.forEach((st, idx) => {
    // Check if step starts with lowercase
    const firstChar = st.trim()[0];
    if (firstChar && firstChar === firstChar.toLowerCase() && firstChar !== firstChar.toUpperCase()) {
      broken.push({ id: r.id, name: r.name, stepIdx: idx + 1, step: st });
    }
  });
});

console.log('Total steps starting with lowercase:', broken.length);
broken.slice(0, 20).forEach(b => console.log(`${b.id} (#${b.stepIdx}): ${b.step}`));
