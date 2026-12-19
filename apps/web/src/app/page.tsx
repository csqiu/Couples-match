import { ArrowRight, Heart, Lock } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BRAND } from '@/brand';
import { PairReorder } from '@/components/landing/pair-reorder';
import { Reels } from '@/components/landing/reels';
import { ShuffleStack } from '@/components/landing/shuffle-stack';
import { ThemeTryout } from '@/components/landing/theme-tryout';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { buttonVariants } from '@/components/ui/button';
import { getContext } from '@/lib/context';

const STEPS = [
  ['01', 'Rank', 'Each of you puts your own programs in true order and sorts them into tiers.'],
  [
    '02',
    'Compare',
    'Answer “this or that” questions with your partner. Each answer teaches the engine your trade-offs.',
  ],
  [
    '03',
    'Resolve conflicts',
    'When two answers can’t both be true, it shows you the loop and you choose what gives way.',
  ],
  [
    '04',
    'Double check',
    'See why each pair sits where it does, try possible outcomes, and work through the R3 checklist.',
  ],
] as const;

const panel = 'landing-float relative w-full rounded-[32px] p-7 sm:p-11';
const band = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
const h2 = 'font-display text-[30px] leading-[1.06] font-semibold tracking-[-0.03em] text-balance sm:text-[40px]';

/**
 * The front door: a fixed, slowly swirling sage-and-plum background, with panels that float
 * in and out as you scroll (globals.css: .landing-swirl, .landing-float, .lp-*).
 */
export default async function Home({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  if (await getContext()) redirect('/app');
  return (
    <>
      <div className="landing-swirl" aria-hidden>
        <div className="orbit">
          <i className="g1" />
          <i className="g2" />
          <i className="g3" />
          <i className="g4" />
        </div>
      </div>

      <div className="relative z-10 flex flex-col gap-16 pb-16 sm:gap-24 sm:pb-24">
        <section aria-labelledby="hero-title" className="mx-auto flex w-full max-w-6xl flex-col px-4 pt-5 sm:px-6">
          <header className="flex items-center justify-between">
            <Logo meet />
            <nav aria-label="Site" className="flex items-center gap-1">
              <Link href="/guides" className={buttonVariants({ variant: 'ghost' })}>
                Guides
              </Link>
              <ThemeToggle />
              <Link href="/login" className={buttonVariants({ variant: 'ghost' })}>
                Sign In
              </Link>
            </nav>
          </header>
          <main
            id="main"
            tabIndex={-1}
            className="grid items-center gap-12 pt-12 outline-none md:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-14"
          >
            <div className={`${panel} glass max-w-[580px] max-lg:mx-auto`}>
              {deleted ? (
                <p className="mb-5 rounded-2xl bg-accent-soft/80 px-4 py-3 text-sm text-accent" role="status">
                  Your account and everything in it have been deleted.
                </p>
              ) : null}
              <p className="eyebrow text-accent">For the NRMP Couples Match</p>
              <h1
                id="hero-title"
                className="mt-4 font-display text-[40px] leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-[58px]"
              >
                {BRAND.tagline}
              </h1>
              <p className="mt-5 max-w-[440px] text-lg text-muted">
                Collaboratively and intuitively create a couples rank list without giving up your favorite programs
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/login" className={buttonVariants()}>
                  Get Started <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link href="/guides" className={buttonVariants({ variant: 'secondary' })}>
                  Read the Guides
                </Link>
              </div>
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted">
                <li className="inline-flex items-center gap-[7px]">
                  <Heart className="h-[15px] w-[15px] text-text/75" aria-hidden />
                  Free in beta for the first 50 couples
                </li>
                <li className="inline-flex items-center gap-[7px]">
                  <Lock className="h-[15px] w-[15px] text-text/75" aria-hidden />
                  Your lists are shared only with your partner
                </li>
              </ul>
            </div>
            <ShuffleStack className="landing-float max-sm:hidden" />
          </main>
        </section>

        <section aria-labelledby="couples-title" className={band}>
          <article
            className={`${panel} glass glass-strong ml-auto grid max-w-[1040px] items-start gap-x-11 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]`}
          >
            <div className="max-w-[720px] lg:col-span-2">
              <h2 id="couples-title" className={h2}>
                Built for couples at any stage of their relationship.
              </h2>
              <p className="mt-4 max-w-[52ch] text-[17px] text-muted">
                For married-with-kids, just-met-during-electives, and everyone in between. Give yourselves a chance at
                matching together without sacrificing your match outcome.
              </p>
              <p className="mt-3 max-w-[62ch] text-[15px] text-muted">
                Pairwise builds in your personal preferences while ensuring that your chances of matching are as good as
                if you applied separately (with some exceptions, see our{' '}
                <Link
                  href="/guides/technical-guide-to-the-couples-match"
                  className="text-text underline underline-offset-2"
                >
                  technical guide
                </Link>
                ).
              </p>
            </div>
            <div className="mt-8 mb-5 flex items-center gap-3.5 lg:col-span-2">
              <span className="eyebrow text-text">Example</span>
              <span className="h-px flex-1 bg-border" aria-hidden />
            </div>
            <ul className="mb-7 grid content-start gap-5 font-display text-[17px] leading-[1.3] font-medium tracking-[-0.01em] text-balance sm:text-[19px] lg:mb-0">
              <li className="relative pl-6 before:absolute before:top-[0.5em] before:left-0.5 before:h-2 before:w-2 before:rounded-full before:bg-text">
                UCSF is Maya’s dream program, but if Jordan ends up at CHOP she would rather go to Penn.
              </li>
              <li className="relative pl-6 before:absolute before:top-[0.5em] before:left-0.5 before:h-2 before:w-2 before:rounded-full before:bg-text">
                If Maya ends up at Penn, Jordan would rather go to CHOP, then Boston Children’s (drivable), before UCSF
                Benioff.
              </li>
            </ul>
            <PairReorder />
          </article>
        </section>

        <section aria-labelledby="engine-title" className={band}>
          <article className={`${panel} lp-engine mx-auto max-w-[1040px]`}>
            <h2 id="engine-title" className={h2}>
              A logic engine to keep your list clear and true
            </h2>
            <p className="mt-4 max-w-[60ch] text-[17px] text-[#f3f4ef]/75">
              No need to discuss hundreds of possibilities and comparisons. Pairwise prioritizes the comparisons that
              matter most, saving you time and energy.
            </p>
            <ol className="lp-track mt-8 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4 lg:gap-6">
              {STEPS.map(([k, title, body]) => (
                <li key={k} className="relative flex flex-col gap-2">
                  <span
                    className="font-display text-[34px] leading-none font-semibold tracking-[-0.03em] lg:text-[46px]"
                    aria-hidden
                  >
                    {k}
                  </span>
                  <h3 className="font-display text-[17px] leading-tight font-semibold tracking-[-0.01em] lg:mt-1.5 lg:text-[20px]">
                    {title}
                  </h3>
                  <p className="text-[13px] leading-normal text-[#f3f4ef]/70 lg:text-[13.5px]">{body}</p>
                </li>
              ))}
            </ol>
          </article>
        </section>

        <section aria-labelledby="videos-title" className={band}>
          <article className={`${panel} glass glass-strong mx-auto max-w-[1040px]`}>
            <h2 id="videos-title" className={`${h2} text-center`}>
              Watch how it works
            </h2>
            <p className="mx-auto mt-4 mb-9 max-w-[52ch] text-center text-[17px] text-muted">
              Two short videos: a walk through Pairwise, and the couple who built it.
            </p>
            <Reels />
          </article>
        </section>

        <section aria-labelledby="warmup-title" className={band}>
          <article
            className={`${panel} glass glass-strong grid max-w-[1040px] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]`}
          >
            <div>
              <h2 id="warmup-title" className={h2}>
                See how it works by couples-matching your Pairwise theme.
              </h2>
              <p className="mt-4 text-base text-muted">
                Tap any tile to try it on this page. Then rank fonts and colors with the same engine you’ll use for
                programs.
              </p>
              <div className="mt-7">
                <Link href="/warmup" className={buttonVariants()}>
                  Start the Warm-Up <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
              <p className="mt-3 text-[13px] text-muted">About 2 minutes · no account needed</p>
            </div>
            <ThemeTryout />
          </article>
        </section>
      </div>
    </>
  );
}
