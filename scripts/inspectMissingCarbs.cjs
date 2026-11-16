const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function checkRecipes() {
  const buf = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(buf));
  const res = await parser.getText();
  
  res.pages.forEach((p, idx) => {
    if (p.text.includes('Tacos s trhaným kuřecím') || p.text.includes('stir-fry s rýžovými')) {
      console.log(`=== PAGE ${idx + 1} ===`);
      console.log(p.text);
    }
  });
}
checkRecipes();
