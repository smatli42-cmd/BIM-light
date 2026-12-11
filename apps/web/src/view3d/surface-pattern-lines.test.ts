import { describe, expect, it } from 'vitest';
import { buildSample, findSample, sequentialIds, type Model, type View3d } from '@bim-light/core';
import { modelSolids } from './scene-model.ts';
import { surfacePatternLines } from './surface-pattern-lines.ts';

const model = buildSample(findSample('povrchove-srafy')!, sequentialIds());
const view = Object.values(model.views3d)[0]!;
const lines = (m: Model, v: View3d) => surfacePatternLines(m, v, modelSolids(m, v));
const category = (m: Model, id: string) => m.elements[id]?.category;

describe('navrh-povrchove-srafy 5 (P4): povrchové šrafy ve 3D', () => {
  it('obklad stěn, terasa a krytina mají čáry; zdivo bez povrchové šrafy ne', () => {
    const out = lines(model, view);
    const kinds = new Set(out.map((l) => category(model, l.roomId)));
    expect([...kinds].sort()).toEqual(['roof', 'slab', 'wall']);
    expect(out.every((l) => l.positions.length === l.count * 6 && l.count > 0)).toBe(true);
    // Každá síť patří materiálu s povrchovou šrafou.
    const mats = new Set(out.map((l) => l.id.split('|')[1]));
    for (const id of mats) expect(model.materials[id ?? '']?.surfaceHatchId).toBeTruthy();
  });

  it('volba pohledu view3d.setSurfacePatterns false čáry vypne; styl Elektro je nekreslí', () => {
    expect(lines(model, { ...view, surfacePatterns: false })).toEqual([]);
    const electro = Object.values(model.display.styles).find((s) => s.name === 'Elektro')!;
    expect(lines(model, { ...view, styleId: electro.id })).toEqual([]);
    expect(lines(model, { ...view, styleId: electro.id, surfacePatterns: true }).length).toBeGreaterThan(0);
  });
});
