const fs = require('fs');

const content = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', 'utf8');

const pStart = content.indexOf('export function ProfileView(');
const rStart = content.indexOf('export function RecipesView(');
const pv = content.slice(pStart, rStart);
const retIdx = pv.indexOf('return (');
const pvReturn = pv.slice(retIdx);

const markers = [
  '{/* ÚVODNÍ HERO BANNER OSOBNÍHO PROFILU */}',
  '{/* SEKCE: OBLÍBENÁ JÍDLA A VLASTNÍ RECEPTY */}',
  '{/* Kalorie a presety */}',
  '{/* Počet jídel + Blacklist */}',
  '{/* SPODNÍ AKČNÍ LIŠTA PRO PŘECHOD NA JÍDELNÍČEK */}'
];

markers.forEach(m => {
  console.log(m, 'found at offset:', pvReturn.indexOf(m));
});
