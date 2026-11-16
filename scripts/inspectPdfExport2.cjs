const fs = require('fs');

const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/lib/pdfExport.ts', 'utf8');

const sIdx = content.indexOf('exportShoppingToPDF');
console.log(content.slice(sIdx + 1100, sIdx + 2600));
