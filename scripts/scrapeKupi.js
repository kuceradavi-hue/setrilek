import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const CATEGORIES = [
  { url: 'https://www.kupi.cz/slevy/maso-drubez-a-ryby', nutr: 'bílkoviny', pages: 2 },
  { url: 'https://www.kupi.cz/slevy/mlecne-vyrobky-a-vejce', nutr: 'bílkoviny', pages: 2 },
  { url: 'https://www.kupi.cz/slevy/ovoce-a-zelenina', nutr: 'zelenina/ovoce', pages: 2 },
  { url: 'https://www.kupi.cz/slevy/pecivo', nutr: 'sacharidy', pages: 1 },
  { url: 'https://www.kupi.cz/slevy/vareni-a-peceni', nutr: 'sacharidy', pages: 2 },
  { url: 'https://www.kupi.cz/slevy/ryze', nutr: 'sacharidy', pages: 1 },
  { url: 'https://www.kupi.cz/slevy/testoviny', nutr: 'sacharidy', pages: 1 },
  { url: 'https://www.kupi.cz/slevy/konzervy', nutr: 'bílkoviny', pages: 1 },
  { url: 'https://www.kupi.cz/slevy/zdrava-vyziva', nutr: 'sacharidy', pages: 1 },
];

const KNOWN_STORES = ['Lidl', 'Kaufland', 'Albert', 'Penny', 'Billa', 'Tesco', 'Globus'];
const MIN_REQUIRED_DEALS = 15;
const MAX_TOTAL_DEALS = 650;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB na kategorii

async function readTextWithLimit(res, maxBytes) {
  const contentLength = Number(res.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error(`Odpověď přesáhla limit ${maxBytes} bajtů (${contentLength} B).`);
  }
  if (!res.body) {
    const text = await res.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new Error(`Odpověď přesáhla limit ${maxBytes} bajtů.`);
    }
    return text;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error(`Odpověď přesáhla limit ${maxBytes} bajtů.`);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

function normalize(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const GLOBAL_DEAL_EXCLUSIONS =
  /(^|[^a-z0-9])(vanock\w*|mazanec|croissant|kolac\w*|susenk\w*|oplatk\w*|cokolad\w*|zmrzlin\w*|pudink\w*|dezert\w*|dort\w*|bucht\w*|tycink\w*|chips\w*|krupk\w*|pomazank\w*|bujon\w*|masox|dresink\w*|tatarsk\w*|majonez\w*|kecup\w*|horcic\w*|polevk\w*|pastik\w*|parek|parky|klobas\w*|salam\w*|vysocin\w*|polican|slanin\w*|skvark\w*|sadl\w*|margarin\w*|flora|rama|hera|perla|praci|avivaz|sampon)(?=$|[^a-z0-9])/;

export const PER_KEY_DEAL_EXCLUSIONS = {
  mleko: /(^|[^a-z0-9])(kondenzovan\w*|salko|pikao|piknik|susen\w*|kokosov\w*|sojov\w*|ovesn\w*|mandlov\w*|ryzov\w*|kakaov\w*|ochucen\w*|acidofiln\w*|kefir\w*)(?=$|[^a-z0-9])/,
  maslo: /(^|[^a-z0-9])(arasidov\w*|mandlov\w*|kakaov\w*|bambuck\w*|pomazankov\w*|peciv\w*|rohlik\w*|chleb\w*|baget\w*|toust\w*)(?=$|[^a-z0-9])/,
  kureci_stehna: /(^|[^a-z0-9])(ctvrtk\w*|s kosti)(?=$|[^a-z0-9])/,
  veprova_kyta: /(^|[^a-z0-9])(divocak\w*|jelen\w*|srnc\w*|danci\w*|jehnec\w*|kruti|kureci|hovezi)(?=$|[^a-z0-9])/,
  chleb: /(^|[^a-z0-9])(chlebicek|chlebicky|strouhank\w*|knedlik\w*|krekry|suchar\w*)(?=$|[^a-z0-9])/,
  ryze: /(^|[^a-z0-9])(chlebick\w*|kase|mlek\w*|napoj\w*|nudl\w*|mouk\w*|sirup\w*|ocet)(?=$|[^a-z0-9])/,
  vejce: /(^|[^a-z0-9])(kinder|velikonocn\w*|liker\w*|testovin\w*)(?=$|[^a-z0-9])/,
  brambory: /(^|[^a-z0-9])(knedlik\w*|hranolk\w*|kroket\w*|lupink\w*|kase|salat|plack\w*|bramborak\w*)(?=$|[^a-z0-9])/,
  testoviny: /(^|[^a-z0-9])(salat|omack\w*|lasagn\w*|vajecn\w*|polevk\w*)(?=$|[^a-z0-9])/,
  celozrnne_testoviny: /(^|[^a-z0-9])(salat|omack\w*|lasagn\w*|vajecn\w*|polevk\w*)(?=$|[^a-z0-9])/,
  okurka: /(^|[^a-z0-9])(znojmia|sterilovan\w*|nakladan\w*|kysel\w*|lahudkov\w*|cornichon\w*)(?=$|[^a-z0-9])/,
  jablko: /(^|[^a-z0-9])(granatov\w*|dzus\w*|most\w*|pyre|presnidavk\w*|susen\w*)(?=$|[^a-z0-9])/,
  cibule: /(^|[^a-z0-9])(jarni|lahudkov\w*|smazen\w*|nakladan\w*)(?=$|[^a-z0-9])/,
  tvaroh: /(^|[^a-z0-9])(strudl\w*|knedlik\w*|termix|pribinac\w*|lipanek|tvarohac\w*|ochucen\w*|jahod\w*|vanilk\w*|boruvk\w*)(?=$|[^a-z0-9])/,
  tvaroh_light: /(^|[^a-z0-9])(strudl\w*|knedlik\w*|termix|pribinac\w*|lipanek|tvarohac\w*|ochucen\w*|jahod\w*|vanilk\w*|boruvk\w*)(?=$|[^a-z0-9])/,
  skyr: /(^|[^a-z0-9])(jahod\w*|boruvk\w*|malin\w*|vanilk\w*|broskev|mango|ochucen\w*|ovocn\w*|napoj\w*|drink\w*)(?=$|[^a-z0-9])/,
  sunka: /(^|[^a-z0-9])(pizza|baget\w*|sendvic\w*|toust\w*)(?=$|[^a-z0-9])/,
};

/**
 * Načte synonymní slovník přímo z src/data/nutritionDb.ts,
 * aby scraper fungoval čistě pod `node scripts/scrapeKupi.js` bez TS loaderu.
 */
function loadIngredientMatcher() {
  const dbPath = path.join(ROOT_DIR, 'src/data/nutritionDb.ts');
  const src = fs.readFileSync(dbPath, 'utf-8');
  const entries = [];
  const itemRe = /item\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,[\s\S]*?,\s*\[([^\]]*)\]\s*,\s*\[([^\]]*)\]/g;

  for (const m of src.matchAll(itemRe)) {
    const key = m[1];
    const name = m[2];
    const extraSyns = [...m[4].matchAll(/'([^']+)'/g)].map((s) => s[1]);
    entries.push({
      key,
      name,
      synonyms: [name, ...extraSyns]
        .map(normalize)
        .filter(Boolean)
        .map((text) => ({
          text,
          re: new RegExp(`(^|[^a-z0-9])${escapeRegExp(text)}(?=$|[^a-z0-9])`),
        })),
    });
  }

  return (rawName) => {
    const n = normalize(rawName);
    if (!n || GLOBAL_DEAL_EXCLUSIONS.test(n)) return undefined;
    let best;
    for (const ing of entries) {
      const excl = PER_KEY_DEAL_EXCLUSIONS[ing.key];
      if (excl?.test(n)) continue;
      for (const s of ing.synonyms) {
        if (s.re.test(n) && (!best || s.text.length > best.len)) {
          best = { ing, len: s.text.length };
        }
      }
    }
    return best?.ing;
  };
}

function classifyNutritionCategory(name, fallbackCat) {
  if (/(olej|máslo|maslo|sádlo|sadlo|margarín|margarin|ořech|orech|avokád|avokad|majonéz|majonez|smetana)/i.test(name)) {
    return 'tuky';
  }
  if (/(kondenzované|kondenzovane|salko|cukr|med\b|džem|dzem|mouka|rýž|ryz|těstovin|testovin|chléb|chleb|pečiv|peciv|rohlík|rohlik|vločk|vlock)/i.test(name)) {
    return 'sacharidy';
  }
  if (/(kuřec|kurec|krůt|krut|hověz|hovez|vepř|vepr|šunk|sunk|salám|salam|losos|tresk|tuňák|tunak|ryb|krevet|vejc|tvaroh|skyr|cottage|eidam|sýr|syr|tofu|jogurt|mléko|mleko|kefír|kefir)/i.test(name)) {
    return 'bílkoviny';
  }
  if (/(jablk|banán|banan|hrozn|borůvk|boruvk|jahod|rajč|rajc|okurk|paprik|brokolic|květák|kvetak|špenát|spenat|cuket|mrkev|cibul|česnek|cesnek|salát|salat|zelenin|ovoc)/i.test(name)) {
    return 'zelenina/ovoce';
  }
  return fallbackCat;
}

function formatCzechNum(val) {
  return String(val).replace('.', ',');
}

export function parseOriginalPriceFromBlock(block, price) {
  const origMatch =
    block.match(/původně\s*(\d+(?:\s+\d+)*(?:[.,]\d{1,2})?)\s*Kč/i) ||
    block.match(/<span class="[^"]*old_price[^"]*">(\d+(?:\s+\d+)*(?:[.,]\d{1,2})?)\s*Kč/i);
  if (origMatch) {
    const orig = parseFloat(origMatch[1].replace(/\s/g, '').replace(',', '.'));
    if (Number.isFinite(orig) && orig > price && orig <= 10000) return orig;
    return undefined;
  }
  const pctMatch = block.match(/class="[^"]*discount_percentage[^"]*"[^>]*>[\s\S]*?-\s*(\d{1,2})\s*%/i);
  if (pctMatch) {
    const pct = parseInt(pctMatch[1], 10);
    if (pct >= 5 && pct <= 75) {
      const computed = Math.round((price / (1 - pct / 100)) * 10) / 10;
      if (Number.isFinite(computed) && computed > price && computed <= 10000) return computed;
    }
  }
  return undefined;
}

function toIsoDate(offsetDays = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export async function scrapeKupi() {
  console.log('Spouštím stahování aktuálních slev z Kupi.cz…');
  const matchIngredient = loadIngredientMatcher();
  const updatedAt = toIsoDate(0);
  const validUntil = toIsoDate(6);
  const deals = [];
  let idCounter = 1;
  let failedCategories = 0;

  const targets = [];
  for (const cat of CATEGORIES) {
    const pageCount = cat.pages ?? 1;
    for (let p = 1; p <= pageCount; p++) {
      targets.push({
        url: p === 1 ? cat.url : `${cat.url}?page=${p}`,
        nutr: cat.nutr,
      });
    }
  }

  const seenKeys = new Set();

  for (const cat of targets) {
    if (deals.length >= MAX_TOTAL_DEALS) break;
    try {
      console.log(`Stahuji kategorii: ${cat.url}`);
      const res = await fetch(cat.url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'cs-CZ,cs;q=0.9',
        },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        failedCategories++;
        console.error(`Kategorii ${cat.url} se nepodařilo stáhnout (HTTP ${res.status})`);
        continue;
      }
      const html = await readTextWithLimit(res, MAX_RESPONSE_BYTES);
      const blocks = html.split('<div class="product_image">');

      for (let i = 1; i < blocks.length; i++) {
        if (deals.length >= MAX_TOTAL_DEALS) break;
        const block = blocks[i];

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
        name = name
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/&#0?39;/g, "'")
          .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 120);
        if (!name || /(bujon|masox)/i.test(name)) continue;

        const afterLink = h2Text.split(/<\/a>/i)[1] || '';
        const h2UnitText = afterLink.replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\//g, ' ').trim();
        const matched = matchIngredient(name);

        // Každý řádek `discount_row` patří jednomu konkrétnímu obchodu a jeho přesné ceně + gramáži
        const rowChunks = block.split(/(?=<div class="discount_row\b)/i);
        const rows = rowChunks.length > 1 ? rowChunks.slice(1) : [block];

        for (const row of rows) {
          if (deals.length >= MAX_TOTAL_DEALS) break;

          let store = '';
          const shopLinkMatch = row.match(/href="\/letaky\/([^"?/]+)"/i);
          const shopHint = shopLinkMatch ? shopLinkMatch[1] : '';
          for (const s of KNOWN_STORES) {
            if (
              (shopHint && shopHint.toLowerCase().includes(s.toLowerCase())) ||
              new RegExp(`\\b${s}\\b`, 'i').test(row)
            ) {
              store = s;
              break;
            }
          }
          if (!store) continue;

          const priceValMatch =
            row.match(/<strong class="discount_price_value"[^>]*>([\s\S]*?)<\/strong>/i) ||
            row.match(/(\d+(?:\s+\d+)*(?:[.,]\d{1,2})?)\s*(?:&nbsp;|\s)*Kč/i);
          if (!priceValMatch) continue;
          const rawPriceText = priceValMatch[1]
            .replace(/&nbsp;/g, '')
            .replace(/Kč/gi, '')
            .replace(/\s/g, '')
            .replace(',', '.');
          const price = parseFloat(rawPriceText);
          if (!Number.isFinite(price) || price <= 0 || price > 5000) continue;

          const originalPrice = parseOriginalPriceFromBlock(row, price);

          const discountAmountMatch = row.match(/<div class="discount_amount"[^>]*>([\s\S]*?)<\/div>/i);
          const discountAmountText = discountAmountMatch
            ? discountAmountMatch[1].replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\//g, ' ').trim()
            : '';

          const dataKeyMatch = row.match(/class="discount_row[^"]*"[^>]*data-key="([^"]+)"/i);
          const dataKeyText = dataKeyMatch ? dataKeyMatch[1].replace(/-/g, ' ') : '';

          const unitSource = `${discountAmountText} ${dataKeyText} ${h2UnitText} ${name}`.replace(/\s+/g, ' ').trim();

          let packGrams = 1000;
          let unitLabel = '1 kg';

          const multiGMatch = unitSource.match(/(\d+)\s*[x×]\s*(\d+)\s*g\b/i);
          const gMatch = unitSource.match(/(\d+)\s*g\b/i);
          const kgMatch = unitSource.match(/(\d+([.,]\d+)?)\s*kg\b/i);
          const mlMatch = unitSource.match(/(\d+)\s*ml\b/i);
          const lMatch = unitSource.match(/(\d+([.,]\d+)?)\s*l\b/i);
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
            unitLabel = kgVal < 1 ? `${packGrams} g` : `${formatCzechNum(kgVal)} kg`;
          } else if (mlMatch) {
            packGrams = parseInt(mlMatch[1], 10);
            unitLabel = `${packGrams} ml`;
          } else if (lMatch) {
            const lVal = parseFloat(lMatch[1].replace(',', '.'));
            packGrams = Math.round(lVal * 1000);
            unitLabel = `${formatCzechNum(lVal)} l`;
          } else if (ksMatch) {
            const ks = parseInt(ksMatch[1], 10);
            if (/vejce/i.test(name)) packGrams = ks * 60;
            else if (/česnek|cesnek/i.test(name)) packGrams = ks * 50;
            else if (/okurk/i.test(name)) packGrams = ks * 300;
            else if (/avokád|avokad/i.test(name)) packGrams = ks * 170;
            else if (/brokolic|květák|kvetak|salát|salat/i.test(name)) packGrams = ks * 400;
            else if (/svazek|pažitk|pazitk|petržel|petrzel|koriandr|jarní cibul|jarni cibul/i.test(unitSource)) packGrams = ks * 100;
            else if (/rohlík|rohlik|kaiserka|dalamánek|dalamanek|kobliha|donut|croissant|baget/i.test(name)) packGrams = ks * 60;
            else packGrams = ks * 150;
            unitLabel = `${ks} ks`;
          } else if (/svazek/i.test(unitSource)) {
            packGrams = 100;
            unitLabel = '1 svazek';
          }

          if (unitLabel === '1 kg') {
            if (/hrozn/i.test(name)) { packGrams = 500; unitLabel = '500 g'; }
            else if (/vysočina|salam|poličan/i.test(name) && !gMatch) { packGrams = 700; unitLabel = '700 g'; }
            else if (/tvaroh|máslo|maslo/i.test(name)) { packGrams = 250; unitLabel = '250 g'; }
            else if (/šunka|sunka/i.test(name)) { packGrams = 100; unitLabel = '100 g'; }
            else if (/cottage|tofu/i.test(name)) { packGrams = 180; unitLabel = '180 g'; }
            else if (/skyr/i.test(name)) { packGrams = 400; unitLabel = '400 g'; }
            else if (/jogurt/i.test(name)) { packGrams = 150; unitLabel = '150 g'; }
            else if (/špenát|spenat/i.test(name)) { packGrams = 150; unitLabel = '150 g'; }
          }

          packGrams = Number.isFinite(packGrams) ? Math.min(25000, Math.max(1, Math.round(packGrams))) : 1000;
          unitLabel = String(unitLabel || '1 kg')
            .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 40);

          const dedupKey = `${store}:${name.toLowerCase()}:${packGrams}:${price}`;
          if (seenKeys.has(dedupKey)) continue;
          seenKeys.add(dedupKey);

          deals.push({
            id: `kupi-${idCounter++}`,
            store,
            name,
            ingredientKey: matched?.key,
            price,
            originalPrice,
            packGrams,
            unitLabel,
            nutritionCategory: classifyNutritionCategory(name, cat.nutr),
            validUntil,
            updatedAt,
            source: 'seed',
          });
        }
      }
    } catch (err) {
      failedCategories++;
      console.error(`Chyba při stahování kategorie ${cat.url}:`, err);
    }
  }

  if (failedCategories === targets.length || deals.length < MIN_REQUIRED_DEALS) {
    console.error(
      `Bezpečnostní pojistka: staženo jen ${deals.length} položek (minimum ${MIN_REQUIRED_DEALS}, selhalo ${failedCategories}/${targets.length} kategorií). Stávající src/data/kupiDeals.json nebylo přepsáno.`,
    );
    process.exit(1);
  }

  const outPath = path.join(ROOT_DIR, 'src/data/kupiDeals.json');
  fs.writeFileSync(outPath, `${JSON.stringify(deals, null, 2)}\n`, 'utf-8');
  console.log(`Úspěšně uloženo ${deals.length} aktuálních akcí do ${outPath} (aktualizováno ${updatedAt}).`);
  return deals;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  scrapeKupi().catch((err) => {
    console.error('Fatální chyba scraperu:', err);
    process.exit(1);
  });
}
