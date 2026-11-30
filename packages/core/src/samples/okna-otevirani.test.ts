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
});
