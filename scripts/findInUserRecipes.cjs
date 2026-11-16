const fs = require('fs');
const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/userRecipes.ts', 'utf8');
const idx = content.indexOf('Asijské hovězí stir-fry');
if (idx !== -1) {
  console.log(content.slice(idx - 100, idx + 600));
} else {
  console.log('Not found in userRecipes.ts');
}
