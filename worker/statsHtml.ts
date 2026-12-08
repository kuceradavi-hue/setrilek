export interface DailyVisitorsRow {
  day: string;
  visitors: number;
  mobile: number;
  desktop: number;
}

export interface CountRow {
  label: string;
  count: number;
}

export interface StatsReport {
  daysWindow: number;
  today: string;
  todayVisitors: number;
  todayVisits: number;
  periodVisitorsSum: number;
  periodVisits: number;
  allTimeVisitorsSum: number;
  mobileSharePct: number;
  daily: DailyVisitorsRow[];
  sources: CountRow[];
  events: CountRow[];
  topStores: CountRow[];
}

const EVENT_LABELS: Record<string, string> = {
  app_visit: 'Otevření aplikace',
  plan_regenerated: 'Jiná varianta (přegenerování)',
  single_store_selected: 'Výběr 1 obchodu',
  meal_swapped: 'Výměna jídla',
  meal_pinned: 'Připnutí stálice',
  shopping_opened: 'Otevření nákupního seznamu',
  shopping_shared: 'Sdílení / kopírování seznamu',
  pdf_exported: 'Export do PDF',
  feedback_opened: 'Otevření zpětné vazby',
  feedback_copied: 'Odeslání / zkopírování zpětné vazby',
};

const STORE_LABELS: Record<string, string> = {
  lidl: 'Lidl',
  kaufland: 'Kaufland',
  albert: 'Albert',
  billa: 'Billa',
  penny: 'Penny',
  tesco: 'Tesco',
  globus: 'Globus',
  all: 'Všechny obchody (zpět)',
};

const ESC_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function esc(v: unknown): string {
  return String(v ?? '').replace(/[&<>"']/g, (ch) => ESC_MAP[ch] ?? ch);
}

function fmtNum(n: number): string {
  return new Intl.NumberFormat('cs-CZ').format(Math.round(n));
}

function fmtShortDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${Number(parts[2])}. ${Number(parts[1])}.`;
}

function renderBarRows(rows: CountRow[], emptyText: string, labelMap?: Record<string, string>): string {
  if (rows.length === 0) {
    return `<p class="empty">${esc(emptyText)}</p>`;
  }
  const max = Math.max(1, ...rows.map((r) => r.count));
  return rows
    .map((r) => {
      const pct = Math.max(4, Math.round((r.count / max) * 100));
      const label = labelMap?.[r.label] ?? r.label;
      return `
        <div class="bar-row">
          <div class="bar-head">
            <span class="bar-label">${esc(label)}</span>
            <span class="bar-val">${fmtNum(r.count)}</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    })
    .join('');
}

export function renderStatsDashboardHtml(report: StatsReport, token: string): string {
  const maxDaily = Math.max(1, ...report.daily.map((d) => d.visitors));
  const encodedKey = encodeURIComponent(token);

  const rangeLinks = [7, 30, 90]
    .map((d) => {
      const active = report.daysWindow === d;
      return `<a href="/stats?key=${encodedKey}&days=${d}" class="pill${active ? ' pill-active' : ''}">${d} dní</a>`;
    })
    .join('');

  const dailyBars =
    report.daily.length === 0
      ? '<p class="empty">Zatím žádná zaznamenaná data v tomto období.</p>'
      : `<div class="chart">${report.daily
          .map((d) => {
            const h = Math.max(6, Math.round((d.visitors / maxDaily) * 100));
            return `
              <div class="col" title="${esc(d.day)}: ${d.visitors} lidí (${d.mobile} mobil, ${d.desktop} PC)">
                <span class="col-num">${d.visitors > 0 ? fmtNum(d.visitors) : ''}</span>
                <div class="col-bar-wrap"><div class="col-bar" style="height:${h}%"></div></div>
                <span class="col-day">${esc(fmtShortDate(d.day))}</span>
              </div>
            `;
          })
          .join('')}</div>`;

  return `<!doctype html>
<html lang="cs">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Šetřílek – Statistiky používání</title>
  <style>
    :root {
      --bg: #F9F7F2;
      --card: #FFFFFF;
      --subtle: #F1EFEA;
      --border: rgba(24, 34, 28, 0.09);
      --text: #18221C;
      --muted: #5C6B61;
      --brand: #2B593F;
      --brand-soft: #E9F3EC;
      --gold-soft: #FDF3D0;
      --gold-text: #7A5800;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #101411;
        --card: #171D19;
        --subtle: #202823;
        --border: rgba(255, 255, 255, 0.09);
        --text: #F2F5F2;
        --muted: #9AA89F;
        --brand: #3F7A58;
        --brand-soft: rgba(63, 122, 88, 0.2);
        --gold-soft: rgba(246, 207, 101, 0.16);
        --gold-text: #F6CF65;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.45;
      padding: 20px 16px 48px;
    }
    .wrap { max-width: 960px; margin: 0 auto; }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 20px;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .mark {
      width: 38px; height: 38px; border-radius: 12px;
      background: var(--brand); color: #fff;
      display: grid; place-items: center; font-weight: 800; font-size: 19px;
    }
    h1 { margin: 0; font-size: 21px; letter-spacing: -0.02em; }
    .sub { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
    .pills { display: flex; gap: 6px; flex-wrap: wrap; }
    .pill {
      display: inline-flex; align-items: center; padding: 7px 14px;
      border-radius: 999px; font-size: 13px; font-weight: 600;
      text-decoration: none; color: var(--muted);
      background: var(--card); border: 1px solid var(--border);
    }
    .pill-active { background: var(--brand); color: #fff; border-color: var(--brand); }
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 16px 18px;
    }
    .kpi-label { font-size: 12px; font-weight: 600; color: var(--muted); }
    .kpi-val { font-size: 28px; font-weight: 800; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .kpi-sub { font-size: 12px; color: var(--muted); margin-top: 2px; font-variant-numeric: tabular-nums; }
    .badge {
      display: inline-block; padding: 2px 8px; border-radius: 999px;
      background: var(--gold-soft); color: var(--gold-text);
      font-size: 11px; font-weight: 700; margin-top: 4px;
    }
    h2 { margin: 0 0 12px; font-size: 15px; font-weight: 700; }
    .grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 14px;
      margin-top: 14px;
    }
    @media (min-width: 720px) {
      .grid { grid-template-columns: 1fr 1fr; }
    }
    .chart {
      display: flex;
      align-items: flex-end;
      gap: 6px;
      height: 168px;
      overflow-x: auto;
      padding-top: 18px;
    }
    .col {
      flex: 1 0 28px;
      min-width: 28px;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      gap: 4px;
    }
    .col-num { font-size: 10px; font-weight: 700; color: var(--muted); font-variant-numeric: tabular-nums; min-height: 13px; }
    .col-bar-wrap { width: 100%; flex: 1; display: flex; align-items: flex-end; justify-content: center; }
    .col-bar { width: 70%; max-width: 28px; background: var(--brand); border-radius: 8px 8px 4px 4px; }
    .col-day { font-size: 10px; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .bar-row { margin-bottom: 10px; }
    .bar-row:last-child { margin-bottom: 0; }
    .bar-head { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; margin-bottom: 4px; }
    .bar-label { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bar-val { font-weight: 700; font-variant-numeric: tabular-nums; color: var(--muted); }
    .bar-track { height: 7px; background: var(--subtle); border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; background: var(--brand); border-radius: 999px; }
    .empty { font-size: 13px; color: var(--muted); margin: 4px 0; }
    footer { margin-top: 24px; font-size: 12px; color: var(--muted); text-align: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="brand">
        <div class="mark">Š</div>
        <div>
          <h1>Šetřílek · Statistiky</h1>
          <p class="sub">Anonymní souhrn (bez cookies a osobních dat) · dnes ${esc(fmtShortDate(report.today))}</p>
        </div>
      </div>
      <nav class="pills" aria-label="Časové okno">
        ${rangeLinks}
      </nav>
    </header>

    <section class="kpis">
      <div class="card">
        <div class="kpi-label">Dnes unikátních lidí</div>
        <div class="kpi-val">${fmtNum(report.todayVisitors)}</div>
        <div class="kpi-sub">${fmtNum(report.todayVisits)} otevření aplikace</div>
      </div>
      <div class="card">
        <div class="kpi-label">Za posledních ${report.daysWindow} dní</div>
        <div class="kpi-val">${fmtNum(report.periodVisitorsSum)}</div>
        <div class="kpi-sub">součet denních unikátů · ${fmtNum(report.periodVisits)} otevření</div>
      </div>
      <div class="card">
        <div class="kpi-label">Celkem od spuštění</div>
        <div class="kpi-val">${fmtNum(report.allTimeVisitorsSum)}</div>
        <div class="kpi-sub">součet denních návštěvníků</div>
      </div>
      <div class="card">
        <div class="kpi-label">Podíl mobilů (${report.daysWindow} dní)</div>
        <div class="kpi-val">${report.mobileSharePct} %</div>
        <span class="badge">${report.mobileSharePct >= 50 ? 'Hlavně na mobilu' : 'Hlavně na PC'}</span>
      </div>
    </section>

    <section class="card">
      <h2>Denní unikátní návštěvníci (${report.daysWindow} dní)</h2>
      ${dailyBars}
    </section>

    <div class="grid">
      <section class="card">
        <h2>Používání funkcí (${report.daysWindow} dní)</h2>
        ${renderBarRows(report.events, 'Zatím žádné zaznamenané akce.', EVENT_LABELS)}
      </section>

      <section class="card">
        <h2>Odkud lidi přišli (UTM / zdroj)</h2>
        ${renderBarRows(report.sources, 'Zatím žádné zdroje návštěv.')}
      </section>
    </div>

    <section class="card" style="margin-top:14px">
      <h2>Nejoblíbenější 1 obchod (kliknutí na „Jen [Obchod]“)</h2>
      ${renderBarRows(report.topStores, 'Zatím nikdo nepřepnul na 1 obchod.', STORE_LABELS)}
    </section>

    <footer>
      Soukromý přehled · uloženo v Cloudflare D1 (EU) · nulové sledovací cookies
    </footer>
  </div>
</body>
</html>`;
}
