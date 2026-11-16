const fs = require('fs');

const rawFile = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/rawUserRecipes.ts', 'utf8');

// Extract array using Function or eval
// Since it's valid JS/TS object literal syntax:
const cleaned = rawFile
  .replace(/^export\s+const\s+RECIPES_DATA\s*:\s*Recipe\[\]\s*=\s*/, '')
  .replace(/;\s*$/, '');

const recipesData = eval(cleaned);
console.log('Parsed recipes count:', recipesData.length);

const INGREDIENT_MAP = [
  { match: ['ovesné vločky'], key: 'vlocky', defaultGrams: 50 },
  { match: ['tvaroh odtučněný', 'tvaroh light'], key: 'tvaroh_light', defaultGrams: 140 },
  { match: ['tvaroh'], key: 'tvaroh', defaultGrams: 150 },
  { match: ['mléko'], key: 'mleko', defaultGrams: 120 },
  { match: ['lesní ovoce', 'borůvky', 'jahody', 'maliny'], key: 'boruvky', defaultGrams: 100 },
  { match: ['med', 'sirup'], key: 'med', defaultGrams: 15 },
  { match: ['vejce'], key: 'vejce', perUnitGrams: 55, defaultGrams: 110 },
  { match: ['špenát'], key: 'spenat', defaultGrams: 50 },
  { match: ['eidam', 'cheddar', 'sýr', 'parmezán', 'mozzarella'], key: 'eidam', defaultGrams: 40 },
  { match: ['chléb', 'žitný chléb', 'pečivo', 'toast'], key: 'chleb', perUnitGrams: 60, defaultGrams: 60 },
  { match: ['olej', 'řepkový olej', 'olivový olej'], key: 'olivovy_olej', defaultGrams: 10 },
  { match: ['cottage'], key: 'cottage', defaultGrams: 100 },
  { match: ['cibulk', 'cibule', 'šalotka'], key: 'cibule', defaultGrams: 40 },
  { match: ['máslo'], key: 'maslo', defaultGrams: 10 },
  { match: ['jablko'], key: 'jablko', perUnitGrams: 120, defaultGrams: 120 },
  { match: ['banán'], key: 'banan', perUnitGrams: 120, defaultGrams: 120 },
  { match: ['skyr', 'řecký jogurt', 'jogurt'], key: 'skyr', defaultGrams: 140 },
  { match: ['ořechy', 'mandle', 'kešu'], key: 'vlasske_orechy', defaultGrams: 20 },
  { match: ['arašídové máslo'], key: 'arasidove_maslo', defaultGrams: 20 },
  { match: ['tortilla', 'tacos', 'taco', 'kukuřičn', 'wrap'], key: 'tortilla', perUnitGrams: 60, defaultGrams: 60 },
  { match: ['kuřecí', 'kuře'], key: 'kureci_prsa', defaultGrams: 150 },
  { match: ['krůtí'], key: 'kruti_prsa', defaultGrams: 150 },
  { match: ['hovězí'], key: 'hovezi_mlete', defaultGrams: 150 },
  { match: ['losos', 'pstruh', 'ryb'], key: 'losos', defaultGrams: 150 },
  { match: ['treska'], key: 'treska', defaultGrams: 150 },
  { match: ['tuňák'], key: 'tunak', defaultGrams: 100 },
  { match: ['brambory', 'brambor', 'gnocchi'], key: 'brambory', defaultGrams: 200 },
  { match: ['batát'], key: 'batata', defaultGrams: 200 },
  { match: ['rýže', 'rýžov'], key: 'ryze', defaultGrams: 70 },
  { match: ['těstoviny', 'špagety', 'penne', 'nudle', 'nudličky'], key: 'testoviny', defaultGrams: 75 },
  { match: ['čočka'], key: 'cocka', defaultGrams: 70 },
  { match: ['cizrna'], key: 'cizrna', defaultGrams: 120 },
  { match: ['tofu'], key: 'tofu', defaultGrams: 125 },
  { match: ['fazolky', 'fazole'], key: 'fazolky', defaultGrams: 100 },
  { match: ['brokolice'], key: 'brokolice', defaultGrams: 150 },
  { match: ['paprika'], key: 'paprika', defaultGrams: 80 },
  { match: ['rajčatový protlak', 'salsa', 'drcená rajčata', 'rajčata v konzervě', 'pasírovaná'], key: 'rajcata_pasirovana', defaultGrams: 80 },
  { match: ['rajčat', 'rajče', 'cherry'], key: 'rajcata', defaultGrams: 80 },
  { match: ['okurka'], key: 'okurka', defaultGrams: 80 },
  { match: ['cuketa'], key: 'cuketa', defaultGrams: 100 },
  { match: ['žampiony', 'houby'], key: 'zampiony', defaultGrams: 80 },
  { match: ['česnek'], key: 'cesnek', defaultGrams: 5 },
  { match: ['mrkev'], key: 'mrkev', defaultGrams: 80 },
  { match: ['sójová omáčka'], key: 'sojova_omacka', defaultGrams: 15 },
  { match: ['kokosové mléko'], key: 'kokosove_mleko', defaultGrams: 100 },
  { match: ['pesto'], key: 'pesto', defaultGrams: 25 },
  { match: ['avokádo'], key: 'avokado', defaultGrams: 50 },
];

const mappedRecipes = [];

for (const r of recipesData) {
  const seasoning = [];
  const ingredients = [];
  const usedKeys = new Set();

  for (const ing of r.ingredients) {
    const lower = ing.name.toLowerCase();
    if (ing.isPantryBasic || /sůl|pepř|skořice|kypřicí|bylink|chilli|citron|kmín/i.test(lower)) {
      seasoning.push(ing.name);
      continue;
    }

    let found = false;
    for (const m of INGREDIENT_MAP) {
      if (m.match.some(term => lower.includes(term))) {
        if (!usedKeys.has(m.key)) {
          let grams = ing.amount;
          if (ing.unit === 'ks' || ing.unit === 'plátek') {
            grams = (m.perUnitGrams || 50) * ing.amount;
          } else if (ing.unit === 'lžíce') {
            grams = ing.amount * 15;
          } else if (ing.unit === 'lžička') {
            grams = ing.amount * 5;
          }
          ingredients.push({ key: m.key, grams: Math.round(grams) });
          usedKeys.add(m.key);
        }
        found = true;
        break;
      }
    }

    if (!found) {
      seasoning.push(`${ing.name} (${ing.amount} ${ing.unit})`);
    }
  }

  mappedRecipes.push({
    id: `custom-fit-${r.id}`,
    name: r.name,
    type: r.type,
    prepMinutes: r.prepTimeMinutes,
    ingredients,
    seasoning: seasoning.length > 0 ? seasoning : ['sůl', 'čerstvě mletý pepř'],
    chefTip: `Oblíbený fitness recept: ${r.tags ? r.tags.join(', ') : 'rychlý a výživný'} (cca ${r.nutrition.calories} kcal, ${r.nutrition.protein}g bílkovin).`,
    steps: r.instructions,
  });
}

console.log('Successfully mapped recipes:', mappedRecipes.length);
console.log('Sample mapped recipe:', JSON.stringify(mappedRecipes[0], null, 2));

fs.writeFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/userCuratedRecipes.json', JSON.stringify(mappedRecipes, null, 2), 'utf8');
