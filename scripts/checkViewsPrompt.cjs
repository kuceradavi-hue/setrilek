const fs = require('fs');
const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, idx) => {
  if (l.includes('prompt')) {
    console.log(`${idx + 1}: ${l.trim()}`);
  }
});
