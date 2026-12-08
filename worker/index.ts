import { renderStatsDashboardHtml, type CountRow, type DailyVisitorsRow, type StatsReport } from './statsHtml';

export interface Env {
  ASSETS: Fetcher;
  STATS_DB: D1Database;
  STATS_TOKEN?: string;
}

export const ALLOWED_EVENTS = new Set([
  'app_visit',
  'plan_regenerated',
  'single_store_selected',
  'meal_swapped',
  'meal_pinned',
  'shopping_opened',
  'shopping_shared',
  'pdf_exported',
  'feedback_opened',
  'feedback_copied',
]);

const MAX_EVENT_BODY_BYTES = 1024;
const BOT_UA_RE = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests/i;
const MOBILE_UA_RE = /android|iphone|ipad|ipod|mobile/i;

export function getPragueDate(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function getPragueDateOffset(daysAgo: number, now = new Date()): string {
  const shifted = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
  return getPragueDate(shifted);
}

export function sanitizeField(raw: unknown, maxLen = 40): string {
  return String(raw ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._:/-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
}

async function sha256Bytes(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return new Uint8Array(digest);
}

/** Constant-time token check using fixed-length SHA-256 digests + Web Crypto timingSafeEqual. */
export async function verifySecretToken(provided: string | null | undefined, expected: string | undefined): Promise<boolean> {
  if (!provided || !expected || expected.length < 12) return false;
  const [a, b] = await Promise.all([sha256Bytes(provided), sha256Bytes(expected)]);
  const subtleWithTiming = crypto.subtle as SubtleCrypto & {
    timingSafeEqual?: (a: BufferSource, b: BufferSource) => boolean;
  };
  if (typeof subtleWithTiming.timingSafeEqual === 'function') {
    return subtleWithTiming.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function computeDailyVisitorHash(secret: string, day: string, ip: string, ua: string): Promise<string> {
  const digest = await sha256Bytes(`${secret}|${day}|${ip}|${ua}`);
  let hex = '';
  for (let i = 0; i < 12; i++) {
    hex += digest[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function extractToken(request: Request, url: URL): string | null {
  const auth = request.headers.get('authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return url.searchParams.get('key');
}

async function handleTrackEvent(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  }

  // Odmítnout zjevné cross-site requesty a boty
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') {
    return new Response(null, { status: 403 });
  }
  const ua = request.headers.get('user-agent') ?? '';
  if (BOT_UA_RE.test(ua)) {
    return new Response(null, { status: 204 });
  }

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_EVENT_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }

  const buf = await request.arrayBuffer();
  if (buf.byteLength === 0 || buf.byteLength > MAX_EVENT_BODY_BYTES) {
    return new Response(null, { status: buf.byteLength === 0 ? 400 : 413 });
  }

  let payload: { event?: unknown; detail?: unknown; source?: unknown };
  try {
    payload = JSON.parse(new TextDecoder().decode(buf)) as { event?: unknown; detail?: unknown; source?: unknown };
  } catch {
    return new Response(null, { status: 400 });
  }

  const event = typeof payload.event === 'string' ? payload.event : '';
  if (!ALLOWED_EVENTS.has(event)) {
    return new Response(null, { status: 400 });
  }

  const detail = sanitizeField(payload.detail, 40);
  const source = sanitizeField(payload.source, 40) || 'direct';
  const device = MOBILE_UA_RE.test(ua) ? 'mobile' : 'desktop';
  const day = getPragueDate();
  const ip = request.headers.get('cf-connecting-ip') ?? '0.0.0.0';
  const salt = env.STATS_TOKEN || 'setrilek-local-salt';

  ctx.waitUntil(
    (async () => {
      try {
        const visitorHash = await computeDailyVisitorHash(salt, day, ip, ua);
        const eventDetail = event === 'app_visit' ? source : detail;
        await env.STATS_DB.batch([
          env.STATS_DB.prepare(
            'INSERT OR IGNORE INTO daily_visitors (day, visitor_hash, source, device) VALUES (?, ?, ?, ?)',
          ).bind(day, visitorHash, source, device),
          env.STATS_DB.prepare(
            'INSERT INTO daily_events (day, event, detail, count) VALUES (?, ?, ?, 1) ON CONFLICT(day, event, detail) DO UPDATE SET count = count + 1',
          ).bind(day, event, eventDetail),
        ]);
      } catch (err) {
        console.error(JSON.stringify({ msg: 'stats_write_failed', error: String(err) }));
      }
    })(),
  );

  return new Response(null, {
    status: 204,
    headers: { 'Cache-Control': 'no-store' },
  });
}

async function queryStatsReport(env: Env, daysWindow: number): Promise<StatsReport> {
  const today = getPragueDate();
  const startDay = getPragueDateOffset(daysWindow - 1);

  const [dailyRes, allTimeRes, todayVisitsRes, periodVisitsRes, sourcesRes, eventsRes, storesRes] =
    await env.STATS_DB.batch([
      env.STATS_DB.prepare(
        `SELECT day,
                COUNT(*) AS visitors,
                SUM(CASE WHEN device = 'mobile' THEN 1 ELSE 0 END) AS mobile,
                SUM(CASE WHEN device = 'desktop' THEN 1 ELSE 0 END) AS desktop
           FROM daily_visitors
          WHERE day >= ?
          GROUP BY day
          ORDER BY day ASC`,
      ).bind(startDay),
      env.STATS_DB.prepare('SELECT COUNT(*) AS total FROM daily_visitors'),
      env.STATS_DB.prepare(
        "SELECT COALESCE(SUM(count), 0) AS total FROM daily_events WHERE day = ? AND event = 'app_visit'",
      ).bind(today),
      env.STATS_DB.prepare(
        "SELECT COALESCE(SUM(count), 0) AS total FROM daily_events WHERE day >= ? AND event = 'app_visit'",
      ).bind(startDay),
      env.STATS_DB.prepare(
        `SELECT source AS label, COUNT(*) AS count
           FROM daily_visitors
          WHERE day >= ?
          GROUP BY source
          ORDER BY count DESC
          LIMIT 12`,
      ).bind(startDay),
      env.STATS_DB.prepare(
        `SELECT event AS label, SUM(count) AS count
           FROM daily_events
          WHERE day >= ?
          GROUP BY event
          ORDER BY count DESC`,
      ).bind(startDay),
      env.STATS_DB.prepare(
        `SELECT detail AS label, SUM(count) AS count
           FROM daily_events
          WHERE day >= ? AND event = 'single_store_selected' AND detail != ''
          GROUP BY detail
          ORDER BY count DESC
          LIMIT 10`,
      ).bind(startDay),
    ]);

  const dailyMap = new Map<string, DailyVisitorsRow>();
  for (const row of (dailyRes.results ?? []) as unknown as DailyVisitorsRow[]) {
    dailyMap.set(row.day, {
      day: row.day,
      visitors: Number(row.visitors) || 0,
      mobile: Number(row.mobile) || 0,
      desktop: Number(row.desktop) || 0,
    });
  }

  // Vyplníme všechny dny v okně, aby graf neměl díry
  const daily: DailyVisitorsRow[] = [];
  for (let i = daysWindow - 1; i >= 0; i--) {
    const d = getPragueDateOffset(i);
    daily.push(dailyMap.get(d) ?? { day: d, visitors: 0, mobile: 0, desktop: 0 });
  }

  const todayRow = dailyMap.get(today);
  const periodVisitorsSum = daily.reduce((s, r) => s + r.visitors, 0);
  const periodMobileSum = daily.reduce((s, r) => s + r.mobile, 0);
  const mobileSharePct = periodVisitorsSum > 0 ? Math.round((periodMobileSum / periodVisitorsSum) * 100) : 0;

  const firstTotal = (res: D1Result<Record<string, unknown>>) =>
    Number((res.results?.[0] as { total?: number } | undefined)?.total ?? 0);

  const toCountRows = (res: D1Result<Record<string, unknown>>): CountRow[] =>
    ((res.results ?? []) as unknown as CountRow[]).map((r) => ({
      label: String(r.label),
      count: Number(r.count) || 0,
    }));

  return {
    daysWindow,
    today,
    todayVisitors: todayRow?.visitors ?? 0,
    todayVisits: firstTotal(todayVisitsRes),
    periodVisitorsSum,
    periodVisits: firstTotal(periodVisitsRes),
    allTimeVisitorsSum: firstTotal(allTimeRes),
    mobileSharePct,
    daily,
    sources: toCountRows(sourcesRes),
    events: toCountRows(eventsRes),
    topStores: toCountRows(storesRes),
  };
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === 'www.setrilekapp.cz') {
      url.hostname = 'setrilekapp.cz';
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === '/api/e') {
      return handleTrackEvent(request, env, ctx);
    }

    if (url.pathname === '/stats' || url.pathname === '/api/stats') {
      if (request.method !== 'GET') {
        return new Response(null, { status: 405, headers: { Allow: 'GET' } });
      }
      const token = extractToken(request, url);
      const authorized = await verifySecretToken(token, env.STATS_TOKEN);
      if (!authorized) {
        return new Response('Not Found', {
          status: 404,
          headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
        });
      }

      const rawDays = Number(url.searchParams.get('days'));
      const daysWindow = rawDays === 30 || rawDays === 90 ? rawDays : 7;
      const report = await queryStatsReport(env, daysWindow);

      const commonHeaders = {
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
      };

      if (url.pathname === '/api/stats') {
        return new Response(JSON.stringify(report, null, 2), {
          headers: { ...commonHeaders, 'Content-Type': 'application/json; charset=utf-8' },
        });
      }

      return new Response(renderStatsDashboardHtml(report, token!), {
        headers: {
          ...commonHeaders,
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy':
            "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
        },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
