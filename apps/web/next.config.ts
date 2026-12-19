import type { NextConfig } from 'next';

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseWs = supabase.replace(/^http/, 'ws');
const dev = process.env.NODE_ENV !== 'production';

/**
 * Only the app itself, its Supabase project and the free map tiles may be
 * reached from the page. No third-party scripts or analytics (spec: rank lists
 * are sensitive). Next's hydration needs inline scripts; dev mode also needs eval.
 */
const policy = (extra: string[] = []) =>
  [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://tiles.openfreemap.org",
    "font-src 'self' data:",
    `connect-src 'self' ${supabase} ${supabaseWs} https://tiles.openfreemap.org`,
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    ...extra,
  ].join('; ');

const csp = policy();
/**
 * The landing page alone may also show Instagram's video player in a frame, and only
 * after the visitor presses play (components/landing/reels.tsx, DECISIONS.md #175).
 * Still no third-party scripts in our own page, and no frames anywhere else.
 */
const landingCsp = policy(['frame-src https://www.instagram.com']);

const config: NextConfig = {
  // The engine, data and db packages are TypeScript sources in this monorepo.
  transpilePackages: ['@pairwise/engine', '@pairwise/data', '@pairwise/db'],
  poweredByHeader: false,
  async redirects() {
    // Retired guides point to the post that absorbed them, so old links keep working.
    const love = '/guides/give-med-school-love-a-chance';
    const technical = '/guides/technical-guide-to-the-couples-match';
    return [
      { source: '/guides/couples-matching-for-the-uncommitted', destination: love, permanent: true },
      { source: '/guides/should-i-couples-match', destination: love, permanent: true },
      { source: '/guides/should-i-tell-programs', destination: love, permanent: true },
      { source: '/guides/how-the-couples-match-works', destination: technical, permanent: true },
      { source: '/guides/why-making-a-couples-list-is-hard', destination: technical, permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
        ],
      },
      // Comes last: for the same header on the same path, Next uses the last match.
      { source: '/', headers: [{ key: 'Content-Security-Policy', value: landingCsp }] },
    ];
  },
};

export default config;
