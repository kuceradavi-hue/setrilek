import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'setrilek',
    compatibilityDate: '2026-11-30',
    entrypoint: './worker/index.ts',
    domains: ['setrilekapp.cz', 'www.setrilekapp.cz'],
    workersDev: true,
    previewUrls: false,
    observability: {
      enabled: true,
      redactQueryString: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/', '/api/*', '/stats'],
    },
    env: {
      ASSETS: bindings.assets(),
      STATS_DB: bindings.d1({
        id: 'c86dbcf4-7f24-47b9-9b6d-c7eaad48c4da',
        name: 'setrilek-stats',
        jurisdiction: 'eu',
      }),
    },
  },
});
