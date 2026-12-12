import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import type { Wall } from '../wall/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { insideRing } from '../covering/clip-line.ts';
import { elementFaces, faceArea, type ElementFace } from './faces.ts';

/** Materiál vrstvy, ve které leží bod 1 mm pod lícem uprostřed délky (skutečný líc podle geometrie vrstev). */
function layerUnderFace(f: Fixture, wallId: string, face: ElementFace) {
  const g = wallGeometry(f.model, f.model.elements[wallId] as Wall);
  const mid = face.region.flatMap((r) => r.outer.map((p) => p.x));
  const u = (Math.min(...mid) + Math.max(...mid)) / 2;
  const p = { x: face.origin.x + u * face.eu.x - face.n.x, y: face.origin.y + u * face.eu.y - face.n.y };
  return g.layers.find((l) => l.polygons.some((r) => insideRing(p, r)))?.span.layer.materialId;
}

const cases: [string, Vec2, Vec2, 'left' | 'right'][] = [
  ['zleva doprava, strana vlevo', { x: 0, y: 0 }, { x: 6000, y: 0 }, 'left'],
  ['zprava doleva, strana vlevo', { x: 6000, y: 0 }, { x: 0, y: 0 }, 'left'],
  ['zleva doprava, strana vpravo', { x: 0, y: 0 }, { x: 6000, y: 0 }, 'right'],
  ['svisle zdola nahoru, strana vpravo', { x: 0, y: 0 }, { x: 0, y: 6000 }, 'right'],
];

describe('navrh-povrchove-srafy 4.4 a 6.1 (P5): plochy stěny – materiál krajní vrstvy podle strany', () => {
  it.each(cases)(
    'Obvodová zateplená 465 %s: líc ref i opp má materiál vrstvy, která na té straně leží',
    (_, a, b, side) => {
      const f = fixture();
      const id = f.line(a, b, { typeId: f.type('Obvodová zateplená 465'), side });
      const faces = elementFaces(f.model, f.model.elements[id]!);
      expect(faces.map((x) => x.key)).toEqual(['ref', 'opp']);
      expect(new Set(faces.map((x) => x.layerMaterialId)).size).toBe(2);
      for (const face of faces) expect(face.layerMaterialId).toBe(layerUnderFace(f, id, face));
    },
  );

  it('líc 6 × výška stěny bez okna: počátek v levém dolním rohu při pohledu na líc, plocha = délka × výška', () => {
    const f = fixture();
    const id = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const wall = f.model.elements[id] as Wall;
    for (const face of elementFaces(f.model, wall)) {
      // Osa u míří při pohledu proti normále doprava: u × v = normála ven.
      const cross = { x: face.eu.y * face.ev.z, y: -face.eu.x * face.ev.z };
      expect(cross.x * face.n.x + cross.y * face.n.y).toBeCloseTo(1);
      const xs = face.region.flatMap((r) => r.outer.map((p) => p.x));
      expect(Math.min(...xs)).toBeCloseTo(0);
      expect(faceArea(face)).toBeGreaterThan(6 * 2);
    }
  });
});
