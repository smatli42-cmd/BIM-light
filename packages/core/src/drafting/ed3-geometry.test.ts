import { describe, expect, it } from 'vitest';
import { arcData, dist, type Path, type Vec2 } from '../geometry/index.ts';
import { ellipsePath, fitPath, polygonPath, tangentArc, tangentArcEnd } from './curves.ts';
import { pathSegments, shapeSegments } from './path.ts';
import { insidePath, regionAt } from './region.ts';
import { circleTTR, lineTT } from './tangents.ts';

const v = (x: number, y: number): Vec2 => ({ x, y });
const line = (a: Vec2, b: Vec2): Path => ({ kind: 'line', start: a, end: b });
const circle = (c: Vec2, r: number) => shapeSegments({ kind: 'circle', center: c, radius: r });
const square = (x0: number, y0: number, x1: number, y1: number): Path[] => [
  line(v(x0, y0), v(x1, y0)),
  line(v(x1, y0), v(x1, y1)),
  line(v(x1, y1), v(x0, y1)),
  line(v(x0, y1), v(x0, y0)),
];

describe('navrh-editor-2d-2 / ED3: konstrukce tvarů', () => {
  it('ED3 4: mnohoúhelník 6 stran opsaný kružnici R 50 → hrana 57,7', () => {
    const p = polygonPath(v(0, 0), 50, 6, false);
    expect(p.points).toHaveLength(6);
    expect(dist(p.points[0] as Vec2, p.points[1] as Vec2)).toBeCloseTo(57.735, 2);
    const ins = polygonPath(v(0, 0), 50, 6, true);
    expect(dist(ins.points[0] as Vec2, v(0, 0))).toBeCloseTo(50, 6);
  });

  it('ED3 5: elipsa 400 × 250 natočená o 30° – body na elipse, uzavřená; oblouk 0–180° otevřený', () => {
    const c = v(0, 0);
    const end = v(200 * Math.cos(Math.PI / 6), 200 * Math.sin(Math.PI / 6));
    const e = ellipsePath(c, end, 125 / 200);
    expect(e.closed).toBe(true);
    for (const s of pathSegments(e)) {
      const q = s.start;
      // Souřadnice v natočené soustavě: (x/a)² + (y/b)² = 1.
      const a = -Math.PI / 6;
      const x = q.x * Math.cos(a) - q.y * Math.sin(a);
      const y = q.x * Math.sin(a) + q.y * Math.cos(a);
      expect((x / 200) ** 2 + (y / 125) ** 2).toBeCloseTo(1, 6);
      const m = { x: 0, y: 0 };
      void m;
    }
    const half = ellipsePath(c, end, 0.625, 0, 180);
    expect(half.closed).toBe(false);
    expect(dist(half.points[0] as Vec2, end)).toBeLessThan(1e-6);
    expect(dist(half.points.at(-1) as Vec2, { x: -end.x, y: -end.y })).toBeLessThan(1e-6);
  });

  it('ED3: volná křivka prochází zadanými body', () => {
    const pts = [v(0, 0), v(100, 50), v(200, 0), v(300, 60)];
    const p = fitPath(pts);
    expect(p?.closed).toBe(false);
    for (const q of pts) expect(p?.points.some((x) => dist(x, q) < 1e-6)).toBe(true);
  });

  it('ED3 3: tečný oblouk z konce úsečky – začíná tečně; poloměr + úhel dá konec', () => {
    const a = tangentArc(v(100, 0), v(1, 0), v(200, 100));
    expect(a?.radius).toBeCloseTo(100, 6);
    expect(a?.center.x).toBeCloseTo(100, 6);
    expect(a?.center.y).toBeCloseTo(100, 6);
    const e = tangentArcEnd(v(100, 0), v(1, 0), 100, 90);
    expect(e.x).toBeCloseTo(200, 6);
    expect(e.y).toBeCloseTo(100, 6);
  });

  it('ED3 2: kružnice TTR R 30 mezi čarami svírajícími 60° – dotýká se obou', () => {
    const a = line(v(0, 0), v(1000, 0));
    const b = line(v(0, 0), v(500, 500 * Math.tan(Math.PI / 3)));
    const c = circleTTR(a, b, 30, v(100, 0), v(50, 86));
    expect(c).not.toBeNull();
    expect((c as Vec2).y).toBeCloseTo(30, 6);
    // Vzdálenost od druhé čáry = 30.
    const d = Math.abs(Math.sin(Math.PI / 3) * (c as Vec2).x - Math.cos(Math.PI / 3) * (c as Vec2).y);
    expect(d).toBeCloseTo(30, 6);
  });

  it('ED3 1: tečna – tečna ke kružnicím R 100 a R 60 → vnější tečna', () => {
    const t = lineTT({ c: v(0, 0), r: 100 }, { c: v(500, 0), r: 60 }, v(0, 100), v(500, 60));
    expect(t).not.toBeNull();
    const [p, q] = t as [Vec2, Vec2];
    expect(dist(p, v(0, 0))).toBeCloseTo(100, 6);
    expect(dist(q, v(500, 0))).toBeCloseTo(60, 6);
    // Kolmost poloměru k tečně v obou bodech.
    const d = { x: q.x - p.x, y: q.y - p.y };
    expect(p.x * d.x + p.y * d.y).toBeCloseTo(0, 4);
    expect((q.x - 500) * d.x + q.y * d.y).toBeCloseTo(0, 4);
    expect(p.y).toBeGreaterThan(0);
    expect(q.y).toBeGreaterThan(0);
  });
});

describe('navrh-editor-2d-2 / ED3 6: šrafa klikem do oblasti', () => {
  it('čtyři čáry a kružnice uvnitř → obrys se čtyřmi vrcholy a jeden ostrůvek', () => {
    const r = regionAt([...square(0, 0, 1000, 600), ...circle(v(500, 300), 100)], v(100, 100));
    expect(r).not.toBeNull();
    expect(r?.boundary.points).toHaveLength(4);
    expect(r?.holes).toHaveLength(1);
    expect(insidePath(v(500, 300), r?.boundary as never)).toBe(true);
  });

  it('klik do kružnice → jen kružnice, bez ostrůvků', () => {
    const r = regionAt([...square(0, 0, 1000, 600), ...circle(v(500, 300), 100)], v(500, 300));
    expect(r?.holes).toHaveLength(0);
    const arcs = pathSegments(r?.boundary as never).filter((s) => s.kind === 'arc');
    expect(arcs.length).toBeGreaterThan(0);
    expect(arcData(arcs[0] as Extract<Path, { kind: 'arc' }>).radius).toBeCloseTo(100, 6);
  });

  it('čáry, které se kříží a přesahují, uzavřou oblast; otevřený tvar ne', () => {
    const cross = [
      line(v(-50, 0), v(1050, 0)),
      line(v(1000, -50), v(1000, 650)),
      line(v(1050, 600), v(-50, 600)),
      line(v(0, 650), v(0, -50)),
    ];
    const r = regionAt(cross, v(500, 300));
    expect(r?.boundary.points).toHaveLength(4);
    expect(regionAt(cross.slice(0, 3), v(500, 300))).toBeNull();
  });

  it('ostrůvek v ostrůvku – šrafuje se jen nejvnější', () => {
    const segs = [...square(0, 0, 1000, 1000), ...square(200, 200, 800, 800), ...square(400, 400, 600, 600)];
    const r = regionAt(segs, v(100, 100));
    expect(r?.holes).toHaveLength(1);
  });
});
