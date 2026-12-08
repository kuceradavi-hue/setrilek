export type AnalyticsEvent =
  | 'app_visit'
  | 'plan_regenerated'
  | 'single_store_selected'
  | 'meal_swapped'
  | 'meal_pinned'
  | 'shopping_opened'
  | 'shopping_shared'
  | 'pdf_exported'
  | 'feedback_opened'
  | 'feedback_copied';

const SOURCE_SESSION_KEY = 'setrilek:session_source:v1';
const VISIT_SESSION_KEY = 'setrilek:session_visit_sent:v1';

export function resolveTrafficSource(): string {
  if (typeof window === 'undefined') return 'direct';
  try {
    const cached = window.sessionStorage.getItem(SOURCE_SESSION_KEY);
    if (cached) return cached;
  } catch {
    /* private mode */
  }

  let source = 'direct';
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = params.get('utm_source')?.trim().toLowerCase();
    if (utm) {
      source = utm.replace(/[^a-z0-9._-]+/g, '-').slice(0, 40) || 'direct';
    } else if (document.referrer) {
      const refHost = new URL(document.referrer).hostname.replace(/^www\./, '').toLowerCase();
      const selfHost = window.location.hostname.replace(/^www\./, '').toLowerCase();
      if (refHost && refHost !== selfHost) {
        source = refHost.slice(0, 40);
      }
    }
  } catch {
    source = 'direct';
  }

  try {
    window.sessionStorage.setItem(SOURCE_SESSION_KEY, source);
  } catch {
    /* ignore */
  }
  return source;
}

export function trackEvent(event: AnalyticsEvent, detail?: string): void {
  if (typeof window === 'undefined' || import.meta.env.MODE === 'test') return;
  const body = JSON.stringify({
    event,
    detail: detail ?? '',
    source: resolveTrafficSource(),
  });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const ok = navigator.sendBeacon('/api/e', new Blob([body], { type: 'application/json' }));
      if (ok) return;
    }
    void fetch('/api/e', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* analytics nesmí nikdy shodit aplikaci */
  }
}

export function trackAppVisitOnce(): void {
  if (typeof window === 'undefined' || import.meta.env.MODE === 'test') return;
  try {
    if (window.sessionStorage.getItem(VISIT_SESSION_KEY) === '1') return;
    window.sessionStorage.setItem(VISIT_SESSION_KEY, '1');
  } catch {
    /* ignore */
  }
  trackEvent('app_visit');
}
