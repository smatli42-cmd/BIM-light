import { describe, expect, it } from 'vitest';
import { buildSample, findAppearance, findSample, sequentialIds, type Model } from '@bim-light/core';
import { modelSolids } from './scene-model.ts';
import { paintedFaceSheets, surfaceColorSolids } from '@bim-light/core/solids-3d';

const sample = (key: string) => buildSample(findSample(key)!, sequentialIds());
const colorOf = (m: Model, id: string) => findAppearance(m.display, id)!.color.toLowerCase();

describe('navrh-povrchove-srafy Rozhodl Code 23: barvu plochy ve 3D určuje povrch', () => {
  it('přetřený štít (Lícová cihla červená) má ve 3D plochu v barvě cihly, ne barvu materiálu vrstvy', () => {
    const m = sample('povrchove-srafy');
    const view = Object.values(m.views3d)[0]!;
    const wall = Object.values(m.elements).find((e) => e.category === 'wall' && e.surfaces)!;
    const solids = surfaceColorSolids(m, modelSolids(m, view));
    const sheets = paintedFaceSheets(m, solids).filter((s) => s.roomId === wall.id);
    expect(sheets.length).toBeGreaterThan(0);
    expect(new Set(sheets.map((s) => s.color.toLowerCase()))).toEqual(
      new Set([colorOf(m, 'povrch.cihla-cervena')]),
    );
    expect(sheets.every((s) => s.positions.length > 0 && s.positions.length % 9 === 0)).toBe(true);
  });

  it('střecha přetřená plechem antracit (knihovna povrchů) má ve 3D barvu plechu, ne krytiny', () => {
    const m = sample('knihovna-materialu');
    const view = Object.values(m.views3d)[0]!;
    const roof = Object.values(m.elements).find((e) => e.category === 'roof')!;
    const solids = surfaceColorSolids(m, modelSolids(m, view));
    const sheets = paintedFaceSheets(m, solids).filter((s) => s.roomId === roof.id);
    expect(sheets.length).toBeGreaterThan(0);
    for (const s of sheets) expect(s.color.toLowerCase()).toBe(colorOf(m, 'povrch.falc-antracit'));
  });

  it('materiál s výchozím povrchem: těleso vrstvy má barvu povrchu; bez povrchu barvu materiálu', () => {
    const m = sample('povrchove-srafy');
    const view = Object.values(m.views3d)[0]!;
    const raw = modelSolids(m, view);
    const solids = surfaceColorSolids(m, raw);
    raw.forEach((r, i) => {
      const mat = r.materialId ? m.materials[r.materialId] : undefined;
      const look = mat?.appearanceId ? findAppearance(m.display, mat.appearanceId) : undefined;
      const want = look && r.color === mat?.color ? look.color : r.color;
      expect(solids[i]!.color).toBe(want);
    });
    expect(solids.some((s, i) => s.color !== raw[i]!.color)).toBe(true);
  });

  it('nepřetřený model nemá žádné plochy přetření', () => {
    const m = sample('dum');
    const view = Object.values(m.views3d)[0]!;
    expect(paintedFaceSheets(m, surfaceColorSolids(m, modelSolids(m, view)))).toEqual([]);
  });
});
