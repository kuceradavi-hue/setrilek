const fs = require('fs');

const NUTRITION_DB = {
  kureci_prsa: { kcal: 110, protein: 23, carbs: 0, fat: 1.5 },
  kureci_stehna: { kcal: 180, protein: 18, carbs: 0, fat: 12 },
  kruti_prsa: { kcal: 105, protein: 24, carbs: 0, fat: 1 },
  hovezi_mlete: { kcal: 220, protein: 19, carbs: 0, fat: 16 },
  veprova_panenka: { kcal: 140, protein: 21, carbs: 0, fat: 6 },
  veprova_krkovice: { kcal: 250, protein: 17, carbs: 0, fat: 20 },
  losos: { kcal: 200, protein: 20, carbs: 0, fat: 13 },
  treska: { kcal: 80, protein: 18, carbs: 0, fat: 0.7 },
  krevety: { kcal: 85, protein: 18, carbs: 0, fat: 1 },
  tunak: { kcal: 115, protein: 26, carbs: 0, fat: 1 },
  vejce: { kcal: 140, protein: 12.5, carbs: 0.7, fat: 10 },
  tvaroh: { kcal: 105, protein: 13, carbs: 3.5, fat: 4.5 },
  tvaroh_light: { kcal: 68, protein: 12, carbs: 4, fat: 0.5 },
  skyr: { kcal: 63, protein: 11, carbs: 4, fat: 0.2 },
  cottage: { kcal: 100, protein: 12, carbs: 3, fat: 4.5 },
  eidam: { kcal: 260, protein: 30, carbs: 1, fat: 16 },
  mleko: { kcal: 47, protein: 3.4, carbs: 4.8, fat: 1.5 },
  maslo: { kcal: 740, protein: 0.7, carbs: 0.6, fat: 82 },
  tofu: { kcal: 125, protein: 13, carbs: 2, fat: 7 },
  ryze: { kcal: 350, protein: 7.5, carbs: 78, fat: 0.6 },
  testoviny: { kcal: 355, protein: 12, carbs: 72, fat: 1.5 },
  brambory: { kcal: 77, protein: 2, carbs: 17, fat: 0.1 },
  batata: { kcal: 86, protein: 1.6, carbs: 20, fat: 0.1 },
  vlocky: { kcal: 370, protein: 13, carbs: 62, fat: 7 },
  chleb: { kcal: 240, protein: 8, carbs: 48, fat: 1.5 },
  tortilla: { kcal: 300, protein: 8, carbs: 52, fat: 6 },
  kuskus: { kcal: 360, protein: 12, carbs: 73, fat: 1.5 },
  quinoa: { kcal: 370, protein: 14, carbs: 64, fat: 6 },
  cocka: { kcal: 340, protein: 24, carbs: 54, fat: 1.5 },
  cizrna: { kcal: 130, protein: 8, carbs: 19, fat: 2.5 },
  brokolice: { kcal: 35, protein: 3, carbs: 4, fat: 0.5 },
  paprika: { kcal: 28, protein: 1.2, carbs: 5, fat: 0.3 },
  rajcata: { kcal: 20, protein: 1, carbs: 3.5, fat: 0.2 },
  rajcata_pasirovana: { kcal: 25, protein: 1.3, carbs: 4.5, fat: 0.2 },
  okurka: { kcal: 15, protein: 0.7, carbs: 2.5, fat: 0.1 },
  spenat: { kcal: 23, protein: 2.9, carbs: 1.5, fat: 0.4 },
  cuketa: { kcal: 18, protein: 1.5, carbs: 2.5, fat: 0.3 },
  zampiony: { kcal: 22, protein: 3, carbs: 1, fat: 0.3 },
  cibule: { kcal: 40, protein: 1.2, carbs: 8, fat: 0.1 },
  cesnek: { kcal: 145, protein: 6.4, carbs: 31, fat: 0.5 },
  mrkev: { kcal: 38, protein: 0.9, carbs: 8, fat: 0.2 },
  fazolky: { kcal: 35, protein: 2, carbs: 5, fat: 0.2 },
  koriandr: { kcal: 23, protein: 2, carbs: 3.5, fat: 0.5 },
  banan: { kcal: 90, protein: 1.2, carbs: 22, fat: 0.3 },
  jablko: { kcal: 52, protein: 0.3, carbs: 12, fat: 0.2 },
  boruvky: { kcal: 57, protein: 0.7, carbs: 12, fat: 0.5 },
  avokado: { kcal: 160, protein: 2, carbs: 2, fat: 15 },
  olivovy_olej: { kcal: 884, protein: 0, carbs: 0, fat: 100 },
  arasidove_maslo: { kcal: 600, protein: 25, carbs: 15, fat: 50 },
  vlasske_orechy: { kcal: 650, protein: 15, carbs: 14, fat: 65 },
  med: { kcal: 320, protein: 0.3, carbs: 80, fat: 0 },
  kokosove_mleko: { kcal: 180, protein: 2, carbs: 3, fat: 18 },
  sojova_omacka: { kcal: 60, protein: 8, carbs: 6, fat: 0 },
  pesto: { kcal: 450, protein: 5, carbs: 5, fat: 45 },
};

function getKcal(r) {
  let kcal = 0;
  for (const ing of r.ingredients) {
    const item = NUTRITION_DB[ing.key];
    if (item) kcal += (item.kcal * ing.grams) / 100;
  }
  return Math.round(kcal);
}

const cookbook = JSON.parse(fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/cookbookRecipes.json', 'utf8'));
const low = cookbook.filter(r => getKcal(r) < 100);
console.log('Low kcal cookbook recipes count:', low.length);
low.forEach(r => console.log(r.id, r.name, getKcal(r), r.ingredients));
