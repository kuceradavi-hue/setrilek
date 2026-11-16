const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function main() {
  const buf = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(buf));
  const res = await parser.getText();
  
  [41, 129, 217, 247].forEach(pNum => {
    console.log(`=== PAGE ${pNum} ===`);
    console.log(res.pages[pNum - 1].text);
  });
}
main();
