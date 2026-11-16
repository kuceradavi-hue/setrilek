const fs = require('fs');
const { PDFParse } = require('pdf-parse');

function cleanSteps(text) {
  const postupIdx = text.indexOf('Postup:');
  if (postupIdx === -1) return ['Připravte suroviny podle gramáží, tepelně upravte a dochuťte dle chuti.'];
  let kalorieIdx = text.indexOf('Kalorie:', postupIdx);
  if (kalorieIdx === -1) kalorieIdx = text.indexOf('herohero', postupIdx);
  if (kalorieIdx === -1) kalorieIdx = text.length;

  let raw = text.slice(postupIdx + 7, kalorieIdx);
  // Remove footer strings
  const lines = raw.split('\n')
    .map(l => l.trim())
    .filter(l => !l.includes('herohero') && !l.includes('HONZA TOBIŠKA') && !l.startsWith('--'));

  // Join soft line breaks:
  // In the PDF, lines can end in words, and the next line continues the sentence.
  // A new step is typically indicated by:
  // 1. A line that is just a number (e.g. "1.", "2.") - in some pages numbers are on their own lines before or after
  // 2. An empty line between paragraphs
  // 3. A line starting with "1.", "2." etc.
  
  // Let's first inspect how lines are laid out:
  // If a line is just digits + dot, e.g. "1.", "2.", "3.", or "\t1.", it's a step separator or marker.
  const reconstructed = [];
  let current = '';

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l) {
      if (current) {
        reconstructed.push(current);
        current = '';
      }
      continue;
    }

    // Is this a step number on its own line? e.g. "1." or "2."
    if (/^\d+\.?$/.test(l)) {
      if (current) {
        reconstructed.push(current);
        current = '';
      }
      continue;
    }

    // Does this line start with a step number? e.g. "1. Na pánvi..."
    const startsWithNum = /^\d+[\.\)]\s+/.test(l);
    if (startsWithNum) {
      if (current) {
        reconstructed.push(current);
        current = '';
      }
      current = l.replace(/^\d+[\.\)]\s+/, '').trim();
      continue;
    }

    // If current is empty, start it
    if (!current) {
      current = l;
    } else {
      // Check if current sentence ends with terminal punctuation (. ! ?)
      // AND next line starts with capital letter. BUT even then, in recipes a paragraph can have 2 sentences.
      // However, if the current line did NOT end with punctuation, it is definitely a soft break!
      const endsWithPunct = /[.!?]$/.test(current);
      const nextStartsUpper = /^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/.test(l);

      // If it didn't end with punctuation, it MUST be joined with a space
      if (!endsWithPunct) {
        current += ' ' + l;
      } else {
        // If it ended with punctuation, is it a separate step or continuation of the paragraph?
        // In the PDF, many paragraphs contain 2-3 sentences.
        // If there was no empty line, let's see: does the next line start a new logical step or continuation?
        // E.g. "Po cca 5 minutách odstav z plotny.\n1."
        // If we join sentences unless separated by blank lines or numbers, or if each sentence is a step?
        // Let's see how steps look!
        current += ' ' + l;
      }
    }
  }

  if (current) {
    reconstructed.push(current);
  }

  // Now, split sentences if a reconstructed step is very long, or keep as clean steps
  const steps = [];
  reconstructed.forEach(block => {
    // If block contains multiple sentences, should we keep as a coherent step?
    // Usually each paragraph in the cookbook is 1 step (1-3 sentences).
    const cleaned = block.replace(/\s+/g, ' ').trim();
    if (cleaned.length > 5) {
      steps.push(cleaned);
    }
  });

  return steps.length > 0 ? steps : ['Připravte suroviny podle gramáží a postupujte dle kuchařky.'];
}

async function testAll() {
  const buf = fs.readFileSync('D:/kuchařka/KUCHAŘKA.pdf');
  const parser = new PDFParse(new Uint8Array(buf));
  const res = await parser.getText();

  let brokenCount = 0;
  res.pages.forEach((p, idx) => {
    if (!p.text || !p.text.includes('Postup:')) return;
    const steps = cleanSteps(p.text);
    steps.forEach((s, sIdx) => {
      const first = s[0];
      if (first && first === first.toLowerCase() && first !== first.toUpperCase()) {
        console.log(`Page ${idx + 1} step ${sIdx + 1} starts lowercase: "${s.slice(0, 50)}..."`);
        brokenCount++;
      }
    });
  });

  console.log(`Test finished. Broken steps count: ${brokenCount}`);
}

testAll();
