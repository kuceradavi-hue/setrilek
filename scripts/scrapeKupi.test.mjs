import { describe, expect, it } from 'vitest';
import {
  GLOBAL_DEAL_EXCLUSIONS as SCRAPER_GLOBAL_EXCLUSIONS,
  PER_KEY_DEAL_EXCLUSIONS as SCRAPER_PER_KEY_EXCLUSIONS,
  parseOriginalPriceFromBlock,
} from './scrapeKupi.js';
import {
  GLOBAL_DEAL_EXCLUSIONS as APP_GLOBAL_EXCLUSIONS,
  PER_KEY_DEAL_EXCLUSIONS as APP_PER_KEY_EXCLUSIONS,
} from '../src/lib/blacklist.ts';

describe('scrapeKupi.js – parseOriginalPriceFromBlock', () => {
  it('dopočítá původní cenu ze štítku procentuální slevy', () => {
    const html = '<span class="discount_percentage">-35 %</span>';
    expect(parseOriginalPriceFromBlock(html, 65)).toBe(100);
  });

  it('odmítne původní cenu přesahující CI limit 10 000 Kč', () => {
    const htmlPct = '<span class="discount_percentage">-75 %</span>';
    expect(parseOriginalPriceFromBlock(htmlPct, 2600)).toBeUndefined();

    const htmlOrig = '<span class="old_price">12 500 Kč</span>';
    expect(parseOriginalPriceFromBlock(htmlOrig, 4000)).toBeUndefined();
  });

  it('přečte explicitní původní cenu před procentuálním odhadem', () => {
    const html = 'původně 149,90 Kč <span class="discount_percentage">-50 %</span>';
    expect(parseOriginalPriceFromBlock(html, 99.9)).toBe(149.9);
  });

  it('nepodléhá ReDoS při dlouhé řadě číslic bez Kč', () => {
    const hostile = `původně ${'1'.repeat(50)} X`;
    const t0 = performance.now();
    expect(parseOriginalPriceFromBlock(hostile, 50)).toBeUndefined();
    expect(performance.now() - t0).toBeLessThan(50);
  });

  it('vylučovací regexy v scrapeKupi.js jsou 1:1 shodné s src/lib/blacklist.ts', () => {
    expect(SCRAPER_GLOBAL_EXCLUSIONS.source).toBe(APP_GLOBAL_EXCLUSIONS.source);
    const scraperKeys = Object.keys(SCRAPER_PER_KEY_EXCLUSIONS).sort();
    const appKeys = Object.keys(APP_PER_KEY_EXCLUSIONS).sort();
    expect(scraperKeys).toEqual(appKeys);
    for (const key of appKeys) {
      expect(SCRAPER_PER_KEY_EXCLUSIONS[key].source, `Nesoulad regexu pro ${key}`).toBe(
        APP_PER_KEY_EXCLUSIONS[key].source,
      );
    }
  });
});
