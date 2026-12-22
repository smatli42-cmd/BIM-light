// Předmět ze sítě ve 3D (STAV-tvary-3d T1 / 6): hladké normály z jádra, vyznačené hrany, ořez kvádrem.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry, createEmptyProject, Editor, itemShape, type Model } from '@bim-light/core';
import { MeshLambertMaterial } from 'three';
import { bowl, sphere } from '../../../../packages/core/src/testing/mesh-shapes.ts';
import { sequentialIds } from '../../../../packages/core/src/ids/index.ts';
import { drawnOf } from '../testing/scene-snapshot.ts';
import { clipSolids } from './clip.ts';
import { GpuScene } from './gpu-scene.ts';
import { keepSolids } from './item-mesh.ts';
import { itemSolids3d } from './item-solids.ts';
import { meshGeometry } from './mesh.ts';
import type { Solid } from './solids.ts';

const T = 'STAV-tvary-3d T1 / 6';

function solidsOf(mesh: ReturnType<typeof bowl>, mirrored = false): Solid[] {
  const newId = sequentialIds();
  const ed = new Editor(createEmptyProject(newId, 'Zkouška'), { registry: createCoreRegistry(), newId });
  const storeyId = Object.keys(ed.model.storeys)[0] as string;
  const r = ed.execute('item.place', { template: 'chair', storeyId, point: { x: 200, y: 0 } });
  if (!r.ok) throw new Error(r.error.message);
  const it = ed.model.items![r.created[0] as string]!;
  const boxes = [{ x: 100, y: 0, z: 0, dx: 200, dy: 200, dz: 200, role: 'body', mesh }];
  const shape = { width: 400, depth: 300, height: 300, boxes, plan: itemShape(ed.model, it)!.plan };
  const own = { ...it, mirrored, stale: { message: 'zkouška', shape } };
  const model: Model = { ...ed.model, items: { [it.id]: own } };
  return itemSolids3d(model, own);
}

/** Největší úhel mezi normálou v rohu a směrem od středu koule (°) a nejmenší skalární součin s trojúhelníkem. */
function shading(solids: Solid[], c: readonly [number, number, number]) {
  let worst = 0;
  for (const s of solids) {
    if (!s.mesh) continue;
    const geo = meshGeometry(s.mesh);
    const [p, n] = [geo.getAttribute('position'), geo.getAttribute('normal')];
    for (let i = 0; i < p.count; i++) {
      const d = [p.getX(i) * 1000 - c[0], p.getY(i) * 1000 - c[1], p.getZ(i) * 1000 - c[2]];
      const l = Math.hypot(...d);
      const dot = (d[0]! * n.getX(i) + d[1]! * n.getY(i) + d[2]! * n.getZ(i)) / l;
      worst = Math.max(worst, (Math.acos(Math.min(1, dot)) * 180) / Math.PI);
    }
  }
  return worst;
}

/** Objem uzavřeného tělesa z trojúhelníků (mm³). */
const volume = (m: readonly number[]) => {
  let v = 0;
  for (let i = 0; i + 8 < m.length; i += 9) {
    const [a, b, c, d, e, f, g, h, k] = m.slice(i, i + 9) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    v += a * (e * k - f * h) + b * (f * g - d * k) + c * (d * h - e * g);
  }
  return v / 6;
};

describe(T, () => {
  it(`${T}: koule má plynulé normály ven, i zrcadlený kus`, () => {
    const ball = sphere(100, { x: 200, y: 150, z: 100 });
    expect(shading(solidsOf(ball), [200, -150, 100])).toBeLessThan(2);
    expect(shading(solidsOf(ball, true), [200, -150, 100])).toBeLessThan(2);
  });

  it(`${T}: hrany ve 3D jsou jen vyznačené (okraj mísy), ne dílky sítě`, () => {
    const [s] = solidsOf(bowl({ x: 200, y: 150, z: 0 }));
    expect(s!.edges).toHaveLength(48 * 6);
  });

  it(`${T}: ořez kvádrem mísu uzavře (polovina objemu) a normály spočítá znovu`, () => {
    const solids = solidsOf(bowl({ x: 200, y: 150, z: 0 }));
    const half = clipSolids(solids, { min: { x: 200, y: -1000, z: -10 }, max: { x: 999, y: 999, z: 999 } });
    expect(volume(half[0]!.mesh!) / volume(solids[0]!.mesh!)).toBeCloseTo(0.5, 2);
    const n = meshGeometry(half[0]!.mesh!).getAttribute('normal');
    expect(n.count).toBe(half[0]!.mesh!.length / 3);
  });

  it('fronta 55-1: síť se stejnými trojúhelníky a jinými normálami se na kartě vymění', () => {
    const [smooth] = solidsOf(sphere(100, { x: 200, y: 150, z: 100 }));
    // Totéž pole bez hotových normál = síť po ořezu, který nic neuřízl.
    const plain = { ...smooth!, mesh: [...smooth!.mesh!] };
    const s = new GpuScene(new MeshLambertMaterial());
    const face = () => drawnOf(s).find((o) => o.type === 'Mesh')!.geometry;
    s.setContent([smooth!], [], []);
    const first = face();
    s.setContent([{ ...smooth! }], [], []);
    expect(face()).toBe(first);
    s.setContent([plain], [], []);
    expect(face()).not.toBe(first);
    expect(keepSolids([smooth!], [plain])[0]).toBe(plain);
  });
});
