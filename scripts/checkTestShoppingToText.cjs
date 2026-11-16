const fs = require('fs');
const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/lib/planner.test.ts', 'utf8');
console.log('Includes shoppingListToText:', content.includes('shoppingListToText'));
