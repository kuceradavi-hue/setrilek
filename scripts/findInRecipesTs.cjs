const fs = require('fs');
const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/recipes.ts', 'utf8');
const idx = content.indexOf('stir-fry');
if (idx !== -1) {
  console.log(content.slice(idx - 100, idx + 400));
} else {
  console.log('Not found in recipes.ts');
}
