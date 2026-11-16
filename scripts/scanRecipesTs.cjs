const fs = require('fs');
const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/recipes.ts', 'utf8');
const stepMatches = content.match(/steps:\s*\[([\s\S]*?)\]/g) || [];
console.log('Found steps blocks in recipes.ts:', stepMatches.length);
let count = 0;
stepMatches.forEach((block, bIdx) => {
  const lines = block.split('\n');
  lines.forEach((l, lIdx) => {
    const m = l.match(/['"`](.*?)['"`]/);
    if (m) {
      const text = m[1].trim();
      const firstChar = text[0];
      if (firstChar && firstChar === firstChar.toLowerCase() && firstChar !== firstChar.toUpperCase() && !text.startsWith('http')) {
        console.log('recipes.ts broken:', bIdx, lIdx, text);
        count++;
      }
    }
  });
});
console.log('recipes.ts broken count:', count);
