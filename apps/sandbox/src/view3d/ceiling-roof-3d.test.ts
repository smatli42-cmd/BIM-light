// Pokyn uživatele 2026-12-01 („Ano, dodělej“): otvor v napojeném stropu podkroví (půdní schody) se ve 3D
// vyřízne – těleso stropu má v otvoru díru přes všechny vrstvy.
import { describe, expect, it } from 'vitest';
import { vec, type Slab, type View } from '@bim-light/core';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { modelSolids } from './scene-model.ts';

/** Objem uzavřené sítě trojúhelníků (součet čtyřstěnů k počátku, normály ven). */
function meshVolume(mesh: readonly number[]): number {
  let v = 0;
  for (let i = 0; i + 8 < mesh.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = mesh.slice(i, i + 9) as number[] as [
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
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return v;
}

function scene() {
  const f = fixture();
  const roofType = Object.values(f.model.roofTypes).find((t) => t.mark === 'R1')!.id;
  const ceiling = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'ceiling')!.id;
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: roofType,
    rect: { a: vec(0, 0), b: vec(10000, 8000) },
    shape: 'gable',
    slope: 45,
    refOffset: 3000,
  });
  const [slabId] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: ceiling,
    rect: { a: vec(0, 3000), b: vec(10000, 5000) },
    topOffset: 5200,
  });
  f.run('slab.joinRoof', { slabId, roofId });
  const vol = () =>
    modelSolids(f.model, f.model.views[f.viewId] as View)
      .filter((s) => s.elementId === slabId)
      .reduce((a, s) => a + meshVolume(s.mesh ?? []), 0);
  return { f, slabId: slabId!, vol };
}

describe('pokyn uživatele 2026-12-01 / strop-strecha: otvor v napojeném stropu ve 3D', () => {
  it('strop-strecha: otvor 1200 × 700 (půdní schody) vyřízne těleso stropu přes celou tloušťku 214 mm', () => {
    const { f, slabId, vol } = scene();
    const full = vol();
    expect(full).toBeGreaterThan(0);
    f.run('slabOpening.create', {
      storeyId: f.storeyId,
      rect: { a: vec(6500, 3600), b: vec(7700, 4300) },
      slabIds: [slabId],
    });
    expect((f.model.elements[slabId] as Slab).roofJoin).toBeTruthy();
    expect(full - vol()).toBeCloseTo(1200 * 700 * 214, -4);
  });
});
