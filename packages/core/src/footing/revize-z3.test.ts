// Kontrola rozdílu základů Z3 (2026-12-25): označení kopie, osamostatněný oblouk, ztracený odskok, modul po sloučení,
// prostup v místě rozdělení stěny, roh pasů s různou spárou, nejmenší krytí a přichytávání po délce pasu.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { bareHouse } from '../testing/foundation-house.ts';
import { fixture } from '../testing/fixture.ts';
import {
  footingLines,
  foundation,
  snapAlong,
  totalQuantities,
  unrolledFooting,
  type FootingSolved,
} from './index.ts';
import { footingNotes } from './plan-notes.ts';
import { footingUnder } from './resolve.ts';

const N = 'navrh-zaklady Z3 / revize';

function house() {
  const h = bareHouse();
  h.run('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
  const strip = (wallId: string): FootingSolved => {
    const f = footingUnder(h.model, wallId);
    return foundation(h.model).find((s) => s.footing.id === f?.id)!;
  };
  const id = strip(h.middle).footing.id;
  const add = (p: object) =>
    h.run('footing.addOpening', { footingId: id, at: 3000, width: 250, bottom: -1150, ...p });
  const concrete = () => totalQuantities(foundation(h.model)).concrete;
  return { h, id, strip, add, concrete, middle: () => strip(h.middle) };
}

const center = (plan: readonly Vec2[]) => [
  Math.round(plan.reduce((t, p) => t + p.x, 0) / plan.length),
  Math.round(plan.reduce((t, p) => t + p.y, 0) / plan.length),
];

describe(N, () => {
  it(`${N}: kopie pasu dostane další volné označení prostupu`, () => {
    const t = house();
    t.add({});
    t.add({ at: 6000 });
    t.h.run('selection.copy', { footingIds: [t.id], vector: { x: 0, y: -15000 } });
    const marks = Object.values(t.h.model.footings).flatMap((f) => (f.openings ?? []).map((o) => o.mark));
    expect(marks.sort()).toEqual(['PR1', 'PR2', 'PR3', 'PR4']);
  });

  it(`${N}: osamostatněný obloukový pas nechá prostup i odskok na místě`, () => {
    const f = fixture();
    const [wall = ''] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'arc', start: vec(0, 0), end: vec(6000, 0), bulge: 0.5 },
    });
    const [id = ''] = f.run('footing.create', { wallId: wall, typeId: 'strip-600-blocks', bottom: -1300 });
    f.run('footing.update', { footingIds: [id], offset: 100 });
    f.run('footing.addOpening', { footingId: id, at: 2000, width: 250, bottom: -1150 });
    f.run('footing.addStep', { footingId: id, at: 4000, drop: 500 });
    const spot = () => center(foundation(f.model)[0]!.openings[0]!.plan);
    const before = spot();
    f.run('footing.update', { footingIds: [id], followWall: false });
    spot().forEach((v, i) => expect(Math.abs(v - before[i]!)).toBeLessThanOrEqual(1));
    expect(foundation(f.model)[0]!.segments).toHaveLength(2);
  });

  it(`${N}: odskok mimo zkrácený pas ohlásí kontrola`, () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(8000, 0));
    const [id = ''] = f.run('footing.create', { wallId: wall, typeId: 'strip-600-blocks', bottom: -1300 });
    f.run('footing.addStep', { footingId: id, at: 5200, drop: 500 });
    const found = () =>
      (f.editor.query('model.check', {}) as { data: { kind: string; message: string }[] }).data.filter(
        (x) => x.kind === 'footingStep',
      );
    expect(found()).toEqual([]);
    f.run('wall.moveEndpoint', { wallId: wall, end: 'end', point: vec(4000, 0) });
    expect(found()[0]!.message).toContain('leží mimo pas a spáru nemění');
  });

  it(`${N}: odskok, jehož výška nevychází na modul, jde posunout; nová výška modul drží`, () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(8000, 0));
    const [id = ''] = f.run('footing.create', { wallId: wall, typeId: 'strip-400', bottom: -1300 });
    const [step = ''] = f.run('footing.addStep', { footingId: id, at: 3000, drop: 200 });
    f.run('footing.setType', { footingIds: [id], typeId: 'strip-600-blocks' });
    f.run('footing.updateStep', { footingId: id, stepId: step, at: 3500 });
    expect(f.model.footings[id]!.steps![0]).toMatchObject({ at: 3500, drop: 200 });
    const r = f.editor.execute('footing.updateStep', { footingId: id, stepId: step, drop: 300 });
    expect(r.ok).toBe(false);
  });

  it(`${N}: stěna rozdělená v prostupu nechá v obou pasech jeho díl, beton se nezmění`, () => {
    const t = house();
    const start = t.middle();
    t.add({ width: 400 });
    const x = center(t.middle().openings[0]!.plan)[0]!;
    const before = t.concrete();
    const [second = ''] = t.h.run('wall.split', { wallId: t.h.middle, point: vec(x + 100, 4300) });
    expect(start.openings).toHaveLength(0);
    expect(t.concrete()).toBeCloseTo(before, 4);
    const widths = [t.middle(), t.strip(second)].map((s) => s.openings.map((o) => o.opening.width));
    expect(widths.map((w) => w.map(Math.round))).toEqual([[300], [100]]);
  });

  it(`${N}: v rohu pasů s různou spárou není šikmá čára`, () => {
    const t = house();
    const east = t.h.outer.map(t.strip).find((s) => Math.min(s.axis.start.x, s.axis.end.x) > 5000)!;
    t.h.run('footing.addStep', { footingId: east.footing.id, at: 5200, drop: 1000 });
    const slanted = footingLines(t.h.model).flatMap((l) =>
      l.points.slice(1).filter((p, i) => {
        const q = l.points[i]!;
        return l.role !== 'hidden' && Math.abs(p.x - q.x) > 5 && Math.abs(p.y - q.y) > 5;
      }),
    );
    expect(slanted).toEqual([]);
  });

  it(`${N}: krytí v dotazu je nejmenší i u odskoku nahoru`, () => {
    const t = house();
    t.h.run('footing.addStep', { footingId: t.id, at: 5000, drop: -250 });
    const { footings } = t.h.query('foundation.list', {}) as {
      footings: { id: string; belowGround: number }[];
    };
    expect(footings.find((f) => f.id === t.id)!.belowGround).toBe(750);
  });

  it(`${N}: rámeček výšky u půlkruhového pasu ve styku stojí uprostřed oblouku, ne na začátku`, () => {
    const f = fixture();
    const make = (path: object, bottom: number) =>
      f.run('footing.create', {
        storeyId: f.storeyId,
        typeId: 'strip-600-blocks',
        path,
        bottom,
        top: { at: 'level', offset: -300 },
      });
    make({ kind: 'arc', start: vec(0, 0), end: vec(8000, 0), bulge: 1 }, -1300);
    make({ kind: 'line', start: vec(8000, 0), end: vec(8000, 5000) }, -1800);
    const arc = foundation(f.model)[0]!;
    const note = footingNotes(foundation(f.model), 125).find((n) => n.footingId === arc.footing.id)!;
    expect(Math.abs(note.texts[0]!.at.x - 4000)).toBeLessThan(1500);
  });

  it(`${N}: tažený prostup se chytá hranou k sousednímu, odskok na jiný odskok ne`, () => {
    const t = house();
    t.add({ at: 3000 });
    const [b = ''] = t.add({ at: 6000, width: 300 });
    const [a = ''] = t.h.run('footing.addStep', { footingId: t.id, at: 8000, drop: 500 });
    t.h.run('footing.addStep', { footingId: t.id, at: 9000, drop: 500 });
    const u = unrolledFooting(t.h.model, t.id)!;
    expect(snapAlong(u, 3260, 40, { free: false, except: b, width: 300 })).toEqual({
      at: 3275,
      label: 'kraj PR1',
    });
    expect(snapAlong(u, 8995, 40, { free: false, except: a }).label).toBeNull();
  });
});
