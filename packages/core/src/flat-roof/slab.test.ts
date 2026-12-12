import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import { getSlab } from '../slab/queries.ts';
import { slabLevels } from '../slab/geometry.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { flatRoofType } from './recipe.ts';
import { layerBoundsAt, slabTopAt } from './slab.ts';

const N = 'STAV-plocha-strecha P1';

/** Deska ploché střechy 12 × 8 m, horní líc v nejnižším místě +3 000 nad podlažím. */
function roof(f: Fixture): string {
  const typeId = flatRoofType(f);
  const [id] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId,
    rect: { a: vec(0, 0), b: vec(12000, 8000) },
    topOffset: 3000,
  });
  return id!;
}
const query = (f: Fixture, slabId: string) => {
  const r = f.editor.query('slab.drainage', { slabId });
  if (!r.ok) throw new Error(r.error.message);
  return r.data as {
    lowest: number;
    highest: number;
    ridges: unknown[];
    valleys: unknown[];
    arrows: { slope: number }[];
    problem: string | null;
    volume: number;
    minThickness: number;
    maxThickness: number;
  };
};

describe(`${N}: deska s funkcí Střecha a spádová vrstva`, () => {
  it(`${N} 1: jedna vpusť uprostřed, 2 % – u vpusti zadaná výška, v rohu +120, spodek rovný`, () => {
    const f = fixture();
    const id = roof(f);
    const s0 = getSlab(f.model, id);
    expect(s0.slabFunction).toBe('roof');
    f.run('drain.place', { slabId: id, points: [vec(6000, 4000)] });
    const s = getSlab(f.model, id);
    expect(s.drainage).toEqual({ mode: 'drains', slope: 2 });
    const top = slabLevels(f.model, s).top;
    expect(slabTopAt(f.model, s, vec(6000, 4000))).toBeCloseTo(top);
    expect(slabTopAt(f.model, s, vec(0, 0))).toBeCloseTo(top + 120);
    // Vrstvy odspodu: omítka, ŽB, EPS (spádová), štěrk.
    const [b0, , , epsTop, gravelTop] = layerBoundsAt(f.model, s, vec(0, 0));
    const [b1, , , epsLow] = layerBoundsAt(f.model, s, vec(6000, 4000));
    expect(b0).toBeCloseTo(b1!);
    expect(epsTop! - epsLow!).toBeCloseTo(120);
    expect(gravelTop! - epsTop!).toBeCloseTo(50);
    const q = query(f, id);
    expect(q.highest - q.lowest).toBeCloseTo(120);
    expect(q.arrows.map((a) => a.slope)).toEqual([2, 2, 2, 2]);
    expect(q.minThickness).toBe(100);
    expect(q.maxThickness).toBeCloseTo(220);
  });

  it(`${N} 2: dvě vpusti – hřbet v polovině (+60 na ose), úžlabí ke každé vpusti`, () => {
    const f = fixture();
    const id = roof(f);
    f.run('drain.place', { slabId: id, points: [vec(3000, 4000), vec(9000, 4000)] });
    const s = getSlab(f.model, id);
    const top = slabLevels(f.model, s).top;
    expect(slabTopAt(f.model, s, vec(6000, 4000)) - top).toBeCloseTo(60);
    const q = query(f, id);
    expect(q.ridges).toHaveLength(1);
    expect(q.valleys.length).toBeGreaterThanOrEqual(4);
  });

  it(`${N} 3: rovina se směrem 0° – nejnižší vpravo, vlevo o 240 výš, bez hřbetů a úžlabí`, () => {
    const f = fixture();
    const id = roof(f);
    f.run('slab.setDrainage', { slabIds: [id], mode: 'plane', direction: 0 });
    const s = getSlab(f.model, id);
    expect(slabTopAt(f.model, s, vec(0, 4000)) - slabTopAt(f.model, s, vec(12000, 4000))).toBeCloseTo(240);
    const q = query(f, id);
    expect(q.ridges).toHaveLength(0);
    expect(q.valleys).toHaveLength(0);
    // Objem klínů: 12 × 8 m × (0,1 + 0,24 / 2) m.
    expect(q.volume).toBeCloseTo(96 * 0.22, 2);
  });

  it(`${N} RC 1: nejmenší tloušťka z desky – horní líc v nejnižším místě stojí, spodek klesne`, () => {
    const f = fixture();
    const id = roof(f);
    const before = slabLevels(f.model, getSlab(f.model, id));
    f.run('slab.setDrainage', { slabIds: [id], mode: 'plane', minThickness: 160 });
    const after = slabLevels(f.model, getSlab(f.model, id));
    expect(after.top).toBe(before.top);
    expect(after.bottom).toBe(before.bottom - 60);
  });

  it(`${N} RC 2: bez spádové vrstvy nebo bez funkce Střecha deska spád nemá a dotaz řekne proč`, () => {
    const f = fixture();
    const id = roof(f);
    f.run('drain.place', { slabId: id, points: [vec(6000, 4000)] });
    f.run('slab.update', { slabIds: [id], slabFunction: 'structure' });
    expect(query(f, id).problem).toBe('deska nemá funkci Střecha');
    expect(slabTopAt(f.model, getSlab(f.model, id), vec(0, 0))).toBe(
      slabLevels(f.model, getSlab(f.model, id)).top,
    );
    expect(f.editor.execute('drain.place', { slabId: id, points: [vec(1000, 1000)] }).ok).toBe(false);
  });

  it(`${N} 8: vpusť mimo desku je chyba; posun desky ji vezme s sebou, smazání desky ji smaže`, () => {
    const f = fixture();
    const id = roof(f);
    expect(f.editor.execute('drain.place', { slabId: id, points: [vec(13000, 4000)] }).ok).toBe(false);
    const [d] = f.run('drain.place', { slabId: id, points: [vec(6000, 4000)] });
    f.run('slab.move', { slabIds: [id], vector: vec(1000, 0) });
    expect(f.model.drains[d!]!.point).toEqual(vec(7000, 4000));
    expect(f.editor.execute('drain.move', { drainIds: [d], vector: vec(9000, 0) }).ok).toBe(false);
    f.run('drain.move', { drainIds: [d], vector: vec(-500, 500) });
    expect(f.model.drains[d!]!.point).toEqual(vec(6500, 4500));
    expect(checkIntegrity(f.model)).toEqual([]);
    f.run('selection.delete', { slabIds: [id] });
    expect(f.model.drains[d!]).toBeUndefined();
  });

  it(`${N}: vpusti a spád projdou uložením a načtením`, () => {
    const f = fixture();
    const id = roof(f);
    f.run('drain.place', { slabId: id, points: [vec(6000, 4000)], diameter: 125 });
    const r = parseProject(serializeProject(f.model));
    expect(r.ok && Object.values(r.model.drains)[0]?.diameter).toBe(125);
    expect(r.ok && getSlab(r.model, id).drainage?.slope).toBe(2);
  });
});
