// Předmět ve 3D (STAV-predmety P1, akceptační list 6).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { itemSolids } from './solids.ts';

const N = 'STAV-predmety P1 6';

describe(N, () => {
  it(`${N}: židle – tělesa z kvádrů šablony, výška do 850, materiál role podle typu`, () => {
    const f = fixture();
    const [id] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: vec(0, 0) });
    const it0 = f.model.items[id as string]!;
    const solids = itemSolids(f.model, it0);
    expect(solids.length).toBeGreaterThan(2);
    const zs = solids.flatMap((s) => s.faces.flat().map((v) => v.z));
    expect(Math.min(...zs)).toBeCloseTo(0);
    expect(Math.max(...zs)).toBeCloseTo(850);
    const type = f.model.itemTypes[it0.typeId]!;
    expect(solids.some((s) => s.materialId === type.materials[s.role])).toBe(true);
  });

  it(`${N}: posun kusu posune tělesa`, () => {
    const f = fixture();
    const [id] = f.run('item.place', { template: 'table', storeyId: f.storeyId, point: vec(0, 0) });
    const a = itemSolids(f.model, f.model.items[id as string]!);
    f.run('item.update', { itemId: id, point: vec(1000, 0) });
    const b = itemSolids(f.model, f.model.items[id as string]!);
    const minX = (xs: typeof a) => Math.min(...xs.flatMap((s) => s.faces.flat().map((v) => v.x)));
    expect(minX(b) - minX(a)).toBeCloseTo(1000);
  });
});
