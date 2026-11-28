import { describe, expect, it } from 'vitest';
import { beamProject } from '../testing/beam-fixture.ts';
import { beamCutLength, beamSolid } from './geometry.ts';

/** Sedlová střecha 45° nad 10 × 8 m (ref. čára 800 nad podlažím), štíty na kratších stranách, přesah 500. */
function withRoof() {
  const f = beamProject();
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    overhang: 500,
    refOffset: 800,
  });
  return { ...f, roofId: roofId as string };
}

const ends = (f: ReturnType<typeof beamProject>, id: string) =>
  f.ed.query('beam.ends', { beamId: id }) as unknown as {
    ok: true;
    data: { point: { x: number; y: number; z: number } }[];
  };

describe('požadavek uživatele 2026-11-28 / krov: zakončení podle střechy a Spojit prvky', () => {
  it('podle střechy: krokev končí u okapu na okapové hraně (přesah) a u hřebene v ose hřebene; přesah ji posune', () => {
    const f = withRoof();
    const id = f.beam({
      role: 'rafter',
      start: { x: 3000, y: 300, z: 1100 },
      end: { x: 3000, y: 3800, z: 4600 },
      vAlign: 'bottom',
    });
    f.run('beam.cutToRoof', { beamIds: [id] });
    const r = ends(f, id);
    expect(r.ok).toBe(true);
    const [s, e] = r.data;
    expect(Math.round(s?.point.y ?? 0)).toBe(-500);
    expect(Math.round(e?.point.y ?? 0)).toBe(4000);
    const before = beamCutLength(f.ed.model, f.get(id));
    f.run('roof.update', { roofIds: [f.roofId], overhang: 800 });
    expect(Math.round(ends(f, id).data[0]?.point.y ?? 0)).toBe(-800);
    expect(beamCutLength(f.ed.model, f.get(id))).toBeGreaterThan(before + 300);
    // Svislý řez u okapu (úhel okapu střechy svisle): čelo leží v rovině y = −800.
    const ys = beamSolid(f.ed.model, f.get(id))
      .faces.flat()
      .map((p) => p.y);
    expect(Math.min(...ys)).toBeCloseTo(-800, 3);
  });

  it('podle střechy: vaznice podél hřebene končí na štítové hraně (přesah štítu); sloupek konce nemění', () => {
    const f = withRoof();
    const purlin = f.beam({
      role: 'purlin',
      start: { x: 500, y: 2000, z: 2800 },
      end: { x: 9500, y: 2000, z: 2800 },
      vAlign: 'top',
    });
    const post = f.beam({
      role: 'post',
      start: { x: 3000, y: 2000, z: 0 },
      end: { x: 3000, y: 2000, z: 2600 },
    });
    f.run('beam.cutToRoof', { beamIds: [purlin, post] });
    const [s, e] = ends(f, purlin).data;
    expect([Math.round(s?.point.x ?? 0), Math.round(e?.point.x ?? 0)]).toEqual([-500, 10500]);
    expect(f.get(post).startCut).toBeUndefined();
    expect(f.get(post).endCut).toBeUndefined();
  });

  it('k prvku: sloupek k vaznici a ke stropu, k rovině střechy; ruční posun konce vazbu zruší', () => {
    const f = withRoof();
    const purlin = f.beam({
      role: 'purlin',
      start: { x: 0, y: 2000, z: 2800 },
      end: { x: 10000, y: 2000, z: 2800 },
      vAlign: 'top',
    });
    const post = f.beam({
      role: 'post',
      start: { x: 3000, y: 2000, z: 300 },
      end: { x: 3000, y: 2000, z: 2000 },
    });
    f.run('beam.trimToElement', { beamIds: [post], targetId: purlin });
    expect(Math.round(ends(f, post).data[1]?.point.z ?? 0)).toBe(2600);
    const brace = f.beam({
      role: 'brace',
      start: { x: 3000, y: 1500, z: 1000 },
      end: { x: 3000, y: 900, z: 1800 },
    });
    f.run('beam.trimToElement', { beamIds: [brace], targetId: f.roofId });
    const top = ends(f, brace).data[1]?.point;
    expect(Math.abs((top?.z ?? 0) - (800 + (top?.y ?? 0)))).toBeLessThan(1);
    f.run('beam.moveEnd', { beamId: post, end: 'end', point: { x: 3000, y: 2000, z: 2200 } });
    expect(f.get(post).endCut).toBeUndefined();
    expect(f.ed.execute('beam.trimToElement', { beamIds: [post], targetId: post }).ok).toBe(false);
  });

  it('do rohu: pokos – oba konce k průsečíku os; tupý spoj – první k líci, druhý prochází; posun sleduje', () => {
    const f = withRoof();
    const a = f.beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 900, y: 0, z: 0 } });
    const b = f.beam({ start: { x: 1000, y: 100, z: 0 }, end: { x: 1000, y: 1000, z: 0 } });
    f.run('beam.joinCorner', { beamId: a, otherId: b });
    expect(f.get(a).end).toEqual({ x: 1000, y: 0, z: 0 });
    expect(f.get(b).start).toEqual({ x: 1000, y: 0, z: 0 });
    const xs = beamSolid(f.ed.model, f.get(a))
      .faces.flat()
      .map((p) => p.x);
    expect(Math.max(...xs)).toBeCloseTo(1050, 3);
    f.run('beam.joinCorner', { beamId: a, otherId: b, mode: 'butt' });
    const xa = beamSolid(f.ed.model, f.get(a))
      .faces.flat()
      .map((p) => p.x);
    expect(Math.max(...xa)).toBeCloseTo(950, 3);
    const yb = beamSolid(f.ed.model, f.get(b))
      .faces.flat()
      .map((p) => p.y);
    expect(Math.min(...yb)).toBeCloseTo(-50, 3);
    // Druhý trám se posune – konec prvního ho sleduje.
    f.run('beam.move', { beamIds: [b], vector: { x: 200, y: 0 } });
    const xm = beamSolid(f.ed.model, f.get(a))
      .faces.flat()
      .map((p) => p.x);
    expect(Math.max(...xm)).toBeCloseTo(1150, 3);
    expect(f.ed.execute('beam.joinCorner', { beamId: a, otherId: a }).ok).toBe(false);
  });
});

describe('Spojit prvky – automatika (požadavek uživatele 2026-11-28)', () => {
  it('roh jen když se osy potkají u konců; sloupek vedle vaznice = k líci', async () => {
    const { joinKind } = await import('../commands/beam/join.ts');
    const f = beamProject();
    const a = f.beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 900, y: 0, z: 0 } });
    const b = f.beam({ start: { x: 1000, y: 100, z: 0 }, end: { x: 1000, y: 1000, z: 0 } });
    expect(joinKind(f.ed.model, f.get(a), f.get(b))).toBe('corner');
    const post = f.beam({
      role: 'post',
      start: { x: 3500, y: 1500, z: 0 },
      end: { x: 3500, y: 1500, z: 2000 },
    });
    const purlin = f.beam({
      role: 'purlin',
      start: { x: 3200, y: 1000, z: 2800 },
      end: { x: 5000, y: 1000, z: 2800 },
    });
    expect(joinKind(f.ed.model, f.get(post), f.get(purlin))).toBe('trim');
  });
});
