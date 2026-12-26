import { NRMP_RULES } from '@pairwise/engine';
import Link from 'next/link';
import { BRAND } from '@/brand';
import { CoffeeButton } from '@/components/coffee-button';
import { FeedbackLink } from '@/components/feedback-button';

/** The persistent disclaimer required by the spec, plus links to the NRMP's rules, the guides and the policies. */
export function SiteFooter() {
  const couples = NRMP_RULES.sources.find((s) => s.label.includes('Couples'));
  return (
    <footer className="site-footer relative z-10 border-t border-border px-4 py-6 text-[12.5px] text-muted sm:px-6">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p>
          {BRAND.name} is a planning tool and is not affiliated with the NRMP. You must enter and certify your list in
          R3 yourselves.
        </p>
        <p className="flex flex-wrap gap-x-3 gap-y-1">
          {couples ? (
            <a className="underline underline-offset-2" href={couples.url} target="_blank" rel="noreferrer">
              NRMP Couples Rules
            </a>
          ) : null}
          <Link className="underline underline-offset-2" href="/guides">
            Guides
          </Link>
          <FeedbackLink className="underline underline-offset-2" />
          <Link className="underline underline-offset-2" href="/privacy">
            Privacy
          </Link>
          <Link className="underline underline-offset-2" href="/terms">
            Terms
          </Link>
          <a
            className="underline underline-offset-2"
            href={BRAND.instagramUrl}
            target="_blank"
            rel="noreferrer"
            data-testid="footer-instagram"
          >
            Instagram {BRAND.instagramHandle}
          </a>
        </p>
        <CoffeeButton className="shrink-0 self-start sm:self-auto" />
      </div>
    </footer>
  );
}
