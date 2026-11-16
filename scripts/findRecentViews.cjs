const fs = require('fs');
const readline = require('readline');

async function findRecent() {
  const fileStream = fs.createReadStream('C:/Users/misan/.gemini/antigravity/brain/e9d97cad-e954-4cf2-8d05-f85e15756fd8/.system_generated/logs/transcript_full.jsonl');
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  const snapshots = [];
  let lineIdx = 0;

  for await (const line of rl) {
    lineIdx++;
    if (line.includes('Views.tsx')) {
      try {
        const obj = JSON.parse(line);
        if (obj.tool_calls) {
          for (const tc of obj.tool_calls) {
            if (tc.name === 'write_file' && tc.args?.Path?.endsWith('Views.tsx') && tc.args?.Content) {
              snapshots.push({ lineIdx, len: tc.args.Content.length, content: tc.args.Content });
            }
          }
        }
      } catch (e) {}
    }
  }

  console.log('Total snapshots:', snapshots.length);
  snapshots.forEach((s, idx) => console.log(`#${idx}: line ${s.lineIdx}, len ${s.len}`));
  if (snapshots.length > 0) {
    const latest = snapshots[snapshots.length - 1];
    fs.writeFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', latest.content, 'utf8');
    console.log('Restored latest snapshot, length:', latest.len);
  }
}
findRecent();
