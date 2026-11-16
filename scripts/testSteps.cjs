const fs = require('fs');
const { PDFParse } = require('pdf-parse');

async function testStepExtraction() {
  const dataBuffer = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(dataBuffer));
  const res = await parser.getText();

  function extractSteps(text) {
    const postupIdx = text.indexOf('Postup:');
    if (postupIdx === -1) return [];
    let kalorieIdx = text.indexOf('Kalorie:', postupIdx);
    if (kalorieIdx === -1) kalorieIdx = text.indexOf('herohero', postupIdx);
    if (kalorieIdx === -1) kalorieIdx = text.length;

    const postupSection = text.slice(postupIdx + 7, kalorieIdx).trim();
    const lines = postupSection.split('\n').map(l => l.trim()).filter(Boolean);

    const steps = [];
    let currentStepLines = [];

    for (const line of lines) {
      if (line.includes('herohero') || line.includes('HONZA TOBIŠKA')) continue;
      
      // Check if line is just a step number marker like "1.", "2.", "1", "2"
      if (/^\d+\.?$/.test(line)) {
        if (currentStepLines.length > 0) {
          const stepText = currentStepLines.join(' ').replace(/\s+/g, ' ').trim();
          if (stepText.length > 3) steps.push(stepText);
          currentStepLines = [];
        }
        continue;
      }

      // Check if line starts with a number like "1. ", "1) "
      const startMatch = line.match(/^(\d+)[\.\)]\s*(.*)$/);
      if (startMatch) {
        if (currentStepLines.length > 0) {
          const stepText = currentStepLines.join(' ').replace(/\s+/g, ' ').trim();
          if (stepText.length > 3) steps.push(stepText);
          currentStepLines = [];
        }
        currentStepLines.push(startMatch[2]);
        continue;
      }

      currentStepLines.push(line);
    }

    if (currentStepLines.length > 0) {
      const stepText = currentStepLines.join(' ').replace(/\s+/g, ' ').trim();
      if (stepText.length > 3) steps.push(stepText);
    }

    return steps;
  }

  // Test on page 208 (idx 207)
  console.log('Page 208 steps:', extractSteps(res.pages[207].text));
  // Test on a few random pages
  for (const pageIdx of [15, 50, 100, 150, 200, 220]) {
    if (res.pages[pageIdx]) {
      console.log(`\nPage ${pageIdx + 1} steps:`);
      console.log(extractSteps(res.pages[pageIdx].text));
    }
  }
}

testStepExtraction().catch(console.error);
