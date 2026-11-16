import puppeteer from 'puppeteer-core';
import path from 'path';

const ARTIFACT_DIR = 'C:/Users/misan/.gemini/antigravity/brain/e9d97cad-e954-4cf2-8d05-f85e15756fd8';
const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

async function checkViewport(browser, name, width, height, tabs) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 2 });
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 400));

  for (const tab of tabs) {
    await page.evaluate((label) => {
      const btns = Array.from(document.querySelectorAll('nav button'));
      const target = btns.find((b) => b.textContent && b.textContent.includes(label));
      if (target) target.click();
    }, tab.navMatch);
    await new Promise((r) => setTimeout(r, 450));

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
    }));

    console.log(`[${name}] Tab "${tab.id}": scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth}, overflowX=${metrics.overflowX}`);
    if (metrics.overflowX) {
      throw new Error(`Horizontal overflow detected on ${name} -> ${tab.id}: ${metrics.scrollWidth} > ${metrics.innerWidth}`);
    }

    if (tab.screenshot) {
      const outPath = path.join(ARTIFACT_DIR, tab.screenshot);
      await page.screenshot({ path: outPath });
      console.log(`Saved ${outPath}`);
    }
  }

  await page.close();
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  await checkViewport(browser, 'Mobile 390x844', 390, 844, [
    { id: 'plan', navMatch: 'Jídelníček', screenshot: 'redesign-mobile-plan.png' },
    { id: 'shopping', navMatch: 'Nákup', screenshot: 'redesign-mobile-shopping.png' },
    { id: 'recipes', navMatch: 'Recepty' },
    { id: 'deals', navMatch: 'Letáky', screenshot: 'redesign-mobile-deals.png' },
    { id: 'profile', navMatch: 'Profil' },
  ]);

  await checkViewport(browser, 'Desktop 1280x800', 1280, 800, [
    { id: 'plan', navMatch: 'Jídelníček', screenshot: 'redesign-desktop-plan.png' },
    { id: 'shopping', navMatch: 'Nákup' },
    { id: 'recipes', navMatch: 'Recepty', screenshot: 'redesign-desktop-recipes.png' },
    { id: 'deals', navMatch: 'Letáky' },
    { id: 'profile', navMatch: 'Profil' },
  ]);

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
