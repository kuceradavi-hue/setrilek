const fs = require('fs');

const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', 'utf8');

const pStart = content.indexOf('export function ProfileView(');
const rStart = content.indexOf('export function RecipesView(');
const pv = content.slice(pStart, rStart);

const retIdx = pv.indexOf('return (');
console.log('Return in ProfileView is at relative offset:', retIdx);
console.log('Snippet around return:');
console.log(pv.slice(retIdx, retIdx + 300));
