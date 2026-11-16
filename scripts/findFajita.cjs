const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function main() {
  const buf = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(buf));
  const res = await parser.getText();
  res.pages.forEach((p, idx) => {
    if (p.text && p.text.toLowerCase().includes('fajita')) {
      console.log('=== Page ' + (idx + 1) + ' ===');
      console.log(p.text);
    }
  });
}
main();
