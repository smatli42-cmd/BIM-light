// Prostupy pasem (docs/navrh-zaklady.md, etapa Z3, příklady 1 a 2): objem, vazba na pas, kontroly a kresba.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { footingSolids3d, shownFootings } from '../solids-3d/footing-solids.ts';
import { bareHouse } from '../testing/foundation-house.ts';
import { foundation, totalQuantities, type SolvedOpening } from './index.ts';
import { footingUnder } from './resolve.ts';

const N = 'navrh-zaklady Z3';

function house() {
  const h = bareHouse();
  h.run('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
  const strip = (wallId: string) => {
    const f = footingUnder(h.model, wallId);
    return foundation(h.model).find((s) => s.footing.id === f?.id)!;
  };
  const middle = () => strip(h.middle);
  const id = middle().footing.id;
  const concrete = () => totalQuantities(foundation(h.model)).concrete;
  const add = (p: object) =>
    h.run('footing.addOpening', { footingId: id, at: 3000, width: 250, bottom: -1150, ...p });
  const issues = () =>
    (h.editor.query('model.check', {}) as { data: { kind: string; message: string }[] }).data.filter(
      (i) => i.kind === 'footingOpening',
    );
  return { ...h, h, id, strip, middle, concrete, add, issues };
}

const center = (o: SolvedOpening): Vec2 => ({
  x: o.plan.reduce((t, p) => t + p.x, 0) / 4,
  y: o.plan.reduce((t, p) => t + p.y, 0) / 4,
});

describe(`${N}/1: objem prostupu`, () => {
  it(`${N}/1: prostup 250 × 250 v pasu šířky 600 ubere 0,0375 m³ a Zpět ho vrátí`, () => {
    const t = house();
    const before = t.concrete();
    t.add({ name: 'kanalizace DN 125' });
    expect(before - t.concrete()).toBeCloseTo(0.0375, 6);
    expect(t.middle().openings[0]).toMatchObject({ opening: { mark: 'PR1' }, z0: -1150, z1: -900 });
    expect(t.middle().openings[0]!.volume).toBeCloseTo(0.0375, 6);
    t.h.editor.undo();
    expect(t.concrete()).toBe(before);
  });

  it(`${N}/1: kruh ubere přesně plochu kruhu × šířku, prostup v bednění ubere bednění`, () => {
    const t = house();
    const before = totalQuantities(foundation(t.h.model));
    t.add({ shape: 'circle', width: 200 });
    t.add({ at: 5000, width: 300, height: 150, bottom: -700 });
    const now = totalQuantities(foundation(t.h.model));
    expect(before.concrete - now.concrete).toBeCloseTo(Math.PI * 0.1 ** 2 * 0.6, 6);
    expect(before.formwork - now.formwork).toBeCloseTo(0.3 * 0.15, 6);
    expect(t.middle().footing.openings!.map((o) => o.mark)).toEqual(['PR1', 'PR2']);
  });

  it(`${N}/1: 3D ukáže otvor v tělese pasu a výřez v desce se nezmění`, () => {
    const t = house();
    const view = Object.values(t.h.model.views)[0]!;
    const solids = () => {
      const f = shownFootings(t.h.model, view).find((x) => x.id === t.id)!;
      return footingSolids3d(t.h.model, f).flatMap((s) => s.slabs);
    };
    const bodies = t.middle().bodies;
    const before = solids().length;
    t.add({});
    expect(solids().length).toBeGreaterThan(before);
    expect(t.middle().bodies).toEqual(bodies);
  });
});

describe(`${N}/2: prostup v odskočeném pasu`, () => {
  it(`${N}/2: v hlubší části pasu se výška nad spárou měří od její spáry, ne od mělčí`, () => {
    const t = house();
    t.h.run('footing.addStep', { footingId: t.id, at: 4000, drop: 500 });
    const [shallow, deep] = t.middle().segments;
    expect(shallow!.bottom - deep!.bottom).toBe(500);
    // Dno 250 nad hlubší spárou, tedy pod mělčí; daleko od rohu i odskoku je v pořádku.
    const at = (deep!.from + deep!.to) / 2;
    t.add({ at, width: 250, height: 200, bottom: -1550 });
    expect(t.issues()).toEqual([]);
    t.add({ at: 1500, width: 250, height: 200, bottom: -1250 });
    expect(t.issues().map((i) => i.message)).toEqual([
      expect.stringContaining('jen 50 mm nad základovou spárou'),
    ]);
  });
});

describe(`${N}/2: prostup jde s pasem`, () => {
  it(`${N}/2: posunutá stěna ho vezme s sebou a vzdálenost od začátku pasu zůstane`, () => {
    const t = house();
    t.add({});
    const old = center(t.middle().openings[0]!);
    t.h.run('selection.move', { wallIds: [t.h.middle], vector: { x: 0, y: 700 } });
    const o = t.middle().openings[0]!;
    expect(o.opening.at).toBe(3000);
    expect(center(o).x).toBeCloseTo(old.x, 3);
    expect(center(o).y).toBeCloseTo(old.y + 700, 3);
  });

  it(`${N}/2: rozdělená stěna nechá prostupy i odskoky na místě, sloučená je zase spojí`, () => {
    const t = house();
    t.add({ at: 3000 });
    t.add({ at: 8000 });
    t.h.run('footing.addStep', { footingId: t.id, at: 6000, drop: 500 });
    const spots = () =>
      foundation(t.h.model)
        .flatMap((s) => s.openings.map((o) => center(o)))
        .sort((a, b) => a.x - b.x)
        .map((p) => [Math.round(p.x), Math.round(p.y)]);
    const before = spots();
    const [second = ''] = t.h.run('wall.split', { wallId: t.h.middle, point: vec(7000, 4300) });
    expect(spots()).toEqual(before);
    const [a, b] = [t.middle(), t.strip(second)];
    expect(a.segments.map((x) => x.bottom)).toEqual([-1300, -1800]);
    expect(b.segments.map((x) => x.bottom)).toEqual([-1800]);
    expect([a.openings.length, b.openings.length]).toEqual([1, 1]);
    t.h.run('wall.deleteNode', { wallId: t.h.middle, end: 'end' });
    expect(spots()).toEqual(before);
    expect(foundation(t.h.model).flatMap((s) => s.footing.steps ?? [])).toEqual([
      expect.objectContaining({ at: 6000, drop: 500 }),
    ]);
  });

  it(`${N}/2: kopie pasu má prostup s vlastním id`, () => {
    const t = house();
    t.add({});
    t.h.run('selection.copy', { footingIds: [t.id], vector: { x: 0, y: -15000 } });
    const all = Object.values(t.h.model.footings).flatMap((f) => f.openings ?? []);
    expect(all).toHaveLength(2);
    expect(new Set(all.map((o) => o.id)).size).toBe(2);
  });
});

describe(`${N}: hranice a kontrola prostupu`, () => {
  it(`${N}: mimo pas, nad pasem a přes jiný prostup ho nezaloží`, () => {
    const t = house();
    t.add({});
    expect(() => t.add({ at: 90000 })).toThrow(/od začátku pasu/);
    expect(() => t.add({ at: 5000, bottom: -1400 })).toThrow(/výšky −1300 až/);
    expect(() => t.add({ at: 3100 })).toThrow(/překrývá s prostupem PR1/);
  });

  it(`${N}: prostup v základové spáře, u rohu a u odskoku připomene statika; mez jde nastavit`, () => {
    const t = house();
    t.add({ at: 5000 });
    expect(t.issues()).toEqual([]);
    t.h.run('project.setFoundationRules', { opening: 200 });
    expect(t.issues()[0]!.message).toMatch(/jen 150 mm nad základovou spárou.*Posoudí statik/);
    t.h.run('project.setFoundationRules', { opening: 100 });
    t.add({ at: 3000, bottom: -1300 });
    t.add({ at: 200, bottom: -1100 });
    t.h.run('footing.addStep', { footingId: t.id, at: 5000, drop: 250 });
    const said = t.issues().map((i) => i.message);
    expect(said.some((x) => /PR2 je v základové spáře/.test(x))).toBe(true);
    expect(said.some((x) => /PR3 .*roh/.test(x))).toBe(true);
    expect(said.some((x) => /PR1 je u odskoku/.test(x))).toBe(true);
  });
});
