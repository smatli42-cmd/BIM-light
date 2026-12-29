import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { parapetRoof } from '../parapet/recipe.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { DRAINS_SCHEDULE } from '../schedule/defaults.ts';
import type { Stroke } from '../drawing/primitives.ts';
import type { Slab } from '../slab/types.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { drawScuppers } from './draw-scupper.ts';
import { slabTopAt } from './slab.ts';

const N = 'STAV-plocha-strecha P3';

type Issue = { kind: string; wallIds: string[]; message: string; at: { x: number; y: number } };
const check = (f: Fixture, slabId?: string): Issue[] => {
  const r = f.editor.query('roof.drainageCheck', slabId ? { slabId } : {});
  if (!r.ok) throw new Error(r.error.message);
  return r.data as Issue[];
};
const kinds = (f: Fixture) => check(f).map((i) => i.kind);
const drainIds = (f: Fixture, slabId: string) =>
  Object.values(f.model.drains)
    .filter((d) => d.hostId === slabId)
    .map((d) => d.id);

describe(`${N} 1: typy vpustí a výkaz`, () => {
  it(`${N} 1: 2 × V1 dvouúrovňová DN 100 a 1 × V2 vyhřívaná DN 125 → dva řádky výpisu`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    const [v1] = f.run('drainType.create', { name: 'V1', kind: 'double', diameter: 100 });
    const [v2] = f.run('drainType.create', { name: 'V2', kind: 'heated', diameter: 125 });
    f.run('drain.update', { drainIds: drainIds(f, r.slabId), typeId: v1 });
    f.run('drain.place', { slabId: r.slabId, points: [vec(6000, 6000)], typeId: v2 });
    const rows = computeSchedule(f.model, DRAINS_SCHEDULE).rows.filter((x) => x.kind === 'item');
    expect(rows.map((x) => x.cells)).toEqual([
      { mark: 'V1', kind: 'dvouúrovňová', diameter: 100, count: 2 },
      { mark: 'V2', kind: 'vyhřívaná', diameter: 125, count: 1 },
    ]);
    expect(checkIntegrity(f.model)).toEqual([]);
    // Smazání typu nechá vpusti bez typu s DN typu.
    f.run('drainType.delete', { typeId: v2 });
    const left = computeSchedule(f.model, DRAINS_SCHEDULE).rows.filter((x) => x.kind === 'item');
    expect(left.map((x) => x.cells['mark'])).toEqual(['bez typu', 'V1']);
    expect(left[0]?.cells['diameter']).toBe(125);
  });
});

describe(`${N} 2–3: pojistný přepad a počet vpustí`, () => {
  it(`${N} 2: přepad se osadí do nejnižšího místa u atiky, 50 mm nad povrch, 200 × 100 s chrličem`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    f.run('drain.delete', { drainIds: [drainIds(f, r.slabId)[1]] });
    // Jedna vpusť (3000, 4000): nejnižší bod u atik je na západní hraně x = 0 proti vpusti.
    const west = r.wallIds[3] as string;
    const [id] = f.run('scupper.place', { wallId: west });
    const o = f.model.openings[id as string]!;
    expect(o).toMatchObject({ width: 200, height: 100, kind: 'through', scupper: { projection: 150 } });
    const wall = f.model.elements[west] as Parameters<typeof wallHeight>[1];
    const slab = f.model.elements[r.slabId] as Parameters<typeof slabTopAt>[1];
    const surface = slabTopAt(f.model, slab, vec(0, 4000));
    expect(wallHeight(f.model, wall).bottom + o.sill).toBeCloseTo(surface + 50, 1);
    // Střed otvoru proti vpusti (y = 4000 na západní stěně: rovný nejnižší úsek 1000–7000, přepad doprostřed).
    expect(o.offset + o.width / 2).toBeCloseTo(4000, 0);
    const q = f.editor.query('slab.drainage', { slabId: r.slabId });
    expect(q.ok && (q.data as { scuppers: unknown[] }).scuppers).toHaveLength(1);
  });

  it(`${N} 3: jedna vpusť bez přepadu → drainCount; přepad hlášku odstraní`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    expect(kinds(f)).toEqual([]);
    f.run('drain.delete', { drainIds: [drainIds(f, r.slabId)[1]] });
    expect(check(f)).toEqual([
      expect.objectContaining({ kind: 'drainCount', message: 'Jen 1 vpusť a žádný pojistný přepad' }),
    ]);
    f.run('scupper.place', { wallId: r.wallIds[3] });
    expect(kinds(f)).toEqual([]);
  });

  it(`${N} 2: stěna, která není atikou, přepad nedostane`, () => {
    const f = fixture();
    parapetRoof(f);
    const ground = Object.values(f.model.elements).find(
      (e) => e.category === 'wall' && e.storeyId === f.storeyId,
    );
    expect(() => f.run('scupper.place', { wallId: ground!.id })).toThrow(/není atikou/);
  });
});

describe(`${N} 4–7: kontrola odvodnění`, () => {
  it(`${N} 4: vpusť 600 mm od líce atiky → drainEdge`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    f.run('drain.move', { drainIds: [drainIds(f, r.slabId)[0]], vector: vec(-2400, 0) });
    expect(check(f, r.slabId).map((i) => i.message)).toContain(
      'Vpusť V1 je 600 mm od atiky nebo prostupu – má být aspoň 1000 mm',
    );
  });

  it(`${N} 5: 30 × 20 m s jednou vpustí DN 100 → drainArea 600 m² nad 250; DN 125 má mez 391 m²`, () => {
    const f = fixture();
    const { typeId } = parapetRoof(f);
    const [slabId = ''] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId,
      rect: { a: vec(0, 20000), b: vec(30000, 40000) },
      topOffset: 3000,
    });
    f.run('slab.update', { slabIds: [slabId], slabFunction: 'roof' });
    f.run('drain.place', { slabId, points: [vec(15000, 30000)] });
    const msgs = check(f, slabId).map((i) => i.message);
    expect(msgs).toContain('K vpusti V1 teče 600 m² – mez 250 m² (DN 100)');
    f.run('drain.update', { drainIds: drainIds(f, slabId), diameter: 125 });
    expect(check(f, slabId).map((i) => i.message)).toContain('K vpusti V1 teče 600 m² – mez 391 m² (DN 125)');
  });

  it(`${N} 6: spád 1,5 % → slope; úžlabí 0,3 % → valley; 2 % a jehlany bez hlášky`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    f.run('slab.setDrainage', { slabIds: [r.slabId], slope: 1.5 });
    expect(check(f).map((i) => i.message)).toEqual(['Spád 1,5 % je pod 1,75 %']);
    f.run('slab.setDrainage', { slabIds: [r.slabId], slope: 2 });
    f.run('slab.addDrainageLine', {
      slabId: r.slabId,
      kind: 'valley',
      a: vec(3000, 4000),
      b: vec(3000, 7500),
      slope: 0.3,
    });
    const v = check(f).filter((i) => i.kind === 'valley');
    expect(v.length).toBeGreaterThan(0);
    expect(v[0]?.message).toBe('Úžlabí má spád 0,3 % – nejméně 0,5 %');
    f.run('project.setDrainageRules', { minValleySlope: 0.2 });
    expect(kinds(f)).toEqual([]);
  });

  it(`${N} 2: chrlič v půdorysu leží přes atiku a šipka míří ven ze střechy, na každé straně`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    r.wallIds.forEach((wallId) => f.run('scupper.place', { wallId }));
    const slab = f.model.elements[r.slabId] as Slab;
    const xs = slab.outline.map((p) => p.x);
    const ys = slab.outline.map((p) => p.y);
    const center = {
      x: (Math.min(...xs) + Math.max(...xs)) / 2,
      y: (Math.min(...ys) + Math.max(...ys)) / 2,
    };
    const drawn = drawScuppers(f.model, slab, { width: 0.25 } as unknown as Stroke, 100);
    expect(drawn).toHaveLength(3 * r.wallIds.length);
    for (const wallId of r.wallIds) {
      const o = Object.values(f.model.openings).find((x) => x.hostId === wallId)!;
      const [box, arrow] = drawn.filter((p) => 'source' in p && p.source?.elementId === o.id);
      if (box?.kind !== 'line' || arrow?.kind !== 'line') throw new Error('chybí kresba přepadu');
      const { start, end } = f.wall(wallId).path;
      const len = Math.hypot(end.x - start.x, end.y - start.y);
      const mid = {
        x: start.x + ((end.x - start.x) / len) * (o.offset + o.width / 2),
        y: start.y + ((end.y - start.y) / len) * (o.offset + o.width / 2),
      };
      // Chrlič na ose přepadu ve stěně (napříč nejvýš tloušťka atiky a vyložení).
      for (const p of box.points) expect(Math.hypot(p.x - mid.x, p.y - mid.y)).toBeLessThan(800);
      const far = arrow.points.map((p) => Math.hypot(p.x - center.x, p.y - center.y));
      expect(far[1]).toBeGreaterThan(far[0]!);
    }
  });

  it(`${N} 7: přepad 200 mm nad povrchem při vytažení 150 → scupper`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    f.run('scupper.place', { wallId: r.wallIds[3], above: 200 });
    expect(check(f).map((i) => i.message)).toEqual([
      'Přepad je 200 mm nad nejnižším místem u atik, hydroizolace je vytažená jen 150 mm',
    ]);
    // Místo hlášky je u atiky s přepadem (západní, x = 0), ne u jiné.
    const { at } = check(f)[0]!;
    expect([Math.abs(at.x) <= 300, at.y]).toEqual([true, 4000]);
    f.run('slabType.update', { typeId: r.typeId, upturn: 250 });
    expect(kinds(f)).toEqual([]);
  });

  it(`${N} 3–7: hlášky jdou i do model.check`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    f.run('slab.setDrainage', { slabIds: [r.slabId], slope: 1 });
    const res = f.editor.query('model.check', {});
    expect(res.ok && (res.data as Issue[]).some((i) => i.kind === 'slope')).toBe(true);
  });
});

describe(`${N} 5: plocha k vpusti bez otvorů (kontrola rozdílu)`, () => {
  it(`${N} 5: otvor 10 × 10 m v desce 30 × 20 m se do plochy k vpusti nepočítá (500 m²)`, () => {
    const f = fixture();
    const { typeId } = parapetRoof(f);
    const [slabId = ''] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId,
      rect: { a: vec(0, 20000), b: vec(30000, 40000) },
      topOffset: 3000,
    });
    f.run('slab.update', { slabIds: [slabId], slabFunction: 'roof' });
    f.run('drain.place', { slabId, points: [vec(5000, 30000)] });
    f.run('slabOpening.create', {
      storeyId: f.storeyId,
      outline: [vec(15000, 25000), vec(25000, 25000), vec(25000, 35000), vec(15000, 35000)],
    });
    expect(check(f, slabId).map((i) => i.message)).toContain('K vpusti V1 teče 500 m² – mez 250 m² (DN 100)');
  });
});

describe(`${N} 8: dělicí čáry příkazem`, () => {
  it(`${N} 8: slab.addDrainageLine / removeDrainageLine; čára jde s deskou při posunu`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    const line = { slabId: r.slabId, kind: 'counter', a: vec(1000, 1000), b: vec(1000, 7000) };
    f.run('slab.addDrainageLine', line);
    expect(() => f.run('slab.addDrainageLine', { ...line, b: vec(1000, 9000) })).toThrow(/v desce/);
    const slab = () => f.model.elements[r.slabId] as { drainage?: { lines?: unknown[] } };
    expect(slab().drainage?.lines).toHaveLength(1);
    f.run('slab.removeDrainageLine', { slabId: r.slabId, index: 0 });
    expect(slab().drainage?.lines).toBeUndefined();
  });
});
