const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const KEY_MAPPING = [
  { key: 'kureci_prsa', match: ['kuře prso', 'kuřecí prs', 'kuřecí maso', 'kuře'] },
  { key: 'kureci_stehna', match: ['kuře stehno', 'kuřecí stehn'] },
  { key: 'kruti_prsa', match: ['krůtí', 'krůta', 'krůtí maso', 'krůtí šunka', 'šunka'] },
  { key: 'hovezi_mlete', match: ['hovězí mleté', 'mleté maso', 'hovězí kýta', 'hovězí steak', 'hovězí flank', 'hovězí'] },
  { key: 'veprova_panenka', match: ['vepřová panenka', 'panenka'] },
  { key: 'veprova_krkovice', match: ['vepřov', 'krkovice', 'pancetta', 'slanina'] },
  { key: 'losos', match: ['losos'] },
  { key: 'treska', match: ['treska'] },
  { key: 'krevety', match: ['krevety', 'krevet'] },
  { key: 'tunak', match: ['tuňák'] },
  { key: 'vejce', match: ['vejce', 'vajíčk'] },
  { key: 'tvaroh', match: ['tvaroh'] },
  { key: 'skyr', match: ['skyr', 'řecký jogurt', 'jogurt'] },
  { key: 'cottage', match: ['cottage'] },
  { key: 'eidam', match: ['eidam', 'sýr', 'cheddar', 'chedar', 'mozzarella', 'parmezán', 'feta', 'ricotta', 'halloumi', 'burrata'] },
  { key: 'mleko', match: ['mléko', 'rostlinný nápoj'] },
  { key: 'maslo', match: ['máslo', 'ghee'] },
  { key: 'tofu', match: ['tofu', 'tempeh'] },
  { key: 'chleb', match: ['chléb', 'chleba', 'toast', 'pečivo', 'bageta', 'pita', 'bulka', 'bulky', 'houska', 'housky'] },
  { key: 'tortilla', match: ['tortilla', 'wrap', 'listové těsto', 'listového těsta', 'těsto', 'tacos', 'taco', 'kukuřičn'] },
  { key: 'brambory', match: ['brambory', 'brambor', 'noky', 'gnocchi'] },
  { key: 'batata', match: ['batát', 'batáty'] },
  { key: 'ryze', match: ['rýže', 'rýžov'] },
  { key: 'testoviny', match: ['těstoviny', 'špagety', 'penne', 'nudle', 'nudličky'] },
  { key: 'vlocky', match: ['vločky', 'mouka', 'granola', 'müsli', 'musli', 'kaše'] },
  { key: 'kuskus', match: ['kuskus', 'bulgur', 'jáhly', 'pohanka'] },
  { key: 'quinoa', match: ['quinoa'] },
  { key: 'cocka', match: ['čočka'] },
  { key: 'cizrna', match: ['cizrna'] },
  { key: 'brokolice', match: ['brokolice'] },
  { key: 'paprika', match: ['paprika'] },
  { key: 'rajcata', match: ['rajčat', 'rajče', 'cherry'] },
  { key: 'rajcata_pasirovana', match: ['pyré z červených rajčat', 'protlak', 'pasírovaná', 'drcená rajčata'] },
  { key: 'okurka', match: ['okurka', 'okurky'] },
  { key: 'spenat', match: ['špenát'] },
  { key: 'cuketa', match: ['cuketa', 'cukety'] },
  { key: 'zampiony', match: ['žampion', 'houby'] },
  { key: 'cibule', match: ['cibule', 'cibulka'] },
  { key: 'cesnek', match: ['česnek'] },
  { key: 'mrkev', match: ['mrkev'] },
  { key: 'fazolky', match: ['fazolové lusky', 'fazolky', 'fazole'] },
  { key: 'banan', match: ['banán'] },
  { key: 'jablko', match: ['jablko', 'jablka'] },
  { key: 'boruvky', match: ['borůvk', 'maliny', 'jahody', 'lesní ovoce', 'ovoce'] },
  { key: 'avokado', match: ['avokádo'] },
  { key: 'olivovy_olej', match: ['olivový olej', 'olej'] },
  { key: 'arasidove_maslo', match: ['arašídové máslo', 'ořechové máslo'] },
  { key: 'vlasske_orechy', match: ['ořech', 'semínk', 'mandl', 'makadam', 'pistáci', 'kešu'] },
  { key: 'med', match: ['med', 'sirup', 'javorový sirup'] },
  { key: 'kokosove_mleko', match: ['kokosové mléko'] },
  { key: 'sojova_omacka', match: ['sójová omáčka', 'sojovka'] },
  { key: 'pesto', match: ['pesto'] },
];

function cleanSteps(text) {
  const postupIdx = text.indexOf('Postup:');
  if (postupIdx === -1) return ['Připravte suroviny podle gramáží, tepelně upravte a dochuťte dle chuti.'];
  let kalorieIdx = text.indexOf('Kalorie:', postupIdx);
  if (kalorieIdx === -1) kalorieIdx = text.indexOf('herohero', postupIdx);
  if (kalorieIdx === -1) kalorieIdx = text.length;

  let raw = text.slice(postupIdx + 7, kalorieIdx);
  // Odstranění tabulátorových čísel kroků
  raw = raw.replace(/\t\d+[\.\)]?/g, '\n');
  const lines = raw.split('\n')
    .map(l => l.trim())
    .filter(l => !l.includes('herohero') && !l.includes('HONZA TOBIŠKA') && !l.startsWith('--'));

  const reconstructed = [];
  let current = '';

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l) {
      if (current) {
        reconstructed.push(current);
        current = '';
      }
      continue;
    }

    if (/^\d+\.?$/.test(l)) {
      if (current) {
        reconstructed.push(current);
        current = '';
      }
      continue;
    }

    const startsWithNum = /^\d+[\.\)]\s+/.test(l);
    if (startsWithNum) {
      if (current) {
        reconstructed.push(current);
        current = '';
      }
      current = l.replace(/^\d+[\.\)]\s+/, '').trim();
      continue;
    }

    if (!current) {
      current = l;
    } else {
      const endsWithPunct = /[.!?]$/.test(current);
      if (!endsWithPunct) {
        current += ' ' + l;
      } else {
        current += ' ' + l;
      }
    }
  }
  if (current) reconstructed.push(current);

  const steps = [];
  reconstructed.forEach(block => {
    const cleaned = block
      .replace(/\s+/g, ' ')
      .replace(/\s*\d+[\.\)]\s*$/, '')
      .trim();
    if (cleaned.length > 5) {
      steps.push(cleaned);
    }
  });

  return steps.length > 0 ? steps : ['Připravte suroviny podle gramáží a postupujte dle kuchařky.'];
}

async function generateCookbookRecipes() {
  const dataBuffer = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(dataBuffer));
  const res = await parser.getText();
  
  const recipes = [];
  const seenTitles = new Set();

  res.pages.forEach((p, idx) => {
    const pageNum = idx + 1;
    const text = p.text;
    if (!text || text.length < 80) return;
    if (!text.includes('Kalorie:') && !text.includes('Postup:')) return;

    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const clean = lines.filter(l => !l.includes('herohero') && !l.includes('HONZA TOBIŠKA') && !l.startsWith('--'));
    if (clean.length < 3) return;

    let title = clean[0];
    if (title.length < 3 && clean[1]) title = clean[1];
    if (clean[1] && (title.endsWith(' a') || title.endsWith(' ve') || title.endsWith(' se') || title.endsWith(' s'))) {
      title = title + ' ' + clean[1];
    }
    title = title.replace(/^[\d\.\s]+/, '').trim();
    if (seenTitles.has(title.toLowerCase())) return;
    seenTitles.add(title.toLowerCase());

    let type = 'main';
    if (pageNum <= 90) type = 'breakfast';
    else if (pageNum <= 190) type = 'snack';

    let portions = 1;
    const portionMatch = text.match(/(?:Na|Recept na|Rozpis na)\s+(\d+)\s+porc/i);
    if (portionMatch) portions = parseInt(portionMatch[1], 10) || 1;

    const steps = cleanSteps(text);

    const ingredients = [];
    const usedKeys = new Set();
    
    lines.forEach(line => {
      const lower = line.toLowerCase();
      if (line.startsWith('Postup:')) return;
      
      for (const map of KEY_MAPPING) {
        if (map.match.some(m => lower.includes(m))) {
          if (usedKeys.has(map.key)) break;
          let grams = 0;
          const gMatch = lower.match(/(\d+)\s*g\b/);
          const mlMatch = lower.match(/(\d+)\s*ml\b/);
          const ksMatch = lower.match(/(\d+)\s*(ks|vejce)\b/);
          const leadingNumMatch = lower.match(/^(\d+)\s+/);
          if (gMatch) grams = parseInt(gMatch[1], 10);
          else if (mlMatch) grams = parseInt(mlMatch[1], 10);
          else if (ksMatch) grams = parseInt(ksMatch[1], 10) * 55;
          else if (/(\d+)\s*pl\b/.test(lower)) grams = 15;
          else if (/(\d+)\s*čl\b/.test(lower)) grams = 5;
          else if (leadingNumMatch) {
            const count = parseInt(leadingNumMatch[1], 10);
            if (map.key === 'tortilla') grams = count * 20;
            else if (map.key === 'chleb') grams = count * 50;
            else if (map.key === 'vejce') grams = count * 55;
            else grams = count * 30;
          }

          if (grams > 0) {
            let singleGrams = Math.round(grams / portions);
            // Kulinářské stropy pro 1 porci
            if (map.key === 'brambory') singleGrams = Math.min(singleGrams, 220);
            if (map.key === 'batata') singleGrams = Math.min(singleGrams, 200);
            if (
              map.key.includes('maso') ||
              map.key.includes('kureci') ||
              map.key.includes('kruti') ||
              map.key.includes('hovezi') ||
              map.key.includes('veprova') ||
              map.key.includes('losos') ||
              map.key.includes('treska')
            ) {
              singleGrams = Math.min(singleGrams, 160);
            }
            if (map.key === 'ryze' || map.key === 'testoviny' || map.key === 'kuskus') {
              singleGrams = Math.min(singleGrams, 80);
            }
            if (singleGrams >= 5) {
              ingredients.push({ key: map.key, grams: singleGrams });
              usedKeys.add(map.key);
            }
          }
          break;
        }
      }
    });

    if (ingredients.length >= 2) {
      const id = 'kucharka-p' + pageNum;
      const rec = {
        id,
        name: title,
        type,
        prepMinutes: type === 'breakfast' ? 15 : type === 'snack' ? 10 : 25,
        ingredients,
        seasoning: ['sůl', 'čerstvě mletý pepř', 'bylinky dle chuti'],
        chefTip: 'Recept z Kuchařky – automaticky optimalizováno a přepočteno na 1 porci pro plánovač a slevy.',
        steps: steps.slice(0, 8),
      };
      recipes.push(rec);
    }
  });

  console.log('Valid recipes generated:', recipes.length);
  fs.writeFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/cookbookRecipes.json', JSON.stringify(recipes, null, 2), 'utf-8');
  console.log('Saved to src/data/cookbookRecipes.json');
}

generateCookbookRecipes().catch(console.error);
