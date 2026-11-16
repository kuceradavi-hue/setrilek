const fs = require('fs');
const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', 'utf8');

const lines = content.split('\n');
lines.forEach((l, idx) => {
  if (l.includes('adjustMacro') || l.includes('GOAL_PRESETS')) {
    console.log(`Line ${idx + 1}: ${l.trim()}`);
  }
});
