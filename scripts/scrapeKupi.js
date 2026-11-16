import { INGREDIENT_LIST } from '../src/data/ingredients.ts';
import { matchIngredient } from '../src/lib/blacklist.ts';
import fs from 'node:fs';
import path from 'node:path';

const CATEGORIES = [
  { url: 'https://www.kupi.cz/slevy/maso-drubez-a-ryby', nutr: 'bílkoviny' },
  { url: 'https://www.kupi.cz/slevy/mlecne-vyrobky-a-vejce', nutr: 'bílkoviny' },
  { url: 'https://www.kupi.cz/slevy/ovoce-a-zelenina', nutr: 'zelenina/ovoce' },
  { url: 'https://www.kupi.cz/slevy/pecivo', nutr: 'sacharidy' },
  { url: 'https://www.kupi.cz/slevy/vareni-a-peceni', nutr: 'sacharidy' },
];

const KNOWN_STORES = ['Lidl', 'Kaufland', 'Albert', 'Penny', 'Billa', 'Tesco', 'Globus'];

export async function scrapeKupi() {
  console.log('🔄 Spouštím scraping čerstvých slev z Kupi.cz s přesným čtením gramáží a balení...');
  const deals = [];
  let idCounter = 1;

  for (const cat of CATEGORIES) {
    try {
      console.log(`📡 Stahuji kategorii: ${cat.url}`);
      const res = await fetch(cat.url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          'Accept-Language': 'cs-CZ,cs;q=0.9',
        },
      });
      if (!res.ok) {
        console.warn(`⚠️ Kategorií ${cat.url} se nepodařilo stáhnout (HTTP ${res.status})`);
        continue;
      }
      const html = await res.text();
      const blocks = html.split('<div class="product_image">');

      for (let i = 1; i < blocks.length; i++) {
        const block = blocks[i];

        // 1. Název produktu (z h2 nebo title)
        const h2Match = block.match(/<h2>([\s\S]*?)<\/h2>/i);
        const h2Text = h2Match ? h2Match[1] : '';

        let name = '';
        const strongMatch = h2Text.match(/<strong>([^<]+)<\/strong>/i);
        if (strongMatch) {
          name = strongMatch[1].trim();
        } else {
          const nameMatch = block.match(/title="([^"]+)"/);
          if (!nameMatch) continue;
          name = nameMatch[1].trim();
        }
        // Dekódování HTML entit (např. &amp; -> &)
        name = name.replace(/&amp;/g, '&').replace(/&quot;/g, '"');

        // 2. Vyhledání řetězce / obchodu
        let store = 'Akce';
        for (const s of KNOWN_STORES) {
          const re = new RegExp(`\\b${s}\\b`, 'i');
          if (re.test(block)) {
            store = s;
            break;
          }
        }

        // 3. Vyhledání akční ceny (primárně z <strong class="discount_price_value">)
        const priceValMatch =
          block.match(/<strong class="discount_price_value"[^>]*>([\s\S]*?)<\/strong>/i) ||
          block.match(/(\d+[\d\s]*([.,]\d{1,2})?)\s*(?:&nbsp;|\s)*Kč/i);
        if (!priceValMatch) continue;
        const rawPriceText = priceValMatch[1].replace(/&nbsp;/g, '').replace(/Kč/gi, '').replace(/\s/g, '').replace(',', '.');
        const price = parseFloat(rawPriceText);
        if (!Number.isFinite(price) || price <= 0 || price > 5000) continue;

        // 4. Původní cena (přeškrtnutá)
        let originalPrice = undefined;
        const origMatch =
          block.match(/původně\s*(\d+[\d\s]*([.,]\d{1,2})?)\s*Kč/i) ||
          block.match(/<span class="[^"]*old_price[^"]*">(\d+[\d\s]*([.,]\d{1,2})?)\s*Kč/i);
        if (origMatch) {
          const orig = parseFloat(origMatch[1].replace(/\s/g, '').replace(',', '.'));
          if (orig > price) originalPrice = orig;
        }

        // 5. SKUTEČNÁ HMOTNOST A BALENÍ Z LETÁKU:
        // Kupi.cz uvádí přesnou gramáž konkrétní akce v <div class="discount_amount">&nbsp;/&nbsp;700 g</div>
        // nebo v atributu data-key="700-g", případně v <h2> za </a>
        const discountAmountMatch = block.match(/<div class="discount_amount"[^>]*>([\s\S]*?)<\/div>/i);
        const discountAmountText = discountAmountMatch
          ? discountAmountMatch[1].replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\//g, ' ').trim()
          : '';

        const dataKeyMatch = block.match(/class="discount_row[^"]*"[^>]*data-key="([^"]+)"/i);
        const dataKeyText = dataKeyMatch ? dataKeyMatch[1].replace(/-/g, ' ') : '';

        const afterLink = h2Text.split(/<\/a>/i)[1] || '';
        const h2UnitText = afterLink.replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\//g, ' ').trim();

        const unitSource = `${discountAmountText} ${dataKeyText} ${h2UnitText} ${name}`.replace(/\s+/g, ' ').trim();

        let packGrams = 1000;
        let unitLabel = '1 kg';

        // Detekce násobných balení (např. 6x 50 g, 4x 100 g)
        const multiGMatch = unitSource.match(/(\d+)\s*[x×]\s*(\d+)\s*g\b/i);
        // Detekce g (např. 700 g, 500 g, 250 g, 140 g, 80 g)
        const gMatch = unitSource.match(/(\d+)\s*g\b/i);
        // Detekce kg (např. 0.5 kg, 0.2 kg, 1.5 kg, 5 kg, 2 kg, 1 kg)
        const kgMatch = unitSource.match(/(\d+([.,]\d+)?)\s*kg\b/i);
        // Detekce ml a l
        const mlMatch = unitSource.match(/(\d+)\s*ml\b/i);
        const lMatch = unitSource.match(/(\d+([.,]\d+)?)\s*l\b/i);
        // Detekce ks
        const ksMatch = unitSource.match(/(\d+)\s*ks\b/i);

        if (multiGMatch) {
          const count = parseInt(multiGMatch[1], 10);
          const gramsEach = parseInt(multiGMatch[2], 10);
          packGrams = count * gramsEach;
          unitLabel = `${count}× ${gramsEach} g (${packGrams} g)`;
        } else if (gMatch) {
          packGrams = parseInt(gMatch[1], 10);
          unitLabel = `${packGrams} g`;
        } else if (kgMatch) {
          const kgVal = parseFloat(kgMatch[1].replace(',', '.'));
          packGrams = Math.round(kgVal * 1000);
          unitLabel = kgVal < 1 ? `${packGrams} g` : `${kgVal} kg`;
        } else if (mlMatch) {
          packGrams = parseInt(mlMatch[1], 10);
          unitLabel = `${packGrams} ml`;
        } else if (lMatch) {
          const lVal = parseFloat(lMatch[1].replace(',', '.'));
          packGrams = Math.round(lVal * 1000);
          unitLabel = `${lVal} l`;
        } else if (ksMatch) {
          const ks = parseInt(ksMatch[1], 10);
          if (/vejce/i.test(name)) {
            packGrams = ks * 60;
          } else if (/okurk/i.test(name)) {
            packGrams = ks * 300;
          } else if (/avokád|avokad/i.test(name)) {
            packGrams = ks * 170;
          } else if (/brokolic|květák|kvetak|salát|salat/i.test(name)) {
            packGrams = ks * 400;
          } else if (/rohlík|rohlik|kaiserka|dalamánek|dalamanek|kobliha|donut|croissant|baget/i.test(name)) {
            packGrams = ks * 60;
          } else {
            packGrams = ks * 150;
          }
          unitLabel = `${ks} ks`;
        }

        // Specifická pravidla pro známé kategorie, pokud Kupi neuvedlo váhu:
        if (unitLabel === '1 kg') {
          if (/hrozn/i.test(name)) {
            packGrams = 500;
            unitLabel = '500 g';
          } else if (/vysočina|salam|poličan/i.test(name) && !gMatch) {
            packGrams = 700;
            unitLabel = '700 g';
          } else if (/tvaroh|máslo|maslo/i.test(name)) {
            packGrams = 250;
            unitLabel = '250 g';
          } else if (/šunka|sunka/i.test(name)) {
            packGrams = 100;
            unitLabel = '100 g';
          } else if (/cottage|tofu/i.test(name)) {
            packGrams = 180;
            unitLabel = '180 g';
          } else if (/skyr/i.test(name)) {
            packGrams = 400;
            unitLabel = '400 g';
          } else if (/jogurt/i.test(name)) {
            packGrams = 150;
            unitLabel = '150 g';
          } else if (/špenát|spenat/i.test(name)) {
            packGrams = 150;
            unitLabel = '150 g';
          }
        }

        // Spárování se surovinami
        const matched = matchIngredient(name);

        deals.push({
          id: `kupi-${idCounter++}`,
          store,
          name,
          ingredientKey: matched?.key,
          price,
          originalPrice,
          packGrams,
          unitLabel,
          nutritionCategory: cat.nutr,
          validUntil: '2026-11-17',
          source: 'seed',
        });
      }
    } catch (err) {
      console.error(`Chyba při scrapingu kategorie ${cat.url}:`, err);
    }
  }

  console.log(`✅ Úspěšně vyextrahováno ${deals.length} položek s reálnými gramážemi z Kupi.cz!`);
  const outPath = path.resolve('src/data/kupiDeals.json');
  fs.writeFileSync(outPath, JSON.stringify(deals, null, 2), 'utf-8');
  console.log(`💾 Uloženo do: ${outPath}`);
  return deals;
}

if (process.argv[1]?.includes('scrapeKupi.js')) {
  scrapeKupi();
}
