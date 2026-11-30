# Design System Specification: Šetřílek

## 1. Overview & Visual Philosophy
**Šetřílek** (`https://setrilek.kuceradavi.workers.dev`) is a Czech smart weekly meal planner and grocery savings app that builds high-protein, budget-friendly meal plans directly from live Czech supermarket flyers (Lidl, Kaufland, Albert, Penny, Billa, Tesco).

- **Aesthetic Direction:** Warm Editorial Botanical Minimalism meets iOS 26 tactile warmth. Calm, appetizing, and trustworthy — never sterile hospital white, never loud discount-flyer clutter.
- **Core Metaphor:** Warm unbleached paper (`#F8F6F1`) paired with deep botanical herb green (`#4F6F52` / `#2D6247`), generous soft card rounding (`26px`–`28px`), crisp tabular numbers for prices and macros, and an obsidian floating navigation pill (`#161917`) on mobile.
- **Tone & Language:** Czech (`cs-CZ`), friendly, concise, savings-focused (e.g., `Jídelníček ze slev`, `Nákupní seznam`, `Ušetřeno`, `Kč`, `kcal`, `B / S / T`).

---

## 2. Color Palette & Semantic Tokens

### Brand Botanical Green
| Token | Light Mode | Dark Mode | Role |
| :--- | :--- | :--- | :--- |
| `brand-50` | `#EEF3ED` | `#1C261D` | Soft tinted badges, subtle active fills |
| `brand-100` | `#DBE5DA` | `#263628` | Hover states on soft buttons, chips |
| `brand-200` | `#C2D3C0` | `#354C38` | Subtle green borders, dividers |
| `brand-500` | `#5E8161` | `#739976` | Secondary botanical accent, focus rings |
| `brand-600` | `#4F6F52` | `#5C8260` | **Primary Action** buttons, active toggles, links |
| `brand-700` | `#3B563E` | `#9BC19E` | Pressed primary buttons, high-contrast botanical text |

### Surfaces & Backgrounds
| Token | Light Mode | Dark Mode | Role |
| :--- | :--- | :--- | :--- |
| `bg-app` | `#F8F6F1` | `#0F1210` | Main canvas (Warm Paper / Deep Pine Obsidian) |
| `bg-card` | `#FFFFFF` | `#181C19` | Primary content cards, meal cards, modals |
| `bg-subtle` | `#F1EEE7` | `#222723` | Inset containers, search inputs, grouped section wells |
| `bg-elevated` | `#FCFBF8` | `#1E221F` | Floating sheets, popovers, elevated rows |

### Typography Colors
| Token | Light Mode | Dark Mode | Role |
| :--- | :--- | :--- | :--- |
| `text-main` | `#151816` | `#F3F5F2` | Primary headings, dish titles, prices |
| `text-muted` | `#596058` | `#A6ADA5` | Subtitles, store names, nutrition summaries |
| `text-faint` | `#838A81` | `#737A72` | Timestamps, secondary metadata, placeholders |

### Hero & Signature Gradient Surfaces
- **Hero Surface (Light):** `linear-gradient(135deg, #2D6247 0%, #3D7B5A 52%, #599573 100%)` with white foreground (`#FFFFFF`), inner pills `#25573D`, and mint savings highlight `#BBF7D0`.
- **Hero Surface (Dark):** `linear-gradient(135deg, #1B3828 0%, #244A35 55%, #2E5D43 100%)` with `#F3F5F2` foreground, inner pills `#183A28`, and mint savings highlight `#A7F3D0`.
- **Mobile Bottom Navigation Capsule:** Obsidian `#161917` (98% opacity, soft drop shadow), active tab pill `#3D7B5A` (light) / `#4F8F6C` (dark), shopping counter alert badge `#EA580C` / `#F97316`.

### Pastel Macro & Category Accents
| Semantic Accent | Light Bg / Text | Dark Bg / Text | Usage |
| :--- | :--- | :--- | :--- |
| **Amber** (Deals / Fats) | `#FFF3E3` / `#B45309` | `rgba(235,168,72,0.15)` / `#F3C16C` | Flyer discount tags, fats (`T`), warnings |
| **Coral** (Calories / Snacks) | `#FFF0EA` / `#D95326` | `rgba(242,118,73,0.16)` / `#F59471` | Calorie chips (`kcal`), snacks, high urgency |
| **Rose** (Protein / Favorites) | `#FDEEF0` / `#BE3E55` | `rgba(232,107,127,0.16)` / `#F28D9E` | Protein badges (`B`), favorite hearts |
| **Mint** (Carbs / Savings) | `#EAF7EE` / `#266B46` | `rgba(84,178,120,0.15)` / `#7ED49F` | Carbs (`S`), savings confirmations, WhatsApp share |
| **Sky** (Custom / Info) | `#ECF4FB` / `#28618C` | `rgba(112,176,224,0.15)` / `#87C4EF` | User-created recipes, email export, informational tags |

---

## 3. Typography
- **Font Family:** `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Inter', ui-sans-serif, system-ui, 'Segoe UI', Roboto, sans-serif` (Stitch token mapping: **Inter** for headline, body, and label fonts).
- **Numeric Precision:** Always enforce `font-variant-numeric: tabular-nums` on prices (`149 Kč`), calorie totals (`2 150 kcal`), macro grams, and shopping item counts.
- **Type Scale:**
  - **Display / Hero KPI:** `28px`–`32px`, `font-weight: 700`, `letter-spacing: -0.025em`, `line-height: 1.15`
  - **Page Title (`H1`):** `22px`–`24px`, `font-weight: 700`, `letter-spacing: -0.02em`, `line-height: 1.2`
  - **Card / Dish Title (`H2`):** `16px`–`18px`, `font-weight: 600`, `letter-spacing: -0.01em`, `line-height: 1.3`
  - **Body Text:** `14px`–`15px`, `font-weight: 400`, `line-height: 1.5`
  - **Macro / Store Pill Label:** `12px`, `font-weight: 600`, `line-height: 1.2`
  - **Eyebrow / Metadata:** `11px`, `font-weight: 600`, uppercase or tabular, `letter-spacing: 0.04em`

---

## 4. Radii, Spacing & Elevation
- **Geometry:** Generous, tactile super-rounded corners across all containers (`ROUND_TWELVE` / pill system):
  - **Hero Summary Cards (`.hero-surface`):** `28px` radius
  - **Primary Content Cards (`.card`):** `26px` radius, `1px` hairline border (`rgba(21,24,22,0.06)` light / `rgba(255,255,255,0.08)` dark)
  - **Grouped Lists (`.grouped-list`):** `24px` radius with inset dividers
  - **Subtle Cards / Wells (`.card-subtle`):** `22px` radius
  - **Inputs & Search Bars:** `16px` radius
  - **Buttons, Filter Chips, Macro Pills & Floating Nav Dock:** `9999px` (full pill)
- **Spacing Rhythm:** Base `4px` grid; standard mobile horizontal gutter `16px`, card internal padding `16px`–`20px`, vertical stack spacing `12px`–`16px`.
- **Touch Targets:** Minimum `44px × 44px` on all interactive buttons, checkboxes, and nav items.
- **Shadows:** Ultra-soft organic ambient shadows in light mode (`0 8px 24px -10px rgba(21,24,22,0.08)`); subtle top hairline highlights in dark mode rather than heavy drop shadows.

---

## 5. Layout & Navigation Architecture
- **Mobile (`360px`–`430px`, Primary Experience):**
  - Compact sticky translucent top bar (`backdrop-filter: blur(14px)`) with app title and quick action (theme toggle / regenerate / share).
  - Generous bottom safe padding (`96px`) so content scrolls cleanly behind the **Floating Obsidian Pill Dock** (`#161917`) anchored near the bottom edge with 5 icons + active pill indicator (`#3D7B5A`) + orange shopping badge.
  - Bottom-sheet drawers for recipe details, ingredient swapping, leftover rollover, and export/share sheets.
- **Desktop (`1280px+`):**
  - Fixed `248px` left navigation sidebar on warm paper with botanical brand mark, 5 navigation items, and quick weekly savings summary.
  - Centered responsive main content column (`max-width: 1040px`) with 2-column meal/recipe grids and spacious hero summary banners.

---

## 6. Component Specifications
1. **Weekly Savings Hero Card:** Botanical gradient card (`28px` radius) showing weekly estimated cost in `Kč`, total savings vs. regular prices in mint (`#BBF7D0`), daily macro progress pills, and a crisp white pill CTA (`Přegenerovat plán`).
2. **Day Selector Strip:** Horizontal scrollable pill strip (`Po`–`Ne`) with active botanical fill (`#4F6F52`), subtle scale spring, and daily calorie indicator.
3. **Meal Card:** White elevated card (`26px` radius) with rounded square appetizing dish photo (`72px`–`88px`, `18px` radius), meal slot eyebrow (`Snídaně`, `Oběd`, `Svačina`, `Večeře`), Czech dish name, pastel macro chips (`kcal`, `B`, `S`, `T`), green discount tag (`V akci · Lidl`), and quick swap (`↻`) + cook/detail actions.
4. **Shopping List Row:** Inside a `.grouped-list` (`24px`) grouped by supermarket aisle or store, featuring a `44px` touch-friendly circular botanical checkbox, item name, required quantity (`400 g`), store sale pill (`Lidl · 49 Kč`), and smooth strikethrough + fade on check-off.
5. **Supermarket Filter Bar:** Horizontally scrollable pill bar (`Vše`, `Lidl`, `Kaufland`, `Albert`, `Penny`, `Billa`, `Tesco`) with sliding shared-layout active pill and live deal counts.
6. **Recipe Detail Bottom Sheet:** Origin-aware elevated sheet with hero dish photo, portions stepper (`- / +`), toggleable ingredient checklist highlighting in-stock & on-sale items, numbered cooking steps, and "Uvařeno" action.

---

## 7. Motion & Interaction Principles
- **GPU-Only Smoothness:** Animate only `transform` and `opacity` — never layout-thrashing properties.
- **Timing & Springs:** Snappy, interruptible spring physics (`visualDuration: 0.2s`, `bounce: 0.1` for everyday taps; `stiffness: 520, damping: 34` for crisp transitions; `stiffness: 460, damping: 15` for celebratory badges).
- **Frequency of Use:** High-frequency actions (checking off groceries, switching days) use instant tactile feedback (`< 200ms`); peak moments (completing the entire shopping list or saving leftover stock) get a restrained celebratory flourish.
- **Accessibility:** Respects `prefers-reduced-motion` (`MotionConfig reducedMotion="user"`).

---

## 8. Application Screens (5 Core Views)
1. **Jídelníček ze slev (Meal Plan):** Botanical savings hero card, `Po`–`Ne` day pill strip, 4 daily meal cards with dish photography, sale badges, swap button, and daily macro breakdown.
2. **Nákupní seznam (Shopping List):** Progress header (`Zakoupeno X / Y`, total `Kč`), store/category filter chips, grouped interactive checklist with supermarket deal tags, "Mám doma" pantry deduction, and Share/PDF export sheet.
3. **Databáze receptů (Recipes):** Search bar, meal-type & dietary filter pills (`Vysoký obsah bílkovin`, `Rychlé`, `Vlastní`, `Oblíbené`), 2-column recipe cards with photography, macros, and "+ Vlastní recept" creator.
4. **Letáky & Slevy (Deals):** Live Czech supermarket flyer deals browser with store pill tabs, search, discount percentage badges, unit price comparisons, and "Přidat do košíku / plánu" quick actions.
5. **Osobní profil (Profile):** Daily calorie & macro targets (`kcal`, `B / S / T`), household servings, preferred supermarkets selector, **Domácí zásoby** (pantry inventory with leftover rollover), dark/light theme toggle, and notification preferences.
