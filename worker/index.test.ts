import { describe, expect, it } from 'vitest';
import worker, { getPragueDate, sanitizeField, verifySecretToken, type Env } from './index';
import { renderStatsDashboardHtml } from './statsHtml';

function createFakeEnv(token = 'super-secret-token-123456') {
  const executed: { sql: string; params: unknown[] }[] = [];
  const fakeDb = {
    prepare(sql: string) {
      return {
        bind(...params: unknown[]) {
          return { sql, params };
        },
      };
    },
    async batch(stmts: { sql: string; params?: unknown[] }[]) {
      for (const s of stmts) executed.push({ sql: s.sql, params: s.params ?? [] });
      return stmts.map(() => ({ results: [], success: true }));
    },
  } as unknown as D1Database;

  const env: Env = {
    ASSETS: { fetch: async () => new Response('asset-ok') } as unknown as Fetcher,
    STATS_DB: fakeDb,
    STATS_TOKEN: token,
  };
  return { env, executed };
}

function createFakeCtx() {
  const promises: Promise<unknown>[] = [];
  const ctx = {
    waitUntil(p: Promise<unknown>) {
      promises.push(p);
    },
  } as unknown as ExecutionContext;
  return { ctx, flush: () => Promise.all(promises) };
}

describe('worker analytics', () => {
  it('ověřuje tajný token bezpečně a odmítá prázdné nebo krátké tokeny', async () => {
    expect(await verifySecretToken('my-secret-token-1234', 'my-secret-token-1234')).toBe(true);
    expect(await verifySecretToken('wrong-token-12345678', 'my-secret-token-1234')).toBe(false);
    expect(await verifySecretToken(null, 'my-secret-token-1234')).toBe(false);
    expect(await verifySecretToken('short', 'short')).toBe(false);
  });

  it('počítá datum v časovém pásmu Europe/Prague a sanitizuje pole', () => {
    // 23:30 UTC v zimě = 00:30 dalšího dne v Praze
    expect(getPragueDate(new Date('2026-12-08T23:30:00Z'))).toBe('2026-12-09');
    expect(sanitizeField('  Instagram / Reels <script>  ', 40)).toBe('instagram-/-reels-script');
  });

  it('POST /api/e zapíše validní událost do D1 a odmítne neplatné vstupy, cizí origin i boty', async () => {
    const { env, executed } = createFakeEnv();
    const { ctx, flush } = createFakeCtx();

    // Chybějící Origin -> 403
    const noOrigin = await worker.fetch(
      new Request('https://setrilek.test/api/e', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 Chrome/126' },
        body: JSON.stringify({ event: 'app_visit' }),
      }),
      env,
      ctx,
    );
    expect(noOrigin.status).toBe(403);

    // Neznámá událost -> 400
    const badEvent = await worker.fetch(
      new Request('https://setrilek.test/api/e', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://setrilek.test',
          'User-Agent': 'Mozilla/5.0 Chrome/126',
        },
        body: JSON.stringify({ event: 'evil_event' }),
      }),
      env,
      ctx,
    );
    expect(badEvent.status).toBe(400);

    // Cross-site požadavek -> 403
    const crossSite = await worker.fetch(
      new Request('https://setrilek.test/api/e', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil.example',
          'Sec-Fetch-Site': 'cross-site',
        },
        body: JSON.stringify({ event: 'app_visit' }),
      }),
      env,
      ctx,
    );
    expect(crossSite.status).toBe(403);

    // Bot -> 204 ale nic nezapíše do D1
    const botRes = await worker.fetch(
      new Request('https://setrilek.test/api/e', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://setrilek.test',
          'User-Agent': 'Googlebot/2.1',
        },
        body: JSON.stringify({ event: 'app_visit' }),
      }),
      env,
      ctx,
    );
    expect(botRes.status).toBe(204);
    await flush();
    expect(executed).toHaveLength(0);

    // Validní událost -> 204 a 2 D1 příkazy (visitor + event)
    const okRes = await worker.fetch(
      new Request('https://setrilek.test/api/e', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://setrilek.test',
          'Sec-Fetch-Site': 'same-origin',
          'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile',
          'cf-connecting-ip': '203.0.113.10',
        },
        body: JSON.stringify({ event: 'single_store_selected', detail: 'Tesco', source: 'tiktok' }),
      }),
      env,
      ctx,
    );
    expect(okRes.status).toBe(204);
    await flush();
    expect(executed).toHaveLength(2);
    expect(executed[0].params[2]).toBe('tiktok');
    expect(executed[0].params[3]).toBe('mobile');
    expect(executed[1].params[1]).toBe('single_store_selected');
    expect(executed[1].params[2]).toBe('tesco');

    // Nepovolená hodnota detail (spam/poisoning) se zahodí na prázdný řetězec
    const spamDetailRes = await worker.fetch(
      new Request('https://setrilek.test/api/e', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://setrilek.test',
          'User-Agent': 'Mozilla/5.0 Chrome/126',
          'cf-connecting-ip': '203.0.113.11',
        },
        body: JSON.stringify({ event: 'single_store_selected', detail: 'spam-shop-xyz', source: 'direct' }),
      }),
      env,
      ctx,
    );
    expect(spamDetailRes.status).toBe(204);
    await flush();
    expect(executed[3].params[2]).toBe('');
  });

  it('/stats přesune ?key= do HttpOnly cookie a vrátí bezpečný HTML dashboard bez tokenu v HTML i bez XSS', async () => {
    const secret = 'secret-dashboard-token-999';
    const { env } = createFakeEnv(secret);
    const { ctx } = createFakeCtx();

    const unauth = await worker.fetch(new Request('https://setrilek.test/stats?key=wrong'), env, ctx);
    expect(unauth.status).toBe(404);

    // První přístup přes ?key= nastaví HttpOnly cookie a přesměruje na čistou URL bez klíče
    const loginRes = await worker.fetch(
      new Request(`https://setrilek.test/stats?key=${secret}&days=30`),
      env,
      ctx,
    );
    expect(loginRes.status).toBe(302);
    expect(loginRes.headers.get('location')).toBe('/stats?days=30');
    const setCookie = loginRes.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(`stats_auth=${secret}`);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('SameSite=Strict');
    expect(setCookie).toContain('Path=/stats');

    // Následný přístup přes cookie vrátí HTML bez tokenu v odkazech
    const auth = await worker.fetch(
      new Request('https://setrilek.test/stats?days=30', {
        headers: { Cookie: `stats_auth=${secret}` },
      }),
      env,
      ctx,
    );
    expect(auth.status).toBe(200);
    expect(auth.headers.get('cache-control')).toBe('no-store');
    expect(auth.headers.get('x-robots-tag')).toContain('noindex');
    const html = await auth.text();
    expect(html).toContain('Šetřílek · Statistiky');
    expect(html).toContain('Za posledních 30 dní');
    expect(html).not.toContain(secret);
    expect(html).toContain('href="/stats?days=30"');

    // Escapování HTML v datech
    const escaped = renderStatsDashboardHtml({
      daysWindow: 7,
      today: '2026-12-08',
      todayVisitors: 1,
      todayVisits: 2,
      periodVisitorsSum: 1,
      periodVisits: 2,
      allTimeVisitorsSum: 1,
      mobileSharePct: 100,
      daily: [{ day: '2026-12-08', visitors: 1, mobile: 1, desktop: 0 }],
      sources: [{ label: '<script>alert(1)</script>', count: 1 }],
      events: [],
      topStores: [],
    });
    expect(escaped).not.toContain('<script>alert(1)</script>');
    expect(escaped).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('přesměruje www i workers.dev přes 301 na setrilekapp.cz dřív než obslouží /api/e nebo /stats', async () => {
    const { env, executed } = createFakeEnv();
    const { ctx, flush } = createFakeCtx();

    const wdevHome = await worker.fetch(new Request('https://setrilek.kuceradavi.workers.dev/'), env, ctx);
    expect(wdevHome.status).toBe(301);
    expect(wdevHome.headers.get('location')).toBe('https://setrilekapp.cz/');

    const wdevApi = await worker.fetch(
      new Request('https://setrilek.kuceradavi.workers.dev/api/e', {
        method: 'POST',
        headers: { Origin: 'https://setrilek.kuceradavi.workers.dev', 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'app_visit' }),
      }),
      env,
      ctx,
    );
    expect(wdevApi.status).toBe(301);
    await flush();
    expect(executed).toHaveLength(0);
  });
});
