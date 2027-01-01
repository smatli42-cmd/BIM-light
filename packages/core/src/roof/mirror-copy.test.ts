// Zrcadlená kopie střechy (nález z kót na rám střešního okna, 1. 1. 2027): hrany obrysu jdou v kopii v opačném
// pořadí, a tak se musí přečíslovat i rovina střešního okna; dřív okno v kopii skočilo na protější rovinu.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { DORMER_PARTS } from '../dormer/types.ts';
import { dormerPart } from '../dormer/generate.ts';
import { fixture } from '../testing/fixture.ts';
import type { Roof } from './types.ts';

const P = 'fronta SO-2 / zrcadlená kopie střechy';
const MIRRORS = {
  'podle svislé osy': { a: vec(12000, 0), b: vec(12000, 1000) },
  'podle vodorovné osy': { a: vec(0, -2000), b: vec(1000, -2000) },
};
const image = (k: keyof typeof MIRRORS) => (p: Vec2) =>
  k === 'podle svislé osy' ? vec(24000 - p.x, p.y) : vec(p.x, -4000 - p.y);
const sorted = (pts: readonly Vec2[]) =>
  pts.map((p) => `${Math.round(p.x) + 0},${Math.round(p.y) + 0}`).sort();

function setup(shape: 'gable' | 'hip') {
  const f = fixture();
  const typeId = Object.values(f.model.roofTypes)[0]!.id;
  const roofId = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId, shape, slope: 45, refOffset: 800 },
    rect: { a: vec(0, 0), b: vec(10000, 8000) },
  })[0]!;
  const place = (x: number, y: number) =>
    f.run('roofWindow.place', { point: vec(x, y), template: 'stresni-kyvne-78x118' })[0]!;
  const copy = (sel: object, k: keyof typeof MIRRORS) =>
    f.run('selection.transform', { ...sel, mirror: MIRRORS[k], copy: true });
  return { f, roofId, place, copy };
}

describe(P, () => {
  for (const k of Object.keys(MIRRORS) as (keyof typeof MIRRORS)[])
    for (const shape of ['gable', 'hip'] as const)
      it(`${P} ${k} (${shape}): okna obou rovin leží v zrcadle originálu, originál stojí`, () => {
        const { f, roofId, place, copy } = setup(shape);
        const ids = [place(3500, 2000), place(6000, 6000)];
        const was = ids.map((id) => f.model.slabOpenings[id]!);
        const made = copy({ roofIds: [roofId], slabOpeningIds: ids }, k).flatMap(
          (id) => f.model.slabOpenings[id] ?? [],
        );
        expect(made).toHaveLength(2);
        made.forEach((o, i) => {
          expect(o.hostIds[0]).not.toBe(roofId);
          expect(sorted(o.outline)).toEqual(sorted(was[i]!.outline.map(image(k))));
          expect(o.roofPlace!.sill).toBeCloseTo(was[i]!.roofPlace!.sill);
          expect(f.model.slabOpenings[was[i]!.id]).toEqual(was[i]);
        });
      });

  it(`${P}: otvor a díly vikýře v kopii leží v zrcadle originálu`, () => {
    const { f, roofId, copy } = setup('gable');
    const k = 'podle svislé osy';
    const d = f.run('dormer.create', { roofId, edge: 0, along: 3500, eaveDistance: 600 })[0]!;
    const parts = DORMER_PARTS.map((key) => dormerPart(f.model, f.model.dormers[d]!, key)!);
    const ptsOf = (p: unknown) => {
      const q = p as { path?: { start: Vec2; end: Vec2 }; outline?: readonly Vec2[] };
      return q.path ? [q.path.start, q.path.end] : q.outline!;
    };
    const has = (id: Id, c: string) => f.model.elements[id]?.category === c;
    const ids = parts.map((p) => p.id);
    const was = sorted(parts.flatMap(ptsOf).map(image(k)));
    const made = copy(
      {
        roofIds: [roofId, ...ids.filter((id) => has(id, 'roof'))],
        wallIds: ids.filter((id) => has(id, 'wall')),
        slabOpeningIds: ids.filter((id) => f.model.slabOpenings[id]),
      },
      k,
    );
    const copies = made
      .flatMap((id) => f.model.elements[id] ?? f.model.slabOpenings[id] ?? [])
      .filter((e) => !('category' in e && e.category === 'roof' && !e.joinRoof));
    expect(copies).toHaveLength(parts.length);
    expect(sorted(copies.flatMap(ptsOf))).toEqual(was);
    const roof = copies.find((e) => 'category' in e && e.category === 'roof') as Roof;
    expect(made).toContain(roof.joinRoof!.roofId);
  });
});
