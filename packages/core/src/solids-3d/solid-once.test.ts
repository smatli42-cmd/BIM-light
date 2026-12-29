// Objem 3D těles prvků s šikmou plochou (kontrola výstupů 2026-12-29): žádný prostor dvakrát, otvor vyříznutý.
import { describe, expect, it } from 'vitest';
import { slopedSlabMeshes } from '../flat-roof/solid.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { openingsOf } from '../opening/geometry.ts';
import { signedArea } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { slabOpeningsOf } from '../slab-opening/geometry.ts';
import { allWalls } from '../wall/queries.ts';
import { slabSolids } from './slab-solids.ts';

import { wallSolids, type Solid } from './solids.ts';

const sample = (key: string) => buildSample(findSample(key)!, sequentialIds());

/** Objem sítě trojúhelníků (m³) – u uzavřené sítě nezávisí na počátku. */
function meshM3(t: readonly number[]): number {
  let v = 0;
  for (let i = 0; i < t.length; i += 9) {
    const [a, b, c, d, e, f, g, h, k] = t.slice(i, i + 9) as [number, number, number, number, number, number, number, number, number]; // prettier-ignore
    v += a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g);
  }
  return v / 6e9;
}
const m3 = (solids: readonly Solid[]) =>
  solids.reduce(
    (sum, s) =>
      sum + meshM3(s.mesh ?? []) + s.slabs.reduce((v, b) => v + (shapeM2(b.shape) * (b.z1 - b.z0)) / 1e3, 0),
    0,
  );
const shapeM2 = (shape: Solid['slabs'][number]['shape']) =>
  shape.flat().reduce((v, r) => v + signedArea(r.map(([x, y]) => ({ x, y }))) / 1e6, 0);

describe('kontrola výstupů 2026-12-29: objem 3D těles', () => {
  it.each(['vikyr', 'dum'])('bok vikýře nezabere prostor dvakrát – %s', (key) => {
    const m = sample(key);
    // Čelo s okny má ve 3D navíc zateplení zalomené do ostění, které výkaz do objemu stěny nepočítá.
    const sides = allWalls(m).filter((w) => w.roofBase && !openingsOf(m, w.id).length);
    expect(sides.length).toBeGreaterThan(0);
    for (const w of sides) {
      const want = wallQuantities(m, w, 0).volume;
      expect(Math.abs(m3(wallSolids(m, w)) - want) / want, w.id).toBeLessThan(0.01);
    }
  });

  it('otvor v ploché střeše se spádem je ve 3D vyříznutý celou skladbou', () => {
    const m = sample('docasne-koty-prvky-2');
    const s = allSlabs(m).find((x) => slopedSlabMeshes(m, x) && slabOpeningsOf(m, x.id).length)!;
    const holes = slabOpeningsOf(m, s.id).map((o) => o.outline);
    expect(m3(slabSolids(m, s))).toBeCloseTo(21.333, 2);
    expect(m3(slabSolids(m, s, holes))).toBeCloseTo(20.973, 2);
  });

  it('otvor přes hřbet i kraj střechy: síť zůstane uzavřená a ubude přesně jeho objem', () => {
    const m = sample('docasne-koty-prvky-2');
    const s = allSlabs(m).find((x) => slopedSlabMeshes(m, x))!;
    const [a, c] = [s.outline[0]!, s.outline[2]!];
    const at = (u: number, v: number) => ({ x: a.x + (c.x - a.x) * u, y: a.y + (c.y - a.y) * v });
    const box = (u0: number, v0: number, u1: number, v1: number) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]; // prettier-ignore
    const moved = (t: readonly number[]) => t.map((x) => x + 50000);
    for (const hole of [box(0.3, 0.3, 0.7, 0.7), box(-0.1, 0.2, 0.2, 0.6)]) {
      const mesh = slopedSlabMeshes(m, s, [hole])!.flatMap((l) => l.mesh);
      // Objem neuzavřené sítě by se posunem počátku změnil.
      expect(meshM3(moved(mesh))).toBeCloseTo(meshM3(mesh), 4);
      expect(meshM3(mesh)).toBeLessThan(m3(slabSolids(m, s)) - 0.1);
    }
  });
});
