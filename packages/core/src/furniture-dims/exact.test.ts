// Dočasné kóty nábytku – přesnost u šikmých překážek a společné díly sestavy (kontrola rozdílu 2026-12-22;
// akceptační list docs/STAV-interier.md, Dočasné kóty nábytku 2 a 3).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { furnitureGaps } from './obstacles.ts';
import { cabinetPart, dimPiece } from './piece.ts';

const T = 'STAV-interier / dočasné kóty nábytku';
const BOX = { width: 600, height: 870, depth: 600, plinth: 100 };

function scene() {
  const f = fixture();
  room(f, 6000, 6000);
  const cabinet = (x: number, y: number, extra = {}) =>
    f.run('cabinet.create', { storeyId: f.storeyId, point: vec(x, y), ...BOX, ...extra })[0]!;
  const gap = (id: string, side: string) =>
    furnitureGaps(f.model, dimPiece(f.model, id)!).find((g) => g.side === side);
  const assembly = (memberIds: string[]) => {
    f.run('assembly.create', { memberIds, name: 'Linka' });
    return Object.keys(f.model.furnitureAssemblies)[0]!;
  };
  return { f, cabinet, gap, assembly };
}

describe(`${T} 2: šikmá překážka`, () => {
  it.each([30, 45, 60])('kus natočený o %s° s hodnotou 0 se rohem přesně dotkne stěny', (angle) => {
    const { f, cabinet } = scene();
    const id = cabinet(2500, 2500, { angle });
    expect(f.editor.execute('furniture.setDistance', { elementId: id, side: 'left', value: 0 }).ok).toBe(
      true,
    );
    const xs = cabinetPart(f.model, f.model.cabinets[id]!).outline.flatMap((p) => [p.x, p.y]);
    expect(Math.min(...xs)).toBeCloseTo(0, 3);
  });
});

describe(`${T} 3: co jde se sestavou`, () => {
  it('deska ležící i na cizí skříňce se se sestavou neposune, měří se proto od členů', () => {
    const { f, cabinet, gap, assembly } = scene();
    const [a, b, other] = [cabinet(2000, 2000), cabinet(2600, 2000), cabinet(3200, 2000)];
    f.run('worktop.create', { cabinetIds: [a, b, other] });
    const asm = assembly([a, b]);
    expect(gap(asm, 'left')?.value).toBeCloseTo(2000, 3);
    expect(gap(asm, 'front')?.value).toBeCloseTo(2000, 3);
    expect(f.editor.execute('furniture.setDistance', { elementId: asm, side: 'left', value: 1800 }).ok).toBe(
      true,
    );
    expect(gap(asm, 'left')?.value).toBeCloseTo(1800, 3);
  });

  it('pracovní deska na celé sestavě měří stejně jako sestava, i s krycím bokem', () => {
    const { f, cabinet, gap, assembly } = scene();
    const [a, b] = [cabinet(2000, 2000), cabinet(2600, 2000)];
    const [top] = f.run('worktop.create', { cabinetIds: [a, b] });
    const asm = assembly([a, b]);
    f.run('assembly.addSharedPart', { assemblyId: asm, kind: 'sideCover' });
    for (const side of ['left', 'right', 'front', 'back'])
      expect(gap(top!, side)?.value, side).toBeCloseTo(gap(asm, side)!.value, 3);
  });
});
