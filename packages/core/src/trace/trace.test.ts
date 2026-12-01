import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { snapPoint } from '../snap/resolve.ts';
import { snapTrace } from '../snap/trace-snap.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { traceDrawing } from './look.ts';
import { traceStoreyOf } from './ref.ts';

/** 1.NP (aktivní) a pod ním 1.PP se stěnou 0 → 4000 a deskou; 1.NP je prázdné. */
function twoStoreys() {
  const f = fixture();
  const [below] = f.run('storey.insert', { storeyId: f.storeyId, where: 'below' });
  const pp = below as string;
  f.run('wall.create', {
    storeyId: pp,
    typeId: f.type('Zdivo 300'),
    path: { kind: 'line', start: vec(0, 0), end: vec(4000, 0) },
  });
  const slabType = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')!.id;
  f.run('slab.create', { storeyId: pp, typeId: slabType, rect: { a: vec(6000, 0), b: vec(9000, 3000) } });
  return { f, pp };
}

const snapAt = (
  f: Fixture,
  pp: string | null,
  x: number,
  y: number,
  from: { x: number; y: number } | null = null,
) =>
  snapPoint(f.model, f.storeyId, vec(x, y), {
    tolerance: 60,
    from,
    trace: pp ? snapTrace(f.model, pp) : null,
  });

describe('připomínka uživatele 2026-12-01 / trasování: odkaz jiného podlaží', () => {
  it('koncepce rozhraní 2 G / 3: odkaz Níž / Výš (auto), konkrétní podlaží, neznámé podlaží = Níž', () => {
    const { f, pp } = twoStoreys();
    expect(traceStoreyOf(f.model, f.storeyId, 'below')).toBe(pp);
    expect(traceStoreyOf(f.model, f.storeyId, 'above')).toBeNull();
    expect(traceStoreyOf(f.model, pp, 'above')).toBe(f.storeyId);
    expect(traceStoreyOf(f.model, pp, f.storeyId)).toBe(f.storeyId);
    expect(traceStoreyOf(f.model, f.storeyId, f.storeyId)).toBeNull();
    expect(traceStoreyOf(f.model, f.storeyId, 'neni-v-projektu')).toBe(pp);
  });

  it('základ 20: roh stěny z odkazu se nabídne jako vlastní, popisek „· odkaz“, bez id prvku', () => {
    const { f, pp } = twoStoreys();
    expect(snapAt(f, null, 3990, 10).snap).toBeNull();
    const r = snapAt(f, pp, 3990, 10);
    expect(r.snap).toMatchObject({ kind: 'endpoint', label: 'konec · odkaz', traced: true });
    expect(r.snap?.wallId).toBeUndefined();
    expect(r.point.x).toBeCloseTo(4000);
  });

  it('základ 20: hrana a roh desky z odkazu (Revit Underlay, Archicad Trace)', () => {
    const { f, pp } = twoStoreys();
    expect(snapAt(f, pp, 9010, 2990).snap).toMatchObject({ label: 'roh · odkaz', traced: true });
    expect(snapAt(f, pp, 7000, 3020).snap).toMatchObject({ label: 'hrana · odkaz', traced: true });
    expect(snapAt(f, pp, 7000, 3020).point.y).toBeCloseTo(3000);
  });

  it('základ 20: kolmo k líci odkazu z předchozího bodu; osa stěny odkazu', () => {
    const { f, pp } = twoStoreys();
    const g = snapTrace(f.model, pp).geoms[0]!;
    const face = g.faces.ref;
    const y = face.start.y;
    const r = snapAt(f, pp, 2000, y + 30, vec(2000, 5000));
    expect(r.snap).toMatchObject({ traced: true });
    expect(r.snap?.label).toMatch(/· odkaz$/);
    expect(r.point.y).toBeCloseTo(y);
    const axisY = (g.faces.ref.start.y + g.faces.opp.start.y) / 2;
    expect(snapAt(f, pp, 1000, axisY + 5).snap?.label).toBe('osa · odkaz');
  });

  it('základ 7: vlastní prvek ve stejném bodě má přednost před odkazem', () => {
    const { f, pp } = twoStoreys();
    f.line(vec(0, 0), vec(4000, 0));
    const r = snapAt(f, pp, 3990, 10);
    expect(r.snap?.traced).toBeUndefined();
    expect(r.snap?.wallId).toBeDefined();
  });

  it('základ 24: stěna nakreslená do bodu odkazu se se stěnou jiného podlaží nenapojí', () => {
    const { f, pp } = twoStoreys();
    const end = snapAt(f, pp, 3990, 10).point;
    const id = f.line(end, vec(4000, 3000));
    expect(f.wall(id).storeyId).toBe(f.storeyId);
    expect(Object.values(f.model.relations).some((r) => JSON.stringify(r).includes(id))).toBe(false);
  });

  it('vzhled: odkaz jednotně šedý, výplně a šrafy jako plná světlá šedá, bez kót', () => {
    const { f, pp } = twoStoreys();
    const view = Object.values(f.model.views).find((v) => v.storeyId === pp)!;
    const d = drawView(f.model, view.id);
    expect(d.primitives.some((p) => p.kind === 'hatch' || p.kind === 'fill')).toBe(true);
    const t = traceDrawing(d, { line: '#999999', fill: '#e0e0e0' });
    expect(t.primitives.some((p) => p.kind === 'hatch')).toBe(false);
    for (const p of t.primitives) {
      if (p.kind === 'line') expect(p.stroke.color).toBe('#999999');
      if (p.kind === 'text') expect(p.color).toBe('#999999');
      if (p.kind === 'fill') expect(p.color).toBe('#e0e0e0');
      expect(p.source.dimensionId).toBeUndefined();
    }
    const bare = traceDrawing(d, { line: '#999999', fill: null });
    expect(bare.primitives.every((p) => p.kind === 'line' || p.kind === 'text')).toBe(true);
  });
});
