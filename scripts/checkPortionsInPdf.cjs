const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function run() {
  const buf = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const p = new PDFParse(new Uint8Array(buf));
  const res = await p.getText();
  const formats = new Set();
  res.pages.forEach((page, idx) => {
    const lines = page.text.split('\n');
    for (const l of lines) {
      if (/porc/i.test(l)) {
        formats.add(l.trim());
      }
    }
  });
  console.log('Portion lines found:', Array.from(formats).slice(0, 40));
}

run().catch(console.error);
