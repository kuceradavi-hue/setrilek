const fs = require('fs');

const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/App.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, idx) => {
  if (l.includes('ShoppingView') || l.includes('shopping') || l.includes('Drawer') || l.includes('Nákupní seznam')) {
    console.log(`Line ${idx + 1}: ${l.trim()}`);
  }
});
