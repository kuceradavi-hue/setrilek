const fs = require('fs');

function checkFile(path, name) {
  if (!fs.existsSync(path)) return;
  const content = fs.readFileSync(path, 'utf8');
  if (content.includes('barev.') || content.includes('papriky tří')) {
    console.log(`Matched in ${name}`);
  }
}

checkFile('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/cookbookRecipes.json', 'cookbookRecipes.json');
checkFile('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/userRecipes.ts', 'userRecipes.ts');
checkFile('C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/data/recipes.ts', 'recipes.ts');
