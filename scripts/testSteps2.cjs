function cleanSteps(text) {
  const postupIdx = text.indexOf('Postup:');
  if (postupIdx === -1) return [];
  let kalorieIdx = text.indexOf('Kalorie:', postupIdx);
  if (kalorieIdx === -1) kalorieIdx = text.indexOf('herohero', postupIdx);
  if (kalorieIdx === -1) kalorieIdx = text.length;

  let raw = text.slice(postupIdx + 7, kalorieIdx);
  // remove herohero and header lines
  raw = raw.split('\n')
    .filter(l => !l.includes('herohero') && !l.includes('HONZA TOBIŠKA'))
    .join('\n');

  // Replace step numbers at end of line or on their own line or inline: e.g. " 1. " or "\n1.\n"
  // Notice in the PDF, steps often have numbers: either "Text. 1. Next text. 2." or "Text\n1.\nNext text\n2."
  // Let's replace any "\t\d+\.?" or " \d+\. " or "\n\d+\.?\n" with a special delimiter "###STEP###"
  let formatted = raw
    .replace(/\t\d+\.?/g, '###STEP###')
    .replace(/(?:\r?\n)\s*\d+\.?\s*(?:\r?\n)/g, '###STEP###\n')
    .replace(/\.\s+(\d+)\.\s+/g, '.###STEP###')
    .replace(/\.\s+(\d+)\.\s*$/gm, '.###STEP###');

  // Split by ###STEP### or by newline if no ###STEP### was matched
  let pieces = formatted.split('###STEP###').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  
  // If pieces <= 1, maybe they are just separated by sentences or newlines
  if (pieces.length <= 1) {
    pieces = raw.split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s.length > 5);
  }

  // Clean trailing/leading numbers like "1." or "3."
  return pieces.map(p => p.replace(/^\d+[\.\)]\s*/, '').replace(/\s*\d+[\.\)]$/, '').trim()).filter(p => p.length > 5);
}

const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function test() {
  const dataBuffer = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(dataBuffer));
  const res = await parser.getText();
  for (const p of [15, 100, 201, 207, 220]) {
    console.log(`=== Page ${p + 1} ===`);
    console.log(cleanSteps(res.pages[p].text));
  }
}
test().catch(console.error);
