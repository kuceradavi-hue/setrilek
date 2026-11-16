const fs = require('fs');

const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', 'utf8');

const sIdx = content.indexOf('export function ShoppingView(');
console.log(content.slice(sIdx + 3800, sIdx + 7500));
