import { GUIDES } from '@/content/guides';
import { guideHtml, headingId } from './guide-html';

/**
 * In-app help: each app page shows the matching section of How to Use Pairwise,
 * taken straight from the published guide so the two never drift apart.
 */
export const HELP_GUIDE = '/guides/how-to-use-pairwise';

/** App path prefix → the guide sections (by their "## " heading) to show there. Longest prefix wins. */
const PAGES: Array<[string, string[]]> = [
  ['/app/setup', ['1. Setup']],
  ['/app/programs', ['2. Programs']],
  ['/app/rank', ['4. Rank and tier']],
  ['/app/compare', ['5. This or that']],
  ['/app/conflicts', ['6. Conflicts']],
  ['/app/list', ['7. Final list', '8. Checking your list']],
  ['/app/map', ['8. Checking your list']],
  ['/app/versions', ['8. Checking your list']],
  ['/app/activity', ['9. Working together']],
  ['/app/account', ['9. Working together']],
  ['/app', ['3. The dashboard']],
];

export interface HelpSection {
  title: string;
  html: string;
  href: string;
}

/** One "## " section of a Markdown body, without its heading; null if absent. */
export function sectionOf(body: string, heading: string): string | null {
  const lines = body.split('\n');
  const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  if (end < 0) end = lines.length;
  return lines
    .slice(start + 1, end)
    .join('\n')
    .trim();
}

/** Help for every app page, keyed by path prefix (rendered once, on the server). */
export function helpByPage(): Record<string, HelpSection[]> {
  const guide = GUIDES.find((g) => g.slug === 'how-to-use-pairwise');
  const out: Record<string, HelpSection[]> = {};
  if (!guide) return out;
  for (const [prefix, headings] of PAGES) {
    out[prefix] = headings.flatMap((h) => {
      const body = sectionOf(guide.body, h);
      return body
        ? [{ title: h.replace(/^\d+\.\s*/, ''), html: guideHtml(body), href: `${HELP_GUIDE}#${headingId(h)}` }]
        : [];
    });
  }
  return out;
}

/** The help for a path: the longest matching prefix. */
export function helpFor(pathname: string, pages: Record<string, HelpSection[]>): HelpSection[] {
  const prefix = Object.keys(pages)
    .filter((p) => pathname === p || pathname.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0];
  return prefix ? pages[prefix] : [];
}
