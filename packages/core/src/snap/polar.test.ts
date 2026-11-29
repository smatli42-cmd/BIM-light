import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { snapEdgeDirs, snapGeometry, snapPoint } from './resolve.ts';
import { snapOutlines } from './outline-snap.ts';

const DEG = Math.PI / 180;
const dirOf = (p: { x: number; y: number }, from: { x: number; y: number }) =>
  Math.atan2(p.y - from.y, p.x - from.x) / DEG;

describe('pravidla-interakce / přesun a kopie 1: polární a objektové sledování pomocné čáry', () => {
  it('pravidla-interakce / přesun a kopie 1: směr od základního bodu se přichytí po 15°', () => {
    const f = fixture();
    const from = vec(0, 0);
    const raw = { x: 5000 * Math.cos(31.5 * DEG), y: 5000 * Math.sin(31.5 * DEG) };
    const r = snapPoint(f.model, f.storeyId, raw, { tolerance: 10, from, angleStep: 15 });
    expect(dirOf(r.point, from)).toBeCloseTo(30, 6);
    expect(r.snap?.label).toBe('30°');
    // Bez kroku 15° (kreslení stěn) zůstane krok 45°: 31,5° se nepřitáhne.
    const free = snapPoint(f.model, f.storeyId, raw, { tolerance: 10, from });
    expect(free.snap?.kind).not.toBe('angle');
  });

  it('pravidla-interakce / přesun a kopie 1: rovnoběžně a kolmo k hraně jiného prvku (stěna pod 37°)', () => {
    const f = fixture();
    f.line(vec(10000, 10000), vec(10000 + 4000 * Math.cos(37 * DEG), 10000 + 4000 * Math.sin(37 * DEG)));
    const dirs = snapEdgeDirs(snapGeometry(f.model, f.storeyId), snapOutlines(f.model, f.storeyId));
    const from = vec(0, 0);
    const at = (deg: number) => ({ x: 3000 * Math.cos(deg * DEG), y: 3000 * Math.sin(deg * DEG) });
    const o = { tolerance: 10, from, angleStep: 15, edgeDirs: dirs };
    const par = snapPoint(f.model, f.storeyId, at(38.5), o);
    expect(dirOf(par.point, from)).toBeCloseTo(37, 6);
    expect(par.snap?.label).toBe('rovnoběžně s hranou');
    const perp = snapPoint(f.model, f.storeyId, at(126), o);
    expect(dirOf(perp.point, from)).toBeCloseTo(127, 6);
    expect(perp.snap?.label).toBe('kolmo k hraně');
  });

  it('pravidla-interakce / přesun a kopie 1: úchyty vybraných prvků jsou body přichycení', () => {
    const f = fixture();
    const r = snapPoint(f.model, f.storeyId, vec(1003, 2004), { tolerance: 20, points: [vec(1000, 2000)] });
    expect(r.point).toEqual(vec(1000, 2000));
    expect(r.snap?.label).toBe('úchyt');
  });
});
