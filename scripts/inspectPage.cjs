const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function inspect() {
  const buf = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const p = new PDFParse(new Uint8Array(buf));
  const res = await p.getText();
  console.log('=== PAGE 201 (idx 200) ===');
  console.log(res.pages[200].text);
}
inspect().catch(console.error);
