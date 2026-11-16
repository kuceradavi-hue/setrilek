const fs = require('fs');
const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', 'utf8');

// Find occurrences of `targets` within ProfileView (between line 720 and 1630)
const lines = content.split('\n').slice(720, 1630);
lines.forEach((l, idx) => {
  if (l.includes('targets')) {
    console.log(`Line ${721 + idx}: ${l.trim()}`);
  }
});
