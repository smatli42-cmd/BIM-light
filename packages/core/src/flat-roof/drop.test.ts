// Plochá střecha změněná na jinou funkci (revize 24. 12., bod 12 / RV-96): vpusti a kačírkový pás zmizí, Zpět je vrátí.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { getSlab } from '../slab/queries.ts';
import { fixture } from '../testing/fixture.ts';
import { flatRoofType } from './recipe.ts';

const N = 'revize 12-24 RV-96';

function roof() {
  const f = fixture();
  const [id = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId: flatRoofType(f), topOffset: 3000 },
    rect: { a: vec(0, 0), b: vec(12000, 8000) },
  });
  f.run('drain.place', { slabId: id, points: [vec(3000, 4000), vec(9000, 4000)] });
  f.run('slab.setEdgeStrip', { slabId: id, width: 500 });
  const def = Object.values(f.model.schedules).find((d) => d.source === 'drains')!;
  const drains = () =>
    computeSchedule(f.model, def)
      .rows.filter((r) => r.kind === 'item')
      .reduce((n, r) => n + Number(r.cells['count'] ?? 0), 0);
  return { f, id, drains };
}

describe(N, () => {
  it(`${N}: nosná deska nemá vpusti ani pás, příkaz to řekne a Zpět je vrátí`, () => {
    const { f, id, drains } = roof();
    expect(drains()).toBe(2);
    const r = f.editor.execute('slab.update', { slabIds: [id], slabFunction: 'structure' });
    expect(r.ok && r.notes?.join()).toMatch(/vpusti \(2\) a kačírkový pás/);
    expect(drains()).toBe(0);
    expect(getSlab(f.model, id).edgeStrip).toBeUndefined();
    expect(checkIntegrity(f.model)).toEqual([]);
    f.editor.undo();
    expect(drains()).toBe(2);
    expect(getSlab(f.model, id).edgeStrip?.width).toBe(500);
  });

  it(`${N}: změna jiné vlastnosti střechy vpusti nechá a nic nehlásí`, () => {
    const { f, id, drains } = roof();
    const r = f.editor.execute('slab.update', { slabIds: [id], topOffset: 3100 });
    expect(r.ok && (r.notes ?? [])).toEqual([]);
    expect(drains()).toBe(2);
  });
});
