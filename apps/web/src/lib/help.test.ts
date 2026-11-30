import { describe, expect, it } from 'vitest';
import { helpByPage, helpFor, sectionOf } from './help';

describe('in-app help', () => {
  const pages = helpByPage();

  it('finds a guide section for every app page', () => {
    for (const [prefix, sections] of Object.entries(pages)) {
      expect(sections.length, prefix).toBeGreaterThan(0);
      for (const s of sections) {
        expect(s.html.length, `${prefix} ${s.title}`).toBeGreaterThan(50);
        expect(s.href).toMatch(/^\/guides\/how-to-use-pairwise#\d+-/);
      }
    }
  });

  it('picks the longest matching path', () => {
    expect(helpFor('/app', pages)[0].title).toBe('The dashboard');
    expect(helpFor('/app/rank', pages)[0].title).toBe('Rank and tier');
    expect(helpFor('/app/list', pages).map((s) => s.title)).toEqual(['Final list', 'Checking your list']);
    expect(helpFor('/app/programs/x', pages)[0].title).toBe('Programs');
    expect(helpFor('/guides', pages)).toEqual([]);
  });

  it('cuts one section at the next heading', () => {
    expect(sectionOf('## A\nx\n### a1\ny\n## B\nz', 'A')).toBe('x\n### a1\ny');
    expect(sectionOf('## A\nx', 'B')).toBeNull();
  });
});
