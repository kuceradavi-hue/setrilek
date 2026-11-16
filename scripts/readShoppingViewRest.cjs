const fs = require('fs');

const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', 'utf8');

const sIdx = content.indexOf('export function ShoppingView(');
const nextFn = content.indexOf('export function ', sIdx + 10);

console.log(content.slice(sIdx + 1200, nextFn));
