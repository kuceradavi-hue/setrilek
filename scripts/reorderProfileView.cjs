const fs = require('fs');

const path = 'C:/Users/misan/.gemini/antigravity/scratch/setrilek/src/components/Views.tsx';
let content = fs.readFileSync(path, 'utf8');

// We want to rewrite the JSX return of ProfileView.
// Let's identify the start of ProfileView's return:
const returnIdx = content.indexOf('return (\n    <div className="space-y-6">');
if (returnIdx === -1) {
  console.error('Could not find ProfileView return');
  process.exit(1);
}

// Find the end of ProfileView:
const endProfileViewIdx = content.indexOf('// ===========================================================================\n// 5. Pohled: Kompletní databáze a správa receptů', returnIdx);
if (endProfileViewIdx === -1) {
  console.error('Could not find end of ProfileView');
  process.exit(1);
}

// Extract the favorite recipes section:
const favSectionStartStr = '{/* SEKCE: OBLÍBENÁ JÍDLA A VLASTNÍ RECEPTY */}';
const favSectionStart = content.indexOf(favSectionStartStr, returnIdx);
const favSectionEndStr = '</section>\n\n      <div className="grid gap-6 lg:grid-cols-2">';
const favSectionEnd = content.indexOf(favSectionEndStr, favSectionStart) + '</section>'.length;

const favoriteSectionCode = content.slice(favSectionStart, favSectionEnd);

// Extract the Režim stravování section:
const rezimStartStr = '{/* Počet jídel + Blacklist */}';
const rezimStart = content.indexOf(rezimStartStr, favSectionEnd);
const rezimEndStr = '</section>\n      </div>\n\n      {/* SPODNÍ AKČNÍ LIŠTA PRO PŘECHOD NA JÍDELNÍČEK */}';
const rezimEnd = content.indexOf(rezimEndStr, rezimStart) + '</section>'.length;

let rezimSectionCode = content.slice(rezimStart, rezimEnd);
// In rezimSectionCode, replace header
rezimSectionCode = rezimSectionCode.replace(
  '<h2 className="text-base font-semibold text-slate-900">2. Režim stravování, supermarkety a alergie</h2>',
  `<div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-100 text-emerald-800 font-extrabold text-sm">
            2
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Režim stravování a obchody
            </h2>
            <p className="text-xs text-slate-500">
              Nastavte si preferovaný typ stravy, počet jídel a supermarkety ve vašem okolí.
            </p>
          </div>
        </div>`
);

// New Kalorický příjem section (without macro breakdown):
const kalorickyPrijemSection = `      {/* 1. KROK: VOLBA KALORICKÉHO PŘÍJMU (BEZ ROZPADU NA MAKRA) */}
      <section className="card space-y-4 p-5 sm:p-6 border-slate-200/80">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-100 text-amber-800 font-extrabold text-sm">
            1
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Denní kalorický příjem
            </h2>
            <p className="text-xs text-slate-500">
              Zvolte si, kolik kalorií denně chcete přijímat. Šetřílek podle toho přesně spočítá porce a gramáže.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <div className="relative">
            <input
              id="p-kcal"
              type="number"
              min={1200}
              max={5000}
              step={50}
              value={profile.dailyKcal}
              onChange={(e) => onProfile({ dailyKcal: Number(e.target.value) || 2000 })}
              className="input w-36 font-bold tabular-nums text-base pr-12"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 pointer-events-none">
              kcal
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {KCAL_PRESETS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => onProfile({ dailyKcal: k })}
                className={cx(
                  'rounded-xl border px-3 py-2 text-xs font-bold transition',
                  profile.dailyKcal === k
                    ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                )}
              >
                {k} kcal
              </button>
            ))}
          </div>
        </div>
      </section>`;

// Top banner without button
const topBanner = `      {/* ZÁHLAVÍ OSOBNÍHO PROFILU */}
      <div className="card overflow-hidden border-brand-200/90 bg-gradient-to-r from-emerald-50/90 via-white to-amber-50/60 p-5 sm:p-6 shadow-xs">
        <div className="max-w-2xl space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-100/80 px-3 py-1 text-xs font-bold text-brand-800">
            <UserRound className="h-3.5 w-3.5 text-brand-700" />
            <span>Osobní profil a preference</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Osobní profil
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Nastavte si svůj denní kalorický příjem, stravovací režim a vyberte oblíbená jídla. Šetřílek vám z nich sestaví jídelníček na míru podle slev v letácích.
          </p>
        </div>
      </div>`;

// Update favorite section with step 3 badge
let updatedFavSection = favoriteSectionCode.replace(
  `<h2 className="text-lg font-bold text-slate-900">\n                Moje oblíbená jídla a vlastní recepty ({favoriteRecipes.length})\n              </h2>`,
  `<h2 className="text-lg font-bold text-slate-900">
                Moje oblíbená jídla a recepty ({favoriteRecipes.length})
              </h2>`
);
updatedFavSection = updatedFavSection.replace(
  '<span className="grid h-8 w-8 place-items-center rounded-xl bg-rose-100 text-rose-600">',
  '<span className="grid h-8 w-8 place-items-center rounded-xl bg-rose-100 text-rose-600 font-extrabold text-sm">\n                3\n              </span>\n              <span className="hidden">'
);
// Fix the closing span if needed
updatedFavSection = updatedFavSection.replace(
  '</span>\n              <span className="hidden">\n                <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />\n              </span>',
  '<Heart className="h-4 w-4 fill-rose-500 text-rose-500 ml-1" />'
);

// Bottom action bar
const bottomActionBar = `      {/* 4. KROK: VYTVOŘENÍ JÍDELNÍČKU */}
      <div className="card flex flex-wrap items-center justify-between gap-4 border-brand-200 bg-gradient-to-r from-emerald-50/90 to-white p-5 sm:p-6 shadow-sm">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
            Máte nastaveno? Vygenerujte si jídelníček na míru
          </h3>
          <p className="text-xs sm:text-sm text-slate-600">
            Cíl: <strong>{profile.dailyKcal} kcal/den</strong> · Dieta: <strong>{DIET_CONFIG[profile.diet ?? 'omnivore'].label}</strong> · Oblíbená jídla: <strong>{favoriteRecipes.length}</strong> · Obchody: <strong>{(profile.stores ?? ALL_STORES).length}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          className="btn-primary px-7 py-3.5 text-base font-extrabold shadow-md shadow-brand-600/25"
        >
          <Sparkles className="h-5 w-5" />
          <span>Vytvořit jídelníček podle slev →</span>
        </button>
      </div>`;

const newProfileViewReturn = `return (
    <div className="space-y-6">
${topBanner}

${kalorickyPrijemSection}

${rezimSectionCode}

${updatedFavSection}

${bottomActionBar}
    </div>
  );
}`;

const fullOldReturn = content.slice(returnIdx, endProfileViewIdx);
content = content.replace(fullOldReturn, newProfileViewReturn + '\n\n');

fs.writeFileSync(path, content, 'utf8');
console.log('Successfully updated ProfileView!');
