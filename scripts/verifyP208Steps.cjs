const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function checkP208() {
  const buf = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(buf));
  const res = await parser.getText();
  const p208 = res.pages[207];
  
  // Clean steps implementation from testNewSteps
  const postupIdx = p208.text.indexOf('Postup:');
  let kalorieIdx = p208.text.indexOf('Kalorie:', postupIdx);
  if (kalorieIdx === -1) kalorieIdx = p208.text.indexOf('herohero', postupIdx);
  if (kalorieIdx === -1) kalorieIdx = p208.text.length;

  let raw = p208.text.slice(postupIdx + 7, kalorieIdx);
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

  console.log('Page 208 reconstructed steps:');
  reconstructed.forEach((s, idx) => console.log(`${idx + 1}: ${s}`));
}
checkP208();
