import { describe, expect, it } from 'vitest';
import { arcData, dist, vec } from '../../geometry/index.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { connectionsOf, sidesFor } from '../../wall/queries.ts';

/** Napojení stěny: [vlastní místo, druhá stěna, místo na druhé]. */
const conns = (f: Fixture, id: string) =>
  connectionsOf(f.model, id).map((c) => {
    const s = sidesFor(c, id);
    return [s.own.at, s.other.wallId, s.other.at];
  });

/** Svislá stěna Zdivo 300 v x od y0 do y1 (tloušťka doleva = líce x a x − 300). */
const vertical = (f: Fixture, x: number, y0 = -2000, y1 = 2000) => f.line(vec(x, y0), vec(x, y1));

describe('pravidla-interakce / Prodloužit a oříznout: Prodloužit stěnu', () => {
  it('konec se prodlouží po ose k bližšímu líci nejbližší stěny a uloží se T napojení', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(3000, 0));
    const far = vertical(f, 8000);
    const b = vertical(f, 5000);
    f.run('element.extend', { elementId: a, point: vec(2900, 50) });
    expect(dist(f.wall(a).path.end, vec(4700, 0))).toBeLessThan(1e-6);
    expect(conns(f, a)).toEqual([['ATEND', b, 'ATPATH']]);
    expect(conns(f, far)).toEqual([]);
  });

  it('konec zadaný jménem; dotaz extendTarget ukáže cíl předem; nic ve směru = odmítnutí', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(3000, 0));
    const b = vertical(f, -2000);
    expect(f.editor.query('element.extendTarget', { elementId: a, end: 'start' })).toEqual({
      ok: true,
      data: { end: 'start', targetId: b, point: { x: -2000, y: 0 }, distance: 2000 },
    });
    const r = f.editor.execute('element.extend', { elementId: a, end: 'end' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toMatch(/není žádná stěna/);
    f.run('element.extend', { elementId: a, end: 'start' });
    expect(f.wall(a).path.start.x).toBeCloseTo(-2000, 6);
  });

  it('základ 23: oblouková stěna se prodlouží po své kružnici', () => {
    const f = fixture();
    const bulge = Math.tan(Math.PI / 8);
    const [a] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'arc', start: vec(2000, 0), end: vec(0, 2000), bulge },
    });
    f.line(vec(-3000, 0), vec(-500, 0));
    f.run('element.extend', { elementId: a, end: 'end' });
    const p = f.wall(a as string).path;
    expect(p.kind).toBe('arc');
    if (p.kind !== 'arc') return;
    expect(dist(arcData(p).center, vec(0, 0))).toBeLessThan(1e-6);
    expect(p.end.y).toBeCloseTo(300, 6);
    expect(p.end.x).toBeCloseTo(-Math.sqrt(2000 ** 2 - 300 ** 2), 6);
  });

  it('kolize se zamčenou kótou délky se odmítne s vysvětlením (základ 28)', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(3000, 0));
    vertical(f, 5000);
    const [d] = f.run('dimension.create', {
      kind: 'length',
      ref: { wallId: a, face: 'ref' },
      viewId: f.viewId,
    });
    f.run('dimension.setLocked', { dimensionId: d, locked: true });
    const r = f.editor.execute('element.extend', { elementId: a, end: 'end' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('lock-violation');
  });
});

describe('pravidla-interakce / Prodloužit a oříznout: Oříznout stěnu', () => {
  it('část u konce se odstraní ke stěně, která ji protíná; kříž X se změní na T', () => {
    const f = fixture();
    const b = vertical(f, 3000);
    const a = f.line(vec(0, 0), vec(6000, 0), { autoCross: true });
    expect(conns(f, a)).toEqual([['ATPATH', b, 'ATPATH']]);
    f.run('element.trim', { elementId: a, point: vec(5000, 10) });
    expect(dist(f.wall(a).path.end, vec(2700, 0))).toBeLessThan(1e-6);
    expect(conns(f, a)).toEqual([['ATEND', b, 'ATPATH']]);
  });

  it('klik u začátku: zkrátí se začátek, konec k líci, který je blíž zbylé části', () => {
    const f = fixture();
    vertical(f, 3000);
    const a = f.line(vec(0, 0), vec(6000, 0));
    f.run('element.trim', { elementId: a, point: vec(1000, 0) });
    expect(dist(f.wall(a).path.start, vec(3000, 0))).toBeLessThan(1e-6);
  });

  it('část mezi dvěma stěnami se vyřízne: stěna se rozdělí, obě části napojené v T', () => {
    const f = fixture();
    const b1 = vertical(f, 2000);
    const b2 = vertical(f, 4000);
    const a = f.line(vec(0, 0), vec(6000, 0));
    const [c] = f.run('element.trim', { elementId: a, point: vec(3000, 0) });
    expect(dist(f.wall(a).path.end, vec(1700, 0))).toBeLessThan(1e-6);
    const second = f.wall(c as string);
    expect(dist(second.path.start, vec(4000, 0))).toBeLessThan(1e-6);
    expect(dist(second.path.end, vec(6000, 0))).toBeLessThan(1e-6);
    expect(conns(f, a)).toEqual([['ATEND', b1, 'ATPATH']]);
    expect(conns(f, second.id)).toEqual([['ATSTART', b2, 'ATPATH']]);
  });

  it('nic neprotíná / klik v průsečíku = odmítnutí s vysvětlením; dotaz trimTarget', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(6000, 0));
    const none = f.editor.execute('element.trim', { elementId: a, point: vec(1000, 0) });
    expect(!none.ok && none.error.message).toMatch(/neprotíná/);
    const b = vertical(f, 3000);
    const inside = f.editor.execute('element.trim', { elementId: a, point: vec(2850, 0) });
    expect(!inside.ok && inside.error.message).toMatch(/průsečíku/);
    expect(f.editor.query('element.trimTarget', { elementId: a, point: vec(5000, 0) })).toEqual({
      ok: true,
      data: { mode: 'end', cuts: [{ point: { x: 2700, y: 0 }, targetId: b }] },
    });
  });

  it('Undo vrátí stěnu i napojení', () => {
    const f = fixture();
    vertical(f, 3000);
    const a = f.line(vec(0, 0), vec(6000, 0));
    const before = f.model;
    f.run('element.trim', { elementId: a, point: vec(5000, 0) });
    f.editor.undo();
    expect(f.model).toBe(before);
  });
});

describe('pravidla-interakce / Prodloužit a oříznout: trám', () => {
  it('trám se prodlouží k nejbližšímu trámu (zakončení k líci), oříznutí trámu odkáže na Spojit prvky', () => {
    const f = fixture();
    const beam = (start: object, end: object) =>
      f.run('beam.create', { storeyId: f.storeyId, role: 'purlin', start, end })[0] as string;
    const a = beam({ x: 0, y: 0, z: 2000 }, { x: 3000, y: 0, z: 2000 });
    const b = beam({ x: 5000, y: -2000, z: 2000 }, { x: 5000, y: 2000, z: 2000 });
    f.run('element.extend', { elementId: a, end: 'end' });
    const ends = f.editor.query('beam.ends', { beamId: a });
    const end = ends.ok
      ? (ends.data as { cut: { elementId?: string }; point: { x: number } }[])[1]
      : undefined;
    expect(end?.cut.elementId).toBe(b);
    expect(end?.point.x).toBeLessThan(5000);
    expect(end?.point.x).toBeGreaterThan(4800);
    const r = f.editor.execute('element.trim', { elementId: a, point: { x: 100, y: 0 } });
    expect(!r.ok && r.error.message).toMatch(/Spojit prvky/);
  });
});
