import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

import { cloudflare } from '@cloudflare/vite-plugin';

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
            },
            {
              name: 'vendor-motion',
              test: /node_modules[\\/](motion|framer-motion)[\\/]/,
            },
            {
              name: 'data-recipes',
              test: /src[\\/]data[\\/]cookbookRecipes\.json|userCuratedRecipes\.json/,
            },
            {
              name: 'data-deals',
              test: /src[\\/]data[\\/]kupiDeals\.json/,
            },
          ],
        },
      },
    },
  },
  server: { port: 5173, host: '0.0.0.0' },
});