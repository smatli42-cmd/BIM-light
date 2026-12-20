// E4f / 1 (docs/STAV-nabytek-e4f.md): výřez vodorovného dílce se v půdorysu kreslí jako otvor v dílci –
// obrys výřezu perem dílce, ne pomocnou čarou editoru. Výřez u hrany je zářez ve vnějším obrysu.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import type { Cabinet } from './types.ts';

function cabinetWithCut(x: number, y: number) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 800, depth: 600 },
  });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const top = c().boards.find((b) => b.gen === 'top')!;
  f.run('cutout.add', { cabinetId: id, boardId: top.id, x, y, width: 150, depth: 90, radius: 0 });
  const plan = drawCabinetEditorView(f.model, id as string, 'plan').primitives;
  return { plan, top: c().boards.find((b) => b.id === top.id)! };
}

const rings = (ps: readonly Primitive[], boardId: string) =>
  ps.filter((p) => p.kind === 'line' && p.source.role === `dílec ${boardId}`) as Extract<
    Primitive,
    { kind: 'line' }
  >[];

const box = (pts: readonly { x: number; y: number }[]) => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)].map(Math.round);
};

describe('E4f / 1: výřez dílce v půdorysu skříně', () => {
  it('E4f / 1: otvor uprostřed horní desky = druhý uzavřený obrys 150 × 90 se stejným perem', () => {
    const { plan, top } = cabinetWithCut(400, 250);
    const rs = rings(plan, top.id);
    expect(rs).toHaveLength(2);
    expect(rs.every((r) => r.closed && r.stroke === rs[0]!.stroke)).toBe(true);
    expect(rs.map((r) => box(r.points)).sort((a, b) => a[0]! - b[0]!)[0]).toEqual([150, 90]);
  });

  it('E4f / 1: výřez se středem na zadní hraně = zářez ve vnějším obrysu (jeden obrys s více vrcholy)', () => {
    const { plan, top } = cabinetWithCut(400, 582);
    const rs = rings(plan, top.id);
    expect(rs).toHaveLength(1);
    expect(rs[0]!.points.length).toBeGreaterThanOrEqual(8);
  });
});

describe('E4f / 1: výřez svislého dílce v pohledu editoru', () => {
  it('E4f / 1: výřez zad je v pohledu čela vidět jako obrys otvoru (kreslí ho jádro, ne pomůcka editoru)', () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      ...{ width: 1000, height: 800, depth: 600 },
    });
    const back = (f.model.cabinets[id as string] as Cabinet).boards.find((b) => b.gen === 'back')!;
    const before = drawCabinetEditorView(f.model, id as string, 'front').primitives.length;
    f.run('cutout.add', {
      cabinetId: id,
      boardId: back.id,
      x: 400,
      y: 300,
      width: 150,
      depth: 90,
      radius: 0,
    });
    const after = drawCabinetEditorView(f.model, id as string, 'front').primitives.length;
    expect(after - before).toBe(4);
  });
});
