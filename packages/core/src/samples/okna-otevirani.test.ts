import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from './build.ts';
import { WINDOWS_OPENING_SCENE } from './scenes-okna-otevirani.ts';

describe('scéna okna-otevirani (pokyn uživatele 2026-11-30)', () => {
  it('pohledy mají styly Projekt / Studie / Stavební povolení', () => {
    const m = buildSample(WINDOWS_OPENING_SCENE, sequentialIds());
    const names = Object.values(m.sections).map((s) => m.display.styles[s.styleId]?.name);
    expect(new Set(names)).toEqual(new Set(['Projekt', 'Studie', 'Stavební povolení']));
  });
  it('STAV-okna-dvere 42: scéna má okno sklopné i vyklápěcí (obě osazená)', () => {
    const m = buildSample(WINDOWS_OPENING_SCENE, sequentialIds());
    const ops = Object.values(m.openings).map((o) => {
      const g = o.fill ? m.windowTypes[o.fill.typeId]?.grid : undefined;
      return g?.kind === 'panel' ? g.op : null;
    });
    expect(ops).toContain('tilt');
    expect(ops).toContain('top-hung');
  });
});
