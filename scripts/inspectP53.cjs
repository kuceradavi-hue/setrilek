const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function main() {
  const buf = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(buf));
  const res = await parser.getText();
  console.log(res.pages[52].text);
}
main();
