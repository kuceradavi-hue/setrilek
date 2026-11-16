const fs = require('fs');

const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/lib/planner.test.ts', 'utf8');
const sIdx = content.indexOf('PILÍŘ 3: Nákupní seznam');
console.log(content.slice(sIdx - 50, sIdx + 700));
