// Kus desky v náhledu předmětu (uživatel 2026-12-22: „bylo by dobré, kdyby to bylo vidět i v náhledu v knihovně, že by
// tam byla i deska“; akceptační list docs/STAV-predmet.md, Osazení 11–12).
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../../covering/polygon.ts';
import { fixture } from '../../testing/fixture.ts';
import { ITEM_TEMPLATES } from '../types.ts';
import { fullParams, templateOf } from '../templates/index.ts';
import { previewCounter, seatedPicture } from './preview.ts';
import { faceHeight, seatedShape } from './shape.ts';
import type { Seating } from './types.ts';

const N = 'základ 19 osazení';
const bowl = templateOf('washbasinTop');
const P = fullParams(bowl, {});
const counter = (seating?: Seating) => previewCounter(bowl, { ...(seating && { seating }) }, P)!;
const area = (c: { polygons: Parameters<typeof polygonsArea>[0] }) => polygonsArea(c.polygons);

describe(`${N} 11: deska v náhledu`, () => {
  it(`${N} 11: na desku – deska pod mísou, otvor jen pro odpad`, () => {
    const c = counter();
    expect(c).toMatchObject({ kind: 'top', z0: -38, z1: 0 });
    // Řez vede otvorem odpadu ⌀ 45.
    expect(c.front).toHaveLength(2);
    expect(c.front[1]!.lo - c.front[0]!.hi).toBeCloseTo(45, 0);
  });

  it(`${N} 11: zapuštěná – mísa prochází otvorem, míra nad deskou desku posune`, () => {
    const [at20, flush] = [counter({ kind: 'recessed', above: 20 }), counter({ kind: 'recessed', above: 0 })];
    expect(at20.z1).toBeCloseTo(120, 6);
    expect(flush.z1).toBeCloseTo(140, 6);
    expect(at20.front[1]!.lo - at20.front[0]!.hi).toBeGreaterThan(470);
    expect(area(flush)).toBeLessThan(area(at20));
  });

  it(`${N} 11: pod deskou – deska leží na okraji mísy, otvor je menší než mísa`, () => {
    const c = counter({ kind: 'under' });
    const s = seatedShape(bowl, { seating: { kind: 'under' } }, P);
    expect(c.z0).toBeCloseTo(faceHeight(s), 6);
    const gap = c.front[1]!.lo - c.front[0]!.hi;
    expect(gap).toBeGreaterThan(400);
    expect(gap).toBeLessThan(500);
  });

  it(`${N} 11: přesah desky je malý a kolem celého předmětu`, () => {
    const c = counter({ kind: 'recessed' });
    expect(c.front[0]!.lo).toBeCloseTo(-75, 0);
    expect(c.front[1]!.hi).toBeCloseTo(575, 0);
    expect(c.side[0]!.lo).toBeCloseTo(-75, 0);
  });

  it(`${N} 11: desku mají právě předměty s osazením, každé jejich osazení má otvor a díly`, () => {
    for (const id of ITEM_TEMPLATES) {
      const t = templateOf(id);
      const p = fullParams(t, {});
      if (!t.seating) expect(seatedPicture(t, {}, p), id).toBeNull();
      for (const kind of t.seating?.kinds ?? []) {
        const pic = seatedPicture(t, { seating: { kind } }, p)!;
        expect(pic.counter.kind, id).toBe(kind);
        expect(pic.parts.length, id).toBeGreaterThan(0);
        expect(pic.counter.front.length, `${id} ${kind}`).toBeGreaterThan(1);
      }
    }
  });

  it(`${N} 12: náhled nemění model, míry ani otvory předmětu`, () => {
    const f = fixture();
    const [id] = f.run('item.place', {
      ...{ template: 'washbasinTop', storeyId: f.storeyId, point: { x: 0, y: 0 } },
      mount: { kind: 'free' },
    });
    const before = JSON.stringify(f.model);
    const shape = JSON.stringify(seatedShape(bowl, {}, P));
    seatedPicture(bowl, f.model.itemTypes[f.model.items[id!]!.typeId]!, f.model.items[id!]!.params);
    expect(JSON.stringify(f.model)).toBe(before);
    expect(JSON.stringify(seatedShape(bowl, {}, P))).toBe(shape);
  });
});
