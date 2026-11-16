const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function inspectPage() {
  const dataBuffer = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(dataBuffer));
  const res = await parser.getText();
  console.log('--- PAGE 208 RAW TEXT ---');
  console.log(res.pages[207].text);
}
inspectPage().catch(console.error);
