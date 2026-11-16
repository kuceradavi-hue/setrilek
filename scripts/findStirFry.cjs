const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function searchStir() {
  const buf = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(buf));
  const res = await parser.getText();
  res.pages.forEach((p, idx) => {
    if (p.text.toLowerCase().includes('stir-fry') || p.text.toLowerCase().includes('stir fry')) {
      console.log(`=== PAGE ${idx + 1} ===`);
      console.log(p.text);
    }
  });
}
searchStir();
