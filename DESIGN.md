# Design System Specification: Šetřílek

## 1. Overview & Visual Philosophy
**Šetřílek** (`https://setrilek.kuceradavi.workers.dev`) is a Czech smart weekly meal planner and grocery savings app that builds high-protein, budget-friendly meal plans directly from live Czech supermarket flyers (Lidl, Kaufland, Albert, Penny, Billa, Tesco, Globus).

- **Aesthetic Direction:** Warm, Sleek Botanical Minimalism with Honey-Gold Savings Craft. Soft iOS-inspired tactile cards on warm cream paper (`#F9F7F2`), deep velvety forest green (`#2B593F`) for primary surfaces, and warm **honey gold** (`#F6CF65`) reserved exclusively for real savings, promo percentages, and achieved nutrition goals.
- **Brand Mark:** Forest green squircle icon (`rx="11"`, vertical gradient `#356E4E → #1F4631`, subtle inner hairline highlight) featuring a crisp white **S** crowned by a **honey-gold checkmark háček (`✓`)** — uniting the Czech letter **Š** with the feeling of ticking off a smart deal.
- **Tone & Language:** Czech (`cs-CZ`), concise, encouraging, savings-focused (`Jídelníček ze slev`, `Nákupní seznam`, `Ušetříš`, `Cíl sedí`, `Kč`, `kcal`).

---

## 2. Color Palette & Semantic Tokens

### Brand Forest Green
| Token | Light Mode | Dark Mode | Role |
| :--- | :--- | :--- | :--- |
| `brand-50` | `#EBF3ED` | `#1E2F24` | Soft tinted containers, subtle badges |
| `brand-100` | `#D8E7DC` | `#263D2F` | Hover states on soft controls |
| `brand-200` | `#B9D3C0` | `#33523F` | Subtle botanical borders, dividers |
| `brand-500` | `#3B7454` | `#569671` | Focus rings, secondary forest accent |
| `brand-600` | `#2B593F` | `#3C7555` | **Primary Action** buttons, active day tab, links |
| `brand-700` | `#204530` | `#8DD6AA` | High-contrast forest text, active indicators |

### Signature Honey-Gold Savings Accent
| Token | Light Mode | Dark Mode | Role |
| :--- | :--- | :--- | :--- |
| `gold` | `#F6CF65` | `#F4CA5E` | Solid savings pills on dark forest hero, progress bar fill, dock cart badge, active day price, logo checkmark |
| `gold-ink` | `#1C3322` | `#142519` | High-contrast dark forest text on `gold` (>10:1 contrast) |
| `gold-soft` | `#FFF5D6` | `rgba(244,202,94,0.16)` | Soft savings & discount chips on cards (`−122 Kč`, `−32 %`, `Ušetříš 68 Kč`) |
| `gold-text` | `#8A5A00` | `#F6D475` | Accessible deep amber/gold ink on `gold-soft` |

### Surfaces & Backgrounds
| Token | Light Mode | Dark Mode | Role |
| :--- | :--- | :--- | :--- |
| `bg-app` | `#F9F7F2` | `#101411` | Main warm cream / deep pine obsidian canvas |
| `bg-card` | `#FFFFFF` | `#181E1A` | Primary elevated cards with subtle top specular highlight |
| `bg-subtle` | `#F2EFE7` | `#222924` | Inset controls, filter pills, secondary buttons |
| `bg-elevated` | `#FCFBF7` | `#1E2520` | Group headers, sheets, floating surfaces |

### Typography Colors
| Token | Light Mode | Dark Mode | Role |
| :--- | :--- | :--- | :--- |
| `text-main` | `#171D18` | `#F3F6F2` | Headings, dish titles, prices |
| `text-muted` | `#5A635B` | `#A3AEA4` | Subtitles, store names, nutrition lines |
| `text-faint` | `#869087` | `#717C72` | Secondary metadata, timestamps, placeholders |

### Hero & Navigation Surfaces
- **Hero Surface (Light):** `radial-gradient(120% 100% at 92% 6%, #3F7A58 0%, #27523A 58%, #1F4430 100%)` with specular top highlight `inset 0 1px 0 rgba(255,255,255,0.2)` and honey-gold savings pill (`#F6CF65` / `#1C3322`).
- **Hero Surface (Dark):** `radial-gradient(120% 100% at 92% 6%, #2D5C42 0%, #1D3C2B 60%, #162F21 100%)` with top highlight `inset 0 1px 0 rgba(255,255,255,0.14)`.
- **Mobile Bottom Navigation Capsule:** Obsidian `#161917` (96% opacity), active pill `#2F6346` (light) / `#3A7353` (dark) with subtle top inner gleam, shopping badge in honey gold `#F6CF65` with `#1C3322` ink.

### Secondary Macro & Store Accents
- **Coral (Calories / Snacks):** `#FFF0EA` / `#D95326` (dark `rgba(242,118,73,0.16)` / `#F59471`)
- **Rose (Protein / Favorites):** `#FDEEF0` / `#BE3E55` (dark `rgba(232,107,127,0.16)` / `#F28D9E`)
- **Mint (Carbs / WhatsApp):** `#EAF7EE` / `#266B46` (dark `rgba(84,178,120,0.15)` / `#7ED49F`)
- **Sky (Custom / Email):** `#ECF4FB` / `#28618C` (dark `rgba(112,176,224,0.15)` / `#87C4EF`)
- **Store Identity Dots:** Lidl `#2563EB`, Kaufland `#DC2626`, Albert `#0284C7`, Billa `#D97706`, Penny `#E11D48`, Tesco `#4F46E5`, Globus `#EA580C`.

---

## 3. Typography
- **Display Font (`--font-display`):** Self-hosted **`Plus Jakarta Sans Variable`** (full Czech `latin-ext` diacritics bundled locally under `font-src 'self'`), used with `letter-spacing: -0.022em` on `h1`/`h2`, brand wordmark, large prices, and dish/deal titles.
- **Interface / Body Font (`--font-sans`):** `-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Plus Jakarta Sans Variable', ui-sans-serif, system-ui, 'Segoe UI', Roboto, sans-serif`.
- **Numeric Precision:** `font-variant-numeric: tabular-nums` enforced on all prices, macro totals, discounts, and badges.

---

## 4. Radii, Spacing & Elevation
- **Geometry:** Hero cards `28px`, primary cards `26px`, grouped lists `24px`, subtle cards `22px`, day tabs `20px`, inputs `16px`, buttons/pills/dock `9999px`.
- **Touch Targets:** Minimum `44px × 44px` on primary interactive controls and navigation items.
- **Depth:** Soft organic light shadows + crisp specular top highlight (`inset 0 1px 0 rgba(255,255,255,0.72)` light / `0.06` dark); zero neon glows.

---

## 5. Layout & Core Screens (5 Views)
- **Mobile (`360px`–`430px`):** Clean sticky header with squircle `Š` logo, subtle plan metadata, theme toggle & quick regenerate button; floating dark bottom dock (`Plán`, `Nákup` with honey-gold badge, `Recepty`, `Letáky`, `Profil`).
- **Desktop (`1280px+`):** Fixed `248px` left sidebar with brand header, nav pills, and profile summary card; centered responsive `max-w-6xl` workspace.
1. **Jídelníček ze slev (Plan):** Clean 3-column weekly summary card (`Nákup`, honey-gold `Ušetříš`, `Denní průměr`), `Po`–`Ne` day pills with honey-gold active price, velvety forest hero card with solid honey-gold savings pill & `✓ Cíl sedí`, and 2-column meal cards with honey-gold discount tags.
2. **Nákupní seznam (Shopping):** Forest hero card with honey-gold savings pill & golden check-off progress bar, store filter pills with supermarket dots, grouped store/aisle checklists, leftover stock rollover, and Share/PDF sheet.
3. **Databáze receptů (Recipes):** Search, meal-type & dietary pills, 2–3 column recipe grid with honey-gold `% akce` coverage tags, favorites & custom recipes.
4. **Letáky & Slevy (Deals):** Forest hero summary with golden average discount (`−XX %`), store & category filter pills with supermarket dots, and flyer deal cards with honey-gold discount chips.
5. **Osobní profil (Profile):** Calorie & macro goals, cooking mode (`Denně čerstvé` / `Vařit na 2 dny` / `Meal prep`), preferred supermarkets, pantry inventory (`Co mám doma`), theme & motion controls.
