// Dokončení tvaru z DXF pro 2D kresbu: zaokrouhlení, vypuštění nulových čar, drobné kružnice a čáry jako křivka
// (příkazy kresby chtějí čáru aspoň 0,5 mm a poloměr nad 0,5 mm), výška písma v mezích 1–20 mm na papíře.
import type { DraftPath, DraftShape } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { arcSegment } from '../drafting/path.ts';
import { cleanPath, pathShape } from './paths.ts';

type Of<K extends DraftShape['kind']> = Extract<DraftShape, { kind: K }>;

const EPS = 1e-3;
const SMALL = 0.501;
const r4 = (v: number) => Math.round(v * 1e4) / 1e4 || 0;
const r9 = (v: number) => Math.round(v * 1e9) / 1e9 || 0;
const pt = (p: Vec2): Vec2 => ({ x: r4(p.x), y: r4(p.y) });

const path = (p: DraftPath): DraftPath => {
  const c = cleanPath(p, EPS);
  return { points: c.points.map(pt), bulges: c.bulges.map(r9), closed: c.closed };
};

const asPath = (points: Vec2[], bulges: number[], closed: boolean): DraftShape => ({
  kind: 'polyline',
  path: { points: points.map(pt), bulges: bulges.map(r9), closed },
});

const isArea = (p: DraftPath) => p.points.length > 2 || p.bulges.some((b) => Math.abs(b) > 1e-9);

function finishPath(raw: DraftPath): DraftShape | null {
  const s = pathShape(raw, EPS);
  if (s?.kind === 'arc') return finishArc(s);
  if (s?.kind === 'polyline') return { kind: 'polyline', path: path(s.path) };
  if (s?.kind !== 'line') return null;
  const short = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) < SMALL;
  return short ? asPath([s.a, s.b], [0], false) : { kind: 'line', a: pt(s.a), b: pt(s.b) };
}

function finishCircle({ center: c, radius: r }: Of<'circle'>): DraftShape | null {
  if (r < EPS) return null;
  if (r > SMALL) return { kind: 'circle', center: pt(c), radius: r4(r) };
  const ends = [
    { x: c.x + r, y: c.y },
    { x: c.x - r, y: c.y },
  ];
  return asPath(ends, [1, 1], true);
}

function finishArc(s: Of<'arc'>): DraftShape | null {
  if (s.radius < EPS) return null;
  if (s.radius > SMALL)
    return { ...s, center: pt(s.center), radius: r4(s.radius), start: r9(s.start), end: r9(s.end) };
  const a = arcSegment(s.center, s.radius, s.start, s.end);
  return asPath([a.start, a.end], [a.kind === 'arc' ? a.bulge : 0], false);
}

function finishHatch(s: Of<'hatch'>, color: string): DraftShape | null {
  const boundary = path(s.boundary);
  if (!isArea(boundary)) return null;
  const holes = s.holes.map(path).filter(isArea);
  return { ...s, boundary, holes, fillColor: s.fillColor === null ? null : color };
}

/**
 * Tvar připravený k uložení; null = nic by nebylo vidět. `textK` = výška písma v mm výkresu → mm na papíře,
 * `color` = barva výplně.
 */
export function finishShape(s: DraftShape, textK: number, color: string): DraftShape | null {
  if (s.kind === 'line') return finishPath({ points: [s.a, s.b], bulges: [0], closed: false });
  if (s.kind === 'polyline') return finishPath(s.path);
  if (s.kind === 'circle') return finishCircle(s);
  if (s.kind === 'arc') return finishArc(s);
  if (s.kind === 'hatch') return finishHatch(s, color);
  if (s.kind !== 'text') return null;
  const height = Math.round(s.height * textK * 100) / 100;
  return { ...s, at: pt(s.at), height: Math.min(20, Math.max(1, height)) };
}
