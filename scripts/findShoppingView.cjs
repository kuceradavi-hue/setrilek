const fs = require('fs');

const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', 'utf8');

const sIdx = content.indexOf('export function ShoppingView(');
console.log('ShoppingView starts at:', sIdx);

const nextFn = content.indexOf('export function ', sIdx + 10);
console.log('Next fn starts at:', nextFn);

console.log(content.slice(sIdx, sIdx + 1500));
