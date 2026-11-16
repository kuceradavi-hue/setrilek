const fs = require('fs');
const readline = require('readline');

async function findViews() {
  const fileStream = fs.createReadStream('C:/Users/misan/.gemini/antigravity/brain/e9d97cad-e954-4cf2-8d05-f85e15756fd8/.system_generated/logs/transcript_full.jsonl');
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let lastViewsContent = null;

  for await (const line of rl) {
    if (line.includes('Views.tsx') && line.includes('"Content"')) {
      try {
        const obj = JSON.parse(line);
        // Look in tool_calls
        if (obj.tool_calls) {
          for (const tc of obj.tool_calls) {
            if (tc.name === 'write_file' && tc.args && tc.args.Path && tc.args.Path.includes('Views.tsx') && tc.args.Content) {
              lastViewsContent = tc.args.Content;
            }
          }
        }
      } catch (e) {}
    }
  }

  if (lastViewsContent) {
    fs.writeFileSync('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx', lastViewsContent, 'utf8');
    console.log('Restored Views.tsx from transcript, length:', lastViewsContent.length);
  } else {
    console.log('Not found in write_file, searching other places');
  }
}
findViews();
