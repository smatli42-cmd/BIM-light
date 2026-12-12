import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { snapPoint } from './resolve.ts';
import { ROTATE_STEP, rotateCenterSnap, snapRotation } from './rotate-snap.ts';

describe('pokyn uživatele 2026-12-12 / Otočit: střed otáčení a úhel po 45°', () => {
  it('pokyn 2026-12-12 / Otočit 1: střed výběru je střed obálky všech vybraných prvků', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(4000, 0));
    const b = f.line(vec(0, 2000), vec(0, 6000));
    const r = rotateCenterSnap(f.model, { wallIds: [a, b] });
    expect(r.center?.x).toBeCloseTo(2000, 6);
    expect(r.center?.y).toBeCloseTo(3000, 6);
    expect(r.points[0]?.label).toBe('střed výběru');
  });

  it('pokyn 2026-12-12 / Otočit 1: body prvku – konce, střed čáry, střed prvku', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(4000, 0));
    const pts = rotateCenterSnap(f.model, { wallIds: [a] }).points;
    const at = (x: number, y: number) => pts.filter((p) => Math.hypot(p.x - x, p.y - y) < 1e-6);
    expect(at(0, 0).map((p) => p.label)).toContain('úchyt');
    expect(at(4000, 0).map((p) => p.label)).toContain('úchyt');
    expect(at(2000, 0).length).toBeGreaterThan(0);
    expect(rotateCenterSnap(f.model, {}).center).toBeNull();
  });

  it('pokyn 2026-12-12 / Otočit 1: kurzor u středu výběru se přichytí s popiskem „střed výběru“', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(4000, 0));
    const b = f.line(vec(0, 2000), vec(0, 6000));
    const { points } = rotateCenterSnap(f.model, { wallIds: [a, b] });
    const r = snapPoint(f.model, f.storeyId, vec(2010, 2990), { tolerance: 30, points });
    expect(r.point).toEqual(vec(2000, 3000));
    expect(r.snap?.label).toBe('střed výběru');
  });

  it('pokyn 2026-12-12 / Otočit 2: úhel se přichytí po kroku 45°, volný úhel jen se Shiftem', () => {
    expect(ROTATE_STEP).toBe(45);
    expect(snapRotation(83.2)).toBe(90);
    expect(snapRotation(-30)).toBe(-45);
    expect(snapRotation(10)).toBe(0);
    expect(snapRotation(37, 15)).toBe(30);
    expect(snapRotation(83.237, 45, true)).toBe(83.24);
  });
});
