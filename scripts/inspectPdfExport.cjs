const fs = require('fs');

const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/lib/pdfExport.ts', 'utf8');

const sIdx = content.indexOf('exportShoppingToPDF');
if (sIdx !== -1) {
  console.log(content.slice(sIdx, sIdx + 1200));
} else {
  console.log('Not found');
}
