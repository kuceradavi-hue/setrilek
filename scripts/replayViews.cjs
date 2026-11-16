const fs = require('fs');
const readline = require('readline');

async function replayEdits() {
  const fileStream = fs.createReadStream('C:/Users/misan/.gemini/antigravity/brain/e9d97cad-e954-4cf2-8d05-f85e15756fd8/.system_generated/logs/transcript_full.jsonl');
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let lineIdx = 0;
  let fileContent = fs.readFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', 'utf8');

  for await (const line of rl) {
    lineIdx++;
    if (lineIdx <= 86) continue;
    if (line.includes('Views.tsx') && line.includes('edit_file')) {
      try {
        const obj = JSON.parse(line);
        if (obj.tool_calls) {
          for (const tc of obj.tool_calls) {
            if (tc.name === 'edit_file' && tc.args?.Path?.endsWith('Views.tsx')) {
              const { Target, Replacement } = tc.args;
              if (fileContent.includes(Target)) {
                fileContent = fileContent.replace(Target, Replacement);
                console.log(`Applied edit at line ${lineIdx}`);
              } else {
                console.log(`Failed to match target at line ${lineIdx}: ${Target.slice(0, 40)}...`);
              }
            }
          }
        }
      } catch (e) {}
    }
  }

  fs.writeFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', fileContent, 'utf8');
  console.log('Replay complete, final length:', fileContent.length);
}
replayEdits();
