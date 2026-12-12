import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { elementFaces, facePoint, type ElementFace } from './faces.ts';
import { elementFaceAt } from './pick.ts';

/** Bod uprostřed obdélníku oblasti plochy, `off` mm před lícem. */
function middle(f: ElementFace, off = 0): Vec3 {
  const pts = f.region.flatMap((r) => r.outer);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const p = facePoint(f, {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  });
  return { x: p.x + f.n.x * off, y: p.y + f.n.y * off, z: p.z + f.n.z * off };
}

function roofModel() {
  const f = fixture();
  const typeId = Object.values(f.model.roofTypes).find((t) => t.mark === 'R1')!.id;
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 8000, y: 5000 } },
    shape: 'gable',
    slope: 30,
    overhang: 400,
    refOffset: 3000,
  });
  return { f, roof: f.model.elements[roofId!]! };
}

describe('navrh-povrchove-srafy 4.7 (Rozhodl Code 20): plocha pod bodem zásahu ve 3D', () => {
  it('stěna: zásah na líci ref / opp s normálou plochy vrátí tu stranu; horní hrana stěny (normála nahoru) nic', () => {
    const f = fixture();
    const id = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const el = f.model.elements[id]!;
    for (const face of elementFaces(f.model, el)) {
      expect(elementFaceAt(f.model, el, middle(face, 1), face.n)?.key).toBe(face.key);
      expect(elementFaceAt(f.model, el, middle(face), null)?.key).toBe(face.key);
    }
    const top = { ...middle(elementFaces(f.model, el)[0]!), z: 3000 };
    expect(elementFaceAt(f.model, el, top, { x: 0, y: 0, z: 1 })).toBeNull();
  });

  it('stěna: bod 1 m před lícem (jiný prvek) plochu nemá', () => {
    const f = fixture();
    const id = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const el = f.model.elements[id]!;
    const face = elementFaces(f.model, el)[0]!;
    expect(elementFaceAt(f.model, el, middle(face, 1000), face.n)).toBeNull();
  });

  it('sedlová střecha: každá rovina se trefí svou normálou, i když bod leží blízko hřebene', () => {
    const { f, roof } = roofModel();
    const planes = elementFaces(f.model, roof);
    expect(planes.length).toBe(2);
    for (const face of planes) expect(elementFaceAt(f.model, roof, middle(face), face.n)?.key).toBe(face.key);
  });
});
