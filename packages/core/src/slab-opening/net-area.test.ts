// Revize 18-1: čistá plocha desky odečítá jen tu část otvoru, která v desce opravdu leží.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { slabThickness } from '../slab/geometry.ts';
import { getSlab } from '../slab/queries.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { slabNetArea } from './geometry.ts';

const slab = (f: Fixture, a: Vec2, b: Vec2) =>
  f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')!.id,
    rect: { a, b },
  })[0]!;
const hole = (f: Fixture, a: Vec2, b: Vec2) =>
  f.run('slabOpening.create', { storeyId: f.storeyId, rect: { a, b } })[0]!;
const net = (f: Fixture, id: string) => slabNetArea(f.model, getSlab(f.model, id));

describe('revize 18-1: čistá plocha desky s otvorem', () => {
  it('revize 18-1: otvor přes dvě desky se u každé odečte jen svou částí', () => {
    const f = fixture();
    const left = slab(f, vec(0, 0), vec(3000, 4000));
    const right = slab(f, vec(3000, 0), vec(6000, 4000));
    const id = hole(f, vec(2000, 1000), vec(4000, 3000));
    expect([...f.model.slabOpenings[id]!.hostIds].sort()).toEqual([left, right].sort());
    expect(net(f, left)).toBeCloseTo(12e6 - 2e6, 0);
    expect(net(f, right)).toBeCloseTo(12e6 - 2e6, 0);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 18-1: otvor přesahující okraj desky odečte jen část uvnitř', () => {
    const f = fixture();
    const id = slab(f, vec(0, 0), vec(6000, 4000));
    hole(f, vec(5000, 1000), vec(7000, 3000));
    expect(net(f, id)).toBeCloseTo(24e6 - 2e6, 0);
  });

  it('revize 18-1: malá deska pod velkým otvorem nemá zápornou ani nulovou plochu navíc', () => {
    const f = fixture();
    const big = slab(f, vec(0, 0), vec(6000, 4000));
    const small = slab(f, vec(6000, 0), vec(7000, 4000));
    hole(f, vec(4000, 1000), vec(6500, 3000));
    expect(net(f, big)).toBeCloseTo(24e6 - 4e6, 0);
    expect(net(f, small)).toBeCloseTo(4e6 - 1e6, 0);
  });

  it('revize 18-1: výkaz desek počítá čistou plochu a objem stejně', () => {
    const f = fixture();
    const a = slab(f, vec(0, 0), vec(3000, 4000));
    slab(f, vec(3000, 0), vec(6000, 4000));
    hole(f, vec(2000, 1000), vec(4000, 3000));
    const thickness = slabThickness(f.model, getSlab(f.model, a).typeId) / 1000;
    const [id] = f.run('schedule.create', { name: 'Desky', source: 'slabs', fields: ['netArea', 'volume'] });
    const t = computeSchedule(f.model, f.model.schedules[id as string]!);
    const items = t.rows.filter((r) => r.kind === 'item');
    const sum = (key: string) => items.reduce((a, r) => a + Number(r.cells[key]), 0);
    expect(sum('netArea')).toBeCloseTo(24 - 4, 2);
    expect(sum('volume')).toBeCloseTo((24 - 4) * thickness, 2);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
