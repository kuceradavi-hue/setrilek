import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const cfToken = env.VITE_CF_ANALYTICS_TOKEN?.trim();

  return {
    plugins: [react(), tailwindcss(), {
      name: 'cloudflare-web-analytics',
      transformIndexHtml(html) {
        const beaconTag = cfToken
          ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon="${JSON.stringify({ token: cfToken }).replace(/"/g, '&quot;')}"></script>`
          : '';
        return html.replace('<!-- cf-analytics -->', beaconTag);
      },
    }, cloudflare()],
    server: { port: 5173, host: '0.0.0.0' },
  };
});