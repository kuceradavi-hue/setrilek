const fs = require('fs');

const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', 'utf8');

const pStart = content.indexOf('export function ProfileView(');
const rStart = content.indexOf('export function RecipesView(');

console.log('ProfileView starts at:', pStart);
console.log('RecipesView starts at:', rStart);

const profileViewCode = content.slice(pStart, rStart);
console.log('ProfileView total length:', profileViewCode.length);
