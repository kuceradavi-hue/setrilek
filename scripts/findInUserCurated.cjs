const fs = require('fs');
const curated = require('../src/data/userCuratedRecipes.json');
console.log('Curated count:', curated.length);
curated.forEach(r => {
  if (r.name.toLowerCase().includes('stir-fry') || r.name.toLowerCase().includes('tacos')) {
    console.log(r);
  }
});
