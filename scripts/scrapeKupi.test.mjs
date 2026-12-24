import { describe, expect, it } from 'vitest';
import { parseOriginalPriceFromBlock } from './scrapeKupi.js';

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
});
