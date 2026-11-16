const fs = require('fs');
const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/recipes.ts', 'utf8');
const lines = content.split('\n');
lines.forEach((l, idx) => {
  if (l.includes('Asijské hovězí') || l.includes('Tacos s trhaným')) {
    console.log(`Line ${idx + 1}: ${l}`);
  }
});
