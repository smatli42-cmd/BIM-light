// Nálezy revize 2026-12-24 u stěn (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { outlineArea, ownerAt, totalArea } from '../testing/junction.ts';
import { wallProperties } from '../wall-props/resolve.ts';
import { wallGeometry } from './geometry.ts';
import { wallThicknesses } from './taper.ts';

describe('RV-42', () => {
  it('revize 12-24 RV-42: Změnit velikost: okno drží poměrné místo stěny, i když výchozí bod neleží na začátku stěny', () => {
    for (const ox of [0, 4000, 2000, -1000]) {
      const f = fixture();
      const id = f.line(vec(0, 0), vec(4000, 0));
      const [o] = f.run('opening.create', { wallId: id, offset: 1000, width: 1000 });
      f.run('wall.scale', { wallIds: [id], origin: vec(ox, 0), factor: 2 });
      // Střed byl ve 1500/4000, po zvětšení má být ve 3000/8000 → offset 2500.
      expect.soft(f.model.openings[o!]!.offset, `výchozí bod x=${ox}`).toBeCloseTo(2500, 3);
    }
  });
});

describe('RV-43', () => {
  it('revize 12-24 RV-43: snížení desky, na kterou je stěna připojená vrškem, nesmí tiše zkrátit stěnu pod okno', () => {
    const f = fixture();
    const [s2] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')!.id;
    const rect = { a: { x: -1000, y: -1000 }, b: { x: 6000, y: 5000 } };
    const [slab] = f.run('slab.create', { storeyId: s2, typeId, rect });
    const wall = f.line(vec(0, 0), vec(5000, 0));
    f.run('wall.attachTop', { wallIds: [wall] });
    // Otvor 900 + 1500 = 2400; stěna 2590, po snížení desky o 750 zbude 1840.
    f.run('opening.create', { wallId: wall, offset: 1000 });
    const r = f.editor.execute('slab.update', { slabIds: [slab], topOffset: -900 });
    expect(r.ok).toBe(false);
  });
});

describe('RV-44', () => {
  it('revize 12-24 RV-44: rozdělení stěny mimo kříž nechá kříž u té části, na které leží (stěny se nepřekryjí)', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(6000, 0));
    const b = f.line(vec(4000, -2000), vec(4000, 2000));
    f.run('wall.cross', { wallId: a, toWallId: b });
    const before = totalArea(f);
    f.run('wall.split', { wallId: a, point: vec(2000, 0) });
    expect.soft(ownerAt(f, vec(3850, 150))).toBe('Zdivo keramické');
    expect.soft(totalArea(f)).toBeCloseTo(before, 0);
  });
});

describe('RV-45', () => {
  const corner = (cross: boolean) => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(6000, 0));
    const b = f.line(vec(4000, -2000), vec(4000, 2000));
    if (cross) f.run('wall.cross', { wallId: a, toWallId: b });
    f.run('wall.trimToCorner', { wallA: a, keepA: vec(100, 0), wallB: b, keepB: vec(4000, -1900) });
    return { f, a, b };
  };

  it('revize 12-24 RV-45: Do rohu ze zkřížených stěn dá stejný roh jako bez kříže (kříž nezůstane vedle rohu)', () => {
    const [x, plain] = [corner(true), corner(false)];
    const area = ({ f, a }: ReturnType<typeof corner>) => outlineArea(wallGeometry(f.model, f.wall(a)));
    expect.soft(area(x)).toBeCloseTo(area(plain), 0);
    expect.soft(ownerAt(plain.f, vec(3800, 250))).toBe('Zdivo keramické');
    expect.soft(ownerAt(x.f, vec(3800, 250))).toBe('Zdivo keramické');
    const rels = Object.values(x.f.model.relations).filter((r) => r.kind === 'wall-connection');
    expect.soft(rels).toHaveLength(1);
  });
});

describe('RV-46', () => {
  it('revize 12-24 RV-46: Smazat uzel nepřehodí vrstvy druhé stěny kreslené opačně (zateplení zůstane na své straně)', () => {
    const f = fixture();
    const typeId = f.type('Obvodová zateplená 465');
    const a = f.line(vec(0, 0), vec(4000, 0), { typeId, referenceLine: 'axis' });
    const b = f.line(vec(8000, 0), vec(4000, 0), { typeId, referenceLine: 'axis' });
    f.run('wall.connect', { wallId: a, end: 'end', toWallId: b, at: 'ATEND' });
    const before = ownerAt(f, vec(6000, -200));
    expect(before).toBe('Tepelná izolace EPS');
    const r = f.editor.execute('wall.deleteNode', { wallId: a, end: 'end' });
    // Buď se sloučení odmítne, nebo vrstvy zůstanou.
    if (r.ok) expect(ownerAt(f, vec(6000, -200))).toBe(before);
  });
});

describe('RV-46', () => {
  it('revize 12-24 RV-46: Smazat uzel nezahodí tiše jinou požární odolnost druhé stěny', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(4000, 0));
    const b = f.line(vec(4000, 0), vec(8000, 0));
    f.run('wall.connect', { wallId: a, end: 'end', toWallId: b, at: 'ATSTART' });
    f.run('wall.setProperties', { wallIds: [b], properties: { fireRating: 'REI 90 DP1' } });
    expect(wallProperties(f.model, f.wall(b)).fireRating).toBe('REI 90 DP1');
    const r = f.editor.execute('wall.deleteNode', { wallId: a, end: 'end' });
    if (r.ok) expect(wallProperties(f.model, f.wall(a)).fireRating).toBe('REI 90 DP1');
  });
});

describe('RV-49', () => {
  it('revize 12-24 RV-49: změna referenční čáry nechá lichoběžníkovou stěnu na místě', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0), { thicknessStart: 450, thicknessEnd: 300 });
    const ends = () => {
      const g = wallGeometry(f.model, f.wall(a));
      return [g.faces.ref.start.y, g.faces.ref.end.y, g.faces.opp.start.y, g.faces.opp.end.y].map(Math.round);
    };
    const before = ends();
    f.run('wall.setReferenceLine', { wallIds: [a], referenceLine: 'axis' });
    expect(ends()).toEqual(before);
  });
});

describe('RV-49', () => {
  it('revize 12-24 RV-49: Tloušťka u lichoběžníkové stěny se změní, nebo se příkaz odmítne (ne „hotovo“ beze změny a nový typ)', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0), { thicknessStart: 450, thicknessEnd: 300 });
    const before = wallThicknesses(f.model, f.wall(a));
    const r = f.editor.execute('wall.setThickness', { wallIds: [a], thickness: 200 });
    if (r.ok) expect(wallThicknesses(f.model, f.wall(a))).not.toEqual(before);
  });
});

describe('RV-55', () => {
  it('revize 12-24 RV-55: příčka, od které se hostitel zkrátil, končí na konci své čáry (ne u líce, který už tam není)', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(6000, 0));
    const t = f.line(vec(5000, 0), vec(5000, 2000));
    f.run('wall.connect', { wallId: t, end: 'start', toWallId: a, at: 'ATPATH' });
    f.run('wall.setLength', { wallId: a, end: 'end', length: 3000 });
    const ys = wallGeometry(f.model, f.wall(t))
      .outlines.flat()
      .map((q) => q.y);
    expect(Math.min(...ys)).toBeCloseTo(0, 3);
  });
});

describe('RV-57', () => {
  it('revize 12-24 RV-57: nová stěna se nenapojí na stěnu, které se koncem nedotýká', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const r = f.editor.execute('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: vec(9000, 3000), end: vec(9000, 6000) },
      connections: [{ end: 'start', wallId: a, at: 'ATPATH' }],
    });
    if (!r.ok) return;
    const ys = wallGeometry(f.model, f.wall(r.created[0]!))
      .outlines.flat()
      .map((q) => q.y);
    expect(Math.min(...ys)).toBeCloseTo(3000, 3);
  });
});

it('revize 12-24 RV-46: stejné vlastnosti zadané v jiném pořadí stěny nerozdělí', () => {
  const f = fixture();
  const a = f.line(vec(0, 0), vec(4000, 0));
  const b = f.line(vec(4000, 0), vec(8000, 0));
  f.run('wall.connect', { wallId: a, end: 'end', toWallId: b, at: 'ATSTART' });
  const set = (id: string, properties: object) => f.run('wall.setProperties', { wallIds: [id], properties });
  set(a, { fireRating: 'REI 90 DP1' });
  set(a, { loadBearing: true });
  set(b, { loadBearing: true });
  set(b, { fireRating: 'REI 90 DP1' });
  expect(f.editor.execute('wall.deleteNode', { wallId: a, end: 'end' })).toMatchObject({ ok: true });
});
