import { Check, Copy, ExternalLink, Mail, MessageSquarePlus, Share2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UserProfile } from '../../types';
import { trackEvent } from '../../lib/analytics';
import { DIET_CONFIG } from '../../lib/blacklist';
import { cx } from '../../lib/format';
import { haptic } from '../../lib/motion';
import { Sheet } from '../Sheet';

type FeedbackKind = 'idea' | 'bug' | 'deal';

const KINDS: { id: FeedbackKind; label: string; placeholder: string }[] = [
  { id: 'idea', label: 'Nápad', placeholder: 'Co by ti v Šetřílkovi pomohlo ušetřit ještě víc času nebo peněz?' },
  { id: 'bug', label: 'Chyba', placeholder: 'Kde ses zasekl(a) nebo co se zobrazilo špatně?' },
  { id: 'deal', label: 'Cena / leták', placeholder: 'Která akce nebo obchod nesedí s realitou?' },
];

const GITHUB_ISSUES_URL = 'https://github.com/kuceradavi-hue/setrilek/issues/new';
const SUPPORT_EMAIL = 'podpora@setrilekapp.cz';

export function FeedbackSheet({
  profile,
  dealsCount,
  onClose,
}: {
  profile: UserProfile;
  dealsCount: number;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<FeedbackKind>('idea');
  const [message, setMessage] = useState('');
  const [includeMeta, setIncludeMeta] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    trackEvent('feedback_opened');
  }, []);

  const activeKind = KINDS.find((k) => k.id === kind) ?? KINDS[0];
  const diagLine = `Šetřílek v1.0 · ${profile.days} dní · ${profile.persons} os. · ${DIET_CONFIG[profile.diet ?? 'omnivore'].label} · ${profile.dailyKcal} kcal · ${profile.stores.length} obchodů · ${dealsCount} slev`;

  const buildText = () => {
    const body = message.trim() || '(doplň poznámku)';
    return [`[${activeKind.label}] ${body}`, ...(includeMeta ? ['', `Kontext: ${diagLine}`] : [])].join('\n');
  };

  const handleCopy = async () => {
    haptic(8);
    try {
      await navigator.clipboard.writeText(buildText());
      trackEvent('feedback_copied', kind);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      /* fallback tichý */
    }
  };

  const handleShare = async () => {
    haptic(8);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Šetřílek – ${activeKind.label}`,
          text: buildText(),
        });
        trackEvent('feedback_copied', kind);
        return;
      } catch {
        /* uživatel sdílení zrušil */
      }
    }
    await handleCopy();
  };

  const githubHref = `${GITHUB_ISSUES_URL}?title=${encodeURIComponent(
    `[${activeKind.label}] ${message.trim().slice(0, 60) || 'Zpětná vazba'}`,
  )}&body=${encodeURIComponent(buildText())}`;

  const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    `Šetřílek – ${activeKind.label}`,
  )}&body=${encodeURIComponent(buildText())}`;

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <Sheet
      onClose={onClose}
      labelledBy="feedback-dialog-title"
      maxWidthClass="md:max-w-lg"
      header={
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-[var(--brand-50)] text-[var(--brand-700)]">
              <MessageSquarePlus className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="feedback-dialog-title" className="text-base font-bold text-[var(--text-main)]">
                Napsat zpětnou vazbu
              </h2>
              <p className="truncate text-xs text-[var(--text-muted)]">
                Pomůžeš nám Šetřílka vylepšit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavřít zpětnou vazbu"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
      }
      bodyClassName="space-y-4 px-5 py-4"
      footer={
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-5 py-3">
          <div className="flex items-center gap-1">
            <a
              href={mailtoHref}
              aria-label="Odeslat zpětnou vazbu e-mailem (otevře e-mailového klienta)"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[var(--brand-700)] transition hover:opacity-80"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>E-mail</span>
            </a>
            <a
              href={githubHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Nahlásit přes GitHub Issues (otevře se v novém okně)"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>GitHub</span>
            </a>
          </div>

          <div className="flex items-center gap-2">
            {canShare && (
              <button
                type="button"
                onClick={() => void handleShare()}
                disabled={!message.trim()}
                className="btn-ghost min-h-[40px] px-3.5 text-xs disabled:opacity-45"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sdílet</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!message.trim()}
              className="btn-primary min-h-[40px] px-4 text-xs disabled:opacity-45"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Zkopírováno</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Zkopírovat zprávu</span>
                </>
              )}
            </button>
          </div>
        </footer>
      }
    >
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Typ zpětné vazby">
        {KINDS.map((k) => {
          const active = kind === k.id;
          return (
            <button
              key={k.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                haptic(6);
                setKind(k.id);
              }}
              className={cx(
                'min-h-[36px] rounded-full px-3.5 text-xs font-semibold transition active:scale-95',
                active
                  ? 'bg-[var(--brand-600)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]',
              )}
            >
              {k.label}
            </button>
          );
        })}
      </div>

      <div>
        <label htmlFor="feedback-message" className="sr-only">
          Text zpětné vazby
        </label>
        <textarea
          id="feedback-message"
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={activeKind.placeholder}
          className="w-full resize-none rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-faint)] focus:border-[var(--brand-600)] focus:outline-none"
        />
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
        <input
          type="checkbox"
          checked={includeMeta}
          onChange={(e) => setIncludeMeta(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[var(--brand-600)]"
        />
        <span>
          Připojit anonymní nastavení plánu (usnadní opravu chyby):{' '}
          <span className="font-medium text-[var(--text-main)]">{diagLine}</span>
        </span>
      </label>

      {copied && (
        <p role="status" className="text-xs font-medium text-[var(--brand-700)]">
          Text je ve schránce — stačí ho vložit do zprávy autorovi. Díky!
        </p>
      )}
    </Sheet>
  );
}
