// Pomůcky testů podkladového listu: vymyšlené cesty v mm papíru (žádná data z reálných výkresů).
import type { Vec2 } from '../geometry/vec.ts';
import type { RawPath, RawSeg, RawSheet, RawText } from './types.ts';

export const v = (x: number, y: number): Vec2 => ({ x, y });

/** Kubická Bézierova křivka oblouku (standardní náhrada, k = 4/3·tan(θ/4)); úhly ve stupních. */
export function bezierArc(c: Vec2, r: number, fromDeg: number, toDeg: number): RawSeg {
  const a0 = (fromDeg * Math.PI) / 180;
  const a1 = (toDeg * Math.PI) / 180;
  const k = (4 / 3) * Math.tan((a1 - a0) / 4);
  const a = v(c.x + r * Math.cos(a0), c.y + r * Math.sin(a0));
  const b = v(c.x + r * Math.cos(a1), c.y + r * Math.sin(a1));
  return {
    a,
    b,
    c1: v(a.x - k * r * Math.sin(a0), a.y + k * r * Math.cos(a0)),
    c2: v(b.x + k * r * Math.sin(a1), b.y - k * r * Math.cos(a1)),
  };
}

/** Oblouk rozdělený na křivky po nejvýš 90°. */
export function bezierArcs(c: Vec2, r: number, fromDeg: number, toDeg: number): RawSeg[] {
  const n = Math.max(1, Math.ceil(Math.abs(toDeg - fromDeg) / 90));
  const step = (toDeg - fromDeg) / n;
  return Array.from({ length: n }, (_, i) => bezierArc(c, r, fromDeg + i * step, fromDeg + (i + 1) * step));
}

export const seg = (a: Vec2, b: Vec2): RawSeg => ({ a, b });

/** Lomená čára z bodů. */
export const polySegs = (...pts: Vec2[]): RawSeg[] => pts.slice(1).map((p, i) => seg(pts[i] as Vec2, p));

export function path(subpaths: RawSeg[][], style: Partial<RawPath> = {}): RawPath {
  return { layer: 'A', color: '#000000', width: 0.25, dash: null, paint: 'stroke', subpaths, ...style };
}

export function text(str: string, at: Vec2, height = 2.5, style: Partial<RawText> = {}): RawText {
  return {
    layer: 'A',
    color: '#000000',
    str,
    at,
    angle: 0,
    height,
    width: str.length * height * 0.6,
    ...style,
  };
}

export function sheet(paths: RawPath[], texts: RawText[] = [], layers: string[] = ['A']): RawSheet {
  return {
    size: { w: 420, h: 297 },
    layers: layers.map((name) => ({ name, visible: true })),
    paths,
    texts,
    images: 0,
  };
}
