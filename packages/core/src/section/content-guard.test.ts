// Odolnost (základ 35, revize 34-1) u dotazu obsahu řezu: vadné okno v řezu neshodí section.elements.
import { describe, expect, it, vi } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { sectionContent } from './content.ts';

vi.mock('../window/section-cut.ts', async (orig) => ({
  ...(await orig<typeof import('../window/section-cut.ts')>()),
  fillSectionCut: () => {
    throw new Error('vadné okno');
  },
}));

describe('rozhodnuti-bim-light / základ 35 odolnost: obsah řezu', () => {
  it('základ 35: chyba v řezu oknem okno přeskočí, stěna v obsahu řezu zůstane', () => {
    const f = fixture();
    const wall = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    f.run('window.place', { wallId: wall, template: 'okno-1k', center: { x: 3000, y: 0 } });
    const [id] = f.run('section.create', { start: { x: 3000, y: -2000 }, end: { x: 3000, y: 2000 } });
    const s = f.model.sections[id as string];
    if (!s) throw new Error('řez chybí');
    const c = sectionContent(f.model, s);
    expect(c.fills).toEqual([]);
    expect(c.cut.some((x) => x.elementId === wall)).toBe(true);
  });
});
