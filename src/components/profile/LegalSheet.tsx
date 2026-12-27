import { ShieldCheck, X } from 'lucide-react';
import { Sheet } from '../Sheet';

export function LegalSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet
      onClose={onClose}
      labelledBy="legal-dialog-title"
      maxWidthClass="md:max-w-xl"
      header={
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
              <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="legal-dialog-title" className="text-base font-bold text-[var(--text-main)] sm:text-lg">
                Ochrana údajů a podmínky
              </h2>
              <p className="truncate text-xs text-[var(--text-muted)]">
                Šetřílek v1.0 · Chytrý jídelníček ze slev
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavřít okno s podmínkami"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
      }
      bodyClassName="px-4 py-3.5 sm:px-5 sm:py-4 space-y-2.5 text-xs leading-relaxed text-[var(--text-muted)] sm:text-[13px]"
      footer={
        <footer className="flex justify-end border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-5 py-3">
          <button type="button" onClick={onClose} className="btn-primary px-5 py-2 text-xs font-semibold">
            Rozumím
          </button>
        </footer>
      }
    >
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
        <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">1. Ukládání dat v zařízení</h3>
        <p>
          Aplikace nevyžaduje registraci ani uživatelský účet. Veškerá nastavení (počet osob, typ stravy, vyloučené
          suroviny, jídelníček, domácí zásoby i nákupní seznam) se ukládají výhradně lokálně v prohlížeči (
          <code className="text-[11px]">localStorage</code>) a po dobu návštěvy se v{' '}
          <code className="text-[11px]">sessionStorage</code> drží jen zdroj příchodu (např. parametr{' '}
          <code className="text-[11px]">utm_source</code>). Obsah vašeho jídelníčku ani zásob se na server neodesílá.
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
        <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">2. Anonymní měření návštěvnosti</h3>
        <p>
          Aplikace nepoužívá reklamní ani sledovací cookies. Pro základní přehled používání odesílá pouze anonymní
          technické události (např. vygenerování plánu, export PDF) na vlastní server v EU (Cloudflare), kde se
          denní návštěvnost počítá pomocí denně rotovaného hashovacího otisku bez ukládání IP adres či osobních údajů.
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
        <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">
          3. Orientační ceny, úspory a akční nabídky
        </h3>
        <p>
          Zobrazené ceny, slevy a odhady úspor vycházejí z veřejně dostupných akčních letáků a jsou pouze orientační —
          dostupnost zboží a konečná cena se mohou v konkrétní prodejně lišit. Šetřílek je nezávislá aplikace a není
          oficiálně spojen s žádným obchodním řetězcem.
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
        <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">
          4. Výživové hodnoty, diety a alergeny
        </h3>
        <p>
          Kalorie, makroživiny i filtrování diet a vyloučených surovin jsou orientační a vycházejí ze standardních
          nutričních tabulek. Nenahrazují odborné výživové či lékařské poradenství — při alergiích a intolerancích si
          vždy ověřte složení přímo na obalu konkrétního výrobku.
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
        <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">5. Služby třetích stran</h3>
        <p>
          Pokud z aplikace dobrovolně odešlete zpětnou vazbu přes e-mail nebo GitHub Issues, případně sdílíte nákupní
          seznam přes WhatsApp či systémové sdílení, přecházíte do externí služby, která se řídí vlastními podmínkami
          ochrany osobních údajů.
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1">
        <h3 className="text-xs font-bold text-[var(--text-main)] sm:text-[13px]">6. Kontakt na autora</h3>
        <p>
          Máte dotaz nebo zpětnou vazbu k aplikaci? Napište nám na{' '}
          <a
            href="mailto:podpora@setrilekapp.cz"
            className="font-semibold text-[var(--brand-700)] underline underline-offset-2 hover:opacity-80"
          >
            podpora@setrilekapp.cz
          </a>
          .
        </p>
      </div>
    </Sheet>
  );
}
