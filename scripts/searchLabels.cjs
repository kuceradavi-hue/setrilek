const fs = require('fs');
const path = require('path');

function searchDir(dir) {
  const files = fs.readdirSync(dir);
  for (const f of files) {
    const full = path.join(dir, f);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (f !== 'node_modules' && f !== '.git' && f !== 'dist') searchDir(full);
    } else if (f.endsWith('.ts') || f.endsWith('.tsx')) {
      const content = fs.readFileSync(full, 'utf8');
      const lines = content.split('\n');
      lines.forEach((l, idx) => {
        const lower = l.toLowerCase();
        if (lower.includes('prompt') || lower.includes('bez masa') || lower.includes('vegán') || lower.includes('vegan') || lower.includes('vegetari')) {
          console.log(`${path.relative('C:/Users/misan/.gemini/antigravity/scratch/setrilek', full)}:${idx + 1}: ${l.trim()}`);
        }
      });
    }
  }
}

searchDir('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src');
