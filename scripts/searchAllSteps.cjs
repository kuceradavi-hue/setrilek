const recipes = require('../src/data/cookbookRecipes.json');
recipes.forEach(r => {
  if (r.steps) {
    r.steps.forEach((st, idx) => {
      if (st.includes('papriky tří') || st.startsWith('barev.')) {
        console.log(`Recipe: ${r.id} (${r.name}), step ${idx + 1}: "${st}"`);
      }
    });
  }
});
