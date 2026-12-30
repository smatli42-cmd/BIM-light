// Doplněno podle schválných chyb (revize 30. 12. 2026): výška atiky v přehledu, plech bez střechy, těleso plechu
// ve 3D a průřez žlabu nehlídal žádný test.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { gutterSection } from '../roof-edge/profiles.ts';
import { polygonArea, signedArea } from '../slab/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import type { Wall } from '../wall/types.ts';
import { copingMesh, copingShape } from './coping.ts';
import { parapetRoof } from './recipe.ts';
import { wallCopingReport } from './report.ts';

const N = 'STAV-plocha-strecha P2';

/** Objem sítě trojúhelníků (mm³); správně orientovaná uzavřená síť ho má kladný. */
function volume(mesh: readonly number[]): number {
  let v = 0;
  for (let i = 0; i < mesh.length; i += 9) {
    const [ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0, cx = 0, cy = 0, cz = 0] = mesh.slice(i, i + 9);
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return v;
}

describe(`${N}: přehled atiky a oplechování`, () => {
  it(`${N} 1: výška atiky nad povrchem je nejmenší hodnota po délce hrany`, () => {
    const f = fixture();
    const r = parapetRoof(f, 1000);
    for (const id of r.wallIds) {
      const [p, ...rest] = wallCopingReport(f.model, f.wall(id)).parapet;
      expect(rest).toEqual([]);
      // Koruna +4,300, povrch u hrany +3,720 (vpusť) + spád: nejvýš +3,800 v rohu.
      expect(p).toMatchObject({ slabId: r.slabId, aboveSurface: 500 });
    }
  });

  it(`${N} 3: plech stěny, která se potom ohne, zmizí a přehled řekne proč; rovná stěna důvod nemá`, () => {
    const f = fixture();
    const height = { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 1000 } };
    const path = { kind: 'line', start: vec(0, 0), end: vec(4000, 0) };
    const [id = ''] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path,
      height,
    });
    expect(wallCopingReport(f.model, f.wall(id)).problem).toBeNull();
    f.run('wall.setCoping', { wallIds: [id], coping: {} });
    expect(wallCopingReport(f.model, f.wall(id)).problem).toBeNull();
    const taper = { ...f.wall(id), taper: { side: 'ref', offset: 50 } } as unknown as Wall;
    const attached = { ...f.wall(id), roofAttach: { roofIds: ['x'], offset: 0 } } as unknown as Wall;
    for (const w of [taper, attached]) {
      expect(copingShape(f.model, w)).toBeNull();
      expect(wallCopingReport(f.model, w).problem).toMatch(/jen přímá stěna s rovným vrškem/);
    }
  });

  it(`${N} 3: volně stojící stěna má plech s oběma přesahy a spádem k protilehlému líci, oblouk ho odmítne`, () => {
    const f = fixture();
    const typeId = f.type('Zdivo 300');
    const height = { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 1000 } };
    const wall = (path: Record<string, unknown>) =>
      f.run('wall.create', { storeyId: f.storeyId, typeId, path, height })[0]!;
    const id = wall({ kind: 'line', start: vec(0, 0), end: vec(4000, 0) });
    f.run('wall.setCoping', { wallIds: [id], coping: { outside: 60, inside: 30, slope: 3 } });
    const s = copingShape(f.model, f.wall(id))!;
    const sheet = s.prisms[0]!.quad;
    expect(polygonArea(sheet)).toBeCloseTo(4000 * 390, 0);
    // Bez střechy je vnitřní líc ten protilehlý referenční čáře (y = 0): vně 60, uvnitř 300 + 30.
    const reach = [Math.min(...sheet.map((p) => p.y)), Math.max(...sheet.map((p) => p.y))];
    expect(reach.map((y) => Math.round(Math.abs(y))).sort((a, b) => a - b)).toEqual([60, 330]);
    expect(s.outerTop).toBeGreaterThan(s.innerTop);
    const arc = wall({ kind: 'arc', start: vec(0, 5000), end: vec(4000, 5000), bulge: 0.4 });
    expect(() => f.run('wall.setCoping', { wallIds: [arc], coping: {} })).toThrow(/jen přímá stěna/);
  });

  it(`${N} 3: těleso plechu ve 3D je uzavřené a má objem desky a dvou nosů`, () => {
    const f = fixture();
    const r = parapetRoof(f, 1000);
    for (const id of r.wallIds) {
      f.run('wall.setCoping', { wallIds: [id], coping: {} });
      const s = copingShape(f.model, f.wall(id))!;
      const expected = s.prisms.reduce((v, p) => v + polygonArea(p.quad) * (p.to - p.from), 0);
      expect(volume(copingMesh(s).mesh)).toBeCloseTo(expected, -1);
    }
  });
});

describe('STAV-strechy P3 / 5: průřez žlabu', () => {
  it('STAV-strechy P3 / 5: hranatý i půlkulatý žlab má plech 1 mm po celém obvodu', () => {
    const box = gutterSection({ shape: 'box', size: 120 } as never, 30, 10);
    // Dvě stěny 84 mm a dno 118 mm mezi nimi.
    expect(Math.abs(signedArea(box))).toBeCloseTo(84 * 2 + 118, 6);
    expect([Math.min(...box.map((p) => p.x)), Math.max(...box.map((p) => p.x))]).toEqual([30, 150]);
    const round = gutterSection({ shape: 'round', size: 125 } as never, 30, 10);
    // Půlkruh Ø 125 mínus Ø 123; mnohoúhelník o 12 stranách je o necelá 2 % menší.
    expect(Math.abs(signedArea(round)) / ((Math.PI / 2) * (62.5 ** 2 - 61.5 ** 2))).toBeCloseTo(0.99, 1);
    expect(Math.max(...round.map((p) => p.y))).toBeCloseTo(10, 6);
    expect(Math.min(...round.map((p) => p.y))).toBeCloseTo(10 - 62.5, 6);
  });
});
