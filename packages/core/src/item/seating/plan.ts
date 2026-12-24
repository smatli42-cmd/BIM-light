// Půdorys kusu pod deskou: otvorem v desce je vidět mísa, okraj a zbytek zakrývá deska – v hrubé a střední
// podrobnosti se nekreslí, v jemné jemně čárkovaně (stejně jako ostatní díly pod plochou, item-template/plan.ts).
import { intersectPolys, type PlanePolygon } from '../../covering/polygon.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { FlatShape } from '../symbol.ts';
import type { SymbolDetail } from '../types.ts';

/** Čára blíž k hraně otvoru se s ní kryje (okraj mísy). */
const EDGE = 6;

type Seg = readonly [Vec2, Vec2];
const edges = (r: readonly Vec2[]): Seg[] => r.map((p, i) => [p, r[(i + 1) % r.length] as Vec2]);

function inRing(r: readonly Vec2[], p: Vec2): boolean {
  let inside = false;
  for (const [a, b] of edges(r))
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  return inside;
}

function dist(p: Vec2, [a, b]: Seg): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** Dělení úsečky hranami otvorů (parametry 0–1). */
function splits([a, b]: Seg, rings: readonly (readonly Vec2[])[]): number[] {
  const d = { x: b.x - a.x, y: b.y - a.y };
  const ts = [0, 1];
  for (const [p, q] of rings.flatMap((r) => edges(r))) {
    const e = { x: q.x - p.x, y: q.y - p.y };
    const den = d.x * e.y - d.y * e.x;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((p.x - a.x) * e.y - (p.y - a.y) * e.x) / den;
    const u = ((p.x - a.x) * d.y - (p.y - a.y) * d.x) / den;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
  }
  return ts.sort((x, y) => x - y);
}

type Seen = 'seen' | 'hidden' | 'edge';

function kindAt(p: Vec2, rings: readonly (readonly Vec2[])[]): Seen {
  if (rings.some((r) => edges(r).some((s) => dist(p, s) < EDGE))) return 'edge';
  return rings.some((r) => inRing(r, p)) ? 'seen' : 'hidden';
}

type Line = Extract<FlatShape, { kind: 'line' }>;

/** Čára rozdělená na viditelné a zakryté úseky. */
function splitLine(l: Line, rings: readonly (readonly Vec2[])[], fine: boolean): FlatShape[] {
  const segs = l.closed ? edges(l.points) : edges(l.points).slice(0, -1);
  const parts = segs.flatMap(([a, b]) => {
    const ts = splits([a, b], rings);
    const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    return ts.slice(1).map((t1, k) => {
      const t0 = ts[k] as number;
      return { a: at(t0), b: at(t1), kind: kindAt(at((t0 + t1) / 2), rings) };
    });
  });
  const first = parts[0];
  if (!first) return [];
  if (parts.every((x) => x.kind === first.kind))
    return first.kind === 'seen' ? [l] : first.kind === 'hidden' && fine ? [{ ...l, role: 'hidden' }] : [];
  const out: FlatShape[] = [];
  let run: typeof parts = [];
  const flush = () => {
    const head = run[0];
    if (head && (head.kind === 'seen' || (head.kind === 'hidden' && fine)))
      out.push({
        kind: 'line',
        points: [head.a, ...run.map((x) => x.b)],
        closed: false,
        role: head.kind === 'hidden' ? 'hidden' : l.role,
      });
    run = [];
  };
  for (const x of parts) {
    if (run[0] && run[0].kind !== x.kind) flush();
    run.push(x);
  }
  flush();
  return out;
}

const solid = (r: readonly Vec2[]): PlanePolygon => ({ outer: r, holes: [] });

/** Tvary značky kusu pod deskou; `openings` = otvory v desce v soustavě kusu. */
export function underPlan(
  shapes: readonly FlatShape[],
  openings: readonly (readonly Vec2[])[],
  detail: SymbolDetail,
): FlatShape[] {
  const rim = openings.map((points): FlatShape => ({
    kind: 'line',
    points: [...points],
    closed: true,
    role: 'outline',
  }));
  if (detail === 'coarse') return rim;
  const inner = shapes.flatMap((s): FlatShape[] =>
    s.kind === 'line'
      ? splitLine(s, openings, detail === 'fine')
      : intersectPolys([{ outer: s.points, holes: s.holes ?? [] }], openings.map(solid)).map((p) => ({
          kind: 'fill',
          points: [...p.outer],
          ...(p.holes.length && { holes: p.holes.map((h) => [...h]) }),
        })),
  );
  return [...rim, ...inner];
}
