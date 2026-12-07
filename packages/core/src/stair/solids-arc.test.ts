// 3D ramene po oblouku (K4a, navrh-schodiste-ai-2 2.8 – plochy dvojí křivosti po ploškách) pro obě strany
// otáčení a všechny čtyři konstrukce z knihovny (monolit, schodnicové, konzolové, boční schodnice): tělesa
// konečná, ve výšce schodiště, rovinné plošky; kontrola rozdílu K4a (pravá zatáčka a skládané konstrukce).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { allStairs } from './geometry.ts';
import { stairAllSolids } from './solids-all.ts';
import { testEditor } from './test-editor.ts';

const N = 'navrh-schodiste-ai-2 K4 / 2.8';

interface P {
  x: number;
  y: number;
  z: number;
}
const sub = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross = (a: P, b: P): P => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

function planar(f: readonly P[]): boolean {
  const [a, b, c] = f as [P, P, P];
  const n = cross(sub(b, a), sub(c, a));
  const l = Math.hypot(n.x, n.y, n.z) || 1;
  return f.every((p) => Math.abs((n.x * (p.x - a.x) + n.y * (p.y - a.y) + n.z * (p.z - a.z)) / l) < 0.5);
}

describe(`${N}: tělesa ramene po oblouku`, () => {
  for (const turn of ['left', 'right'] as const)
    it(`${N}: točité ${turn === 'left' ? 'doleva' : 'doprava'} – každá konstrukce z knihovny bez NaN, ve výšce, rovinné plošky`, () => {
      const e = testEditor();
      e.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
      const [id] = e.call<string[]>('stair.createPreset', {
        storeyId: e.storeyId,
        shape: 'curved',
        origin: vec(2000, 0),
        direction: 90,
        turn,
        width: 900,
        radius: 400,
      });
      const types = Object.keys(e.model().stairTypes);
      expect(types.length).toBe(4);
      for (const typeId of types) {
        e.call('stair.update', { stairId: id, typeId });
        const s = allStairs(e.model()).find((x) => x.id === id)!;
        const solids = stairAllSolids(e.model(), s);
        expect(solids.length).toBeGreaterThan(17);
        for (const x of solids)
          for (const f of x.faces) {
            for (const p of f) {
              expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
              expect(p.z).toBeGreaterThanOrEqual(-1e-6);
              expect(p.z).toBeLessThanOrEqual(3000 + 400);
            }
            if (f.length > 3) expect(planar(f)).toBe(true);
          }
      }
    });
});
