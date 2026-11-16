const fs = require('fs');
const c = JSON.parse(fs.readFileSync('src/data/cookbookRecipes.json', 'utf8'));
const over = [];
c.forEach(r => {
  r.ingredients.forEach(i => {
    if (i.key === 'brambory' && i.grams > 250) over.push({ id: r.id, name: r.name, key: i.key, grams: i.grams });
    if (i.key === 'kureci_prsa' && i.grams > 180) over.push({ id: r.id, name: r.name, key: i.key, grams: i.grams });
    if (i.key === 'kruti_prsa' && i.grams > 180) over.push({ id: r.id, name: r.name, key: i.key, grams: i.grams });
    if (i.key === 'hovezi_mlete' && i.grams > 180) over.push({ id: r.id, name: r.name, key: i.key, grams: i.grams });
  });
});
console.log('Over normal single serving in base recipes:', over.length);
over.forEach(x => console.log(x));
