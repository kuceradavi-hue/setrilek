# Šetřílek (`chytry-jidelnicek-ze-slev`)

**Free, privacy-first weekly meal planner & grocery savings PWA** built to help students and budget-conscious households save money on groceries and cut down on household food waste.

Live app: **[setrilekapp.cz](https://setrilekapp.cz)**

> *Česky:* Bezplatná offline-ready webová aplikace (PWA), která z aktuálních akcí v českých supermarketech sestaví týdenní jídelníček na míru, využije suroviny, které už máš doma, a pomůže šetřit peníze i omezit plýtvání jídlem.

## Why Šetřílek?

Food prices hit students and households hard, while a large share of groceries still gets thrown away because weekly shopping isn't planned around what's on sale or already in the fridge. Šetřílek connects both problems in one lightweight, ad-free open-source app:

- **Live supermarket deal matching** — Automated GitHub Actions pipeline (`scripts/scrapeKupi.js`) refreshes weekly flyer offers across 7 Czech chains (Lidl, Kaufland, Albert, Penny, Billa, Tesco, Globus) and maps them to canonical ingredients.
- **Anti-food-waste planning** — Tracks home stock & leftovers (`HomeStockSection`) and deducts what you already have from your shopping list so ingredients get used up instead of spoiled.
- **Smart weekly meal planner** — Scales recipes to your calorie and macro targets, supports batch cooking / meal prep, dietary exclusions, and custom user recipes.
- **Single-store cost optimizer** — Ranks supermarkets by total basket cost so you know where your weekly shop is cheapest.
- **Offline-first & privacy-friendly** — User profiles, plans, and home stock stay in `localStorage`; anonymous aggregate stats run on Cloudflare Workers + D1 without tracking cookies.
- **Printable PDF export** — Clean print/PDF export for both weekly meal plans and categorized shopping lists.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Motion (`motion/react`), Lucide icons
- **Backend & Hosting:** Cloudflare Workers + Cloudflare D1 (`worker/index.ts`, `migrations/0001_stats.sql`)
- **Automation:** GitHub Actions (`.github/workflows/update-kupi-deals.yml`) + Node.js deal scraper (`scripts/scrapeKupi.js`)
- **Testing:** Vitest (`src/lib/planner.test.ts`, `worker/index.test.ts`, `scripts/scrapeKupi.test.mjs`)

## Local Development

```bash
# Install dependencies
npm install

# Start local dev server
npm run dev

# Typecheck
npm run typecheck

# Run tests
npm test

# Production build
npm run build
```

## Contributing

Contributions are welcome — whether it's adding budget-friendly recipes, improving ingredient/deal matching, adding tests, or adapting the planner for other regions. Feel free to open an issue or pull request.

## License

Released under the [MIT License](./LICENSE).
