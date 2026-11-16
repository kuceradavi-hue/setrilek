import puppeteer from 'puppeteer-core';
import path from 'path';

const ARTIFACT_DIR = 'C:/Users/misan/.gemini/antigravity/brain/e9d97cad-e954-4cf2-8d05-f85e15756fd8';
const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    defaultViewport: { width: 1320, height: 950, deviceScaleFactor: 2 },
  });

  const page = await browser.newPage();
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 600));

  // 1. Screenshot Profilu
  const profilePath = path.join(ARTIFACT_DIR, 'preview-profile-updated.png');
  await page.screenshot({ path: profilePath });
  console.log('Saved profile screenshot:', profilePath);

  // 2. Přejdeme na "Databáze receptů"
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const recBtn = btns.find((b) => b.textContent && b.textContent.includes('Databáze receptů'));
    if (recBtn) recBtn.click();
  });
  await new Promise((r) => setTimeout(r, 700));

  const dbPath = path.join(ARTIFACT_DIR, 'preview-recipes-db.png');
  await page.screenshot({ path: dbPath });
  console.log('Saved recipes database screenshot:', dbPath);

  // 3. V databázi vyhledáme "fajitas" a rozklikneme recept pro kontrolu kroků
  await page.type('input[placeholder*="Vyhledat recept"]', 'fajitas');
  await new Promise((r) => setTimeout(r, 500));

  // Klikneme na "Postup"
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const postupBtn = btns.find((b) => b.textContent && b.textContent.includes('Postup'));
    if (postupBtn) postupBtn.click();
  });
  await new Promise((r) => setTimeout(r, 600));

  const modalPath = path.join(ARTIFACT_DIR, 'preview-recipe-modal-clean.png');
  await page.screenshot({ path: modalPath });
  console.log('Saved clean recipe modal screenshot:', modalPath);

  // 4. Zavřeme modal a přejdeme na Nákupní seznam
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const closeBtn = btns.find((b) => b.textContent && b.textContent.includes('Zavřít'));
    if (closeBtn) closeBtn.click();
    const navBtns = Array.from(document.querySelectorAll('button'));
    const shopBtn = navBtns.find((b) => b.textContent && b.textContent.includes('Nákupní seznam'));
    if (shopBtn) shopBtn.click();
  });
  await new Promise((r) => setTimeout(r, 700));

  const shopPath = path.join(ARTIFACT_DIR, 'preview-shopping-grouped.png');
  await page.screenshot({ path: shopPath });
  console.log('Saved grouped shopping screenshot:', shopPath);

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
