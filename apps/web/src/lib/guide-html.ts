import { Marked } from 'marked';

/** Anchor id for a guide heading: "4. Rank and tier" → "4-rank-and-tier". */
export function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;|&#\d+;/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

const md = new Marked({ gfm: true });
md.use({
  renderer: {
    // Links to other sites open in a new tab; links between guides stay in place.
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const external = /^https?:\/\//.test(href);
      const t = title ? ` title="${title}"` : '';
      return `<a href="${href}"${t}${external ? ' target="_blank" rel="noreferrer"' : ''}>${text}</a>`;
    },
    // Section headings get ids, so the in-app help can link to them.
    heading({ tokens, depth, text }) {
      const html = this.parser.parseInline(tokens);
      return `<h${depth} id="${headingId(text)}">${html}</h${depth}>\n`;
    },
  },
});

/** A guide's Markdown as HTML. The text is our own (src/content/guides.ts), not user input. */
export function guideHtml(body: string): string {
  return md.parse(body, { async: false }) as string;
}
