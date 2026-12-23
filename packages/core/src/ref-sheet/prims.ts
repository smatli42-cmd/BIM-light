// Rozložení cest listu na jednotlivé kusy (úsečka, oblouk, křivka) a odstranění duplicit
// (navrh-pdf-podklad 4.3 kroky 1 a 3). Kus nese vzhled; spojování podle vzhledu dělají další kroky.
import { dist, type Vec2 } from '../geometry/vec.ts';
import { bezierAt, bezierIsLine, bezierToArc } from './arcs.ts';
import type { RawPath, RawSeg, RefStyle } from './types.ts';

export type Prim =
  | { readonly kind: 'line'; readonly s: RefStyle; readonly a: Vec2; readonly b: Vec2 }
  | {
      readonly kind: 'arc';
      readonly s: RefStyle;
      readonly a: Vec2;
      readonly b: Vec2;
      readonly c: Vec2;
      readonly r: number;
      /** Radiány, kladné proti směru hodin. */
      readonly sweep: number;
    }
  | {
      readonly kind: 'curve';
      readonly s: RefStyle;
      readonly a: Vec2;
      readonly c1: Vec2;
      readonly c2: Vec2;
      readonly b: Vec2;
    };

/** Vyplněná plocha (šipka kóty, plná výplň) – nespojuje se. */
export interface FillPrim {
  readonly s: RefStyle;
  readonly points: readonly Vec2[];
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** Klíč vzhledu: kusy se spojují jen se stejnou hladinou, barvou, tloušťkou a čárkováním. */
export const styleKey = (s: RefStyle): string =>
  `${s.layer}|${s.color}|${r3(s.width)}|${s.dash?.map(r3).join(',') ?? ''}`;

const styleOf = (p: RawPath): RefStyle => ({ layer: p.layer, color: p.color, width: p.width, dash: p.dash });

/** Jeden úsek cesty jako kus; null = nulová délka. */
function primOf(seg: RawSeg, s: RefStyle, tol: number, arcs: boolean): { prim: Prim; arc: boolean } | null {
  if (!seg.c1 || !seg.c2 || bezierIsLine(seg, tol)) {
    return dist(seg.a, seg.b) < 1e-6 ? null : { prim: { kind: 'line', s, a: seg.a, b: seg.b }, arc: false };
  }
  const fit = arcs ? bezierToArc(seg, tol) : null;
  if (fit) return { prim: { kind: 'arc', s, a: seg.a, b: seg.b, ...fit }, arc: true };
  return { prim: { kind: 'curve', s, a: seg.a, c1: seg.c1, c2: seg.c2, b: seg.b }, arc: false };
}

/** Body obrysu výplně (u křivky i její střed). */
function fillPoints(sub: readonly RawSeg[]): Vec2[] {
  const pts: Vec2[] = [];
  for (const seg of sub) {
    pts.push(seg.a);
    if (seg.c1 && seg.c2) pts.push(bezierAt(seg, 0.5));
  }
  const last = sub[sub.length - 1];
  if (last && dist(last.b, sub[0]?.a ?? last.b) > 1e-6) pts.push(last.b);
  return pts;
}

/** Rozloží cesty na kusy a výplně; vrací i počet úseků a oblouků z křivek. */
export function explode(paths: readonly RawPath[], tol: number, withArcs = true) {
  const prims: Prim[] = [];
  const fills: FillPrim[] = [];
  let segments = 0;
  let arcs = 0;
  for (const p of paths) {
    const s = styleOf(p);
    for (const sub of p.subpaths) {
      segments += sub.length;
      if (p.paint !== 'stroke' && sub.length > 0) fills.push({ s, points: fillPoints(sub) });
      if (p.paint === 'fill') continue;
      for (const seg of sub) {
        const r = primOf(seg, s, tol, withArcs);
        if (!r) continue;
        prims.push(r.prim);
        if (r.arc) arcs++;
      }
    }
  }
  return { prims, fills, segments, arcs };
}

const pt = (p: Vec2, tol: number) => `${Math.round(p.x / tol)},${Math.round(p.y / tol)}`;

/** Bod uprostřed oblouku (rozliší dva půlkruhy téže kružnice). */
function arcMid(p: Extract<Prim, { kind: 'arc' }>): Vec2 {
  const [x, y] = [p.a.x - p.c.x, p.a.y - p.c.y];
  const [cos, sin] = [Math.cos(p.sweep / 2), Math.sin(p.sweep / 2)];
  return { x: p.c.x + x * cos - y * sin, y: p.c.y + x * sin + y * cos };
}

/** Klíč tvaru nezávislý na směru kreslení. */
function shapeKey(p: Prim, tol: number): string {
  const ends = [pt(p.a, tol), pt(p.b, tol)].sort().join(';');
  if (p.kind === 'line') return `L${ends}`;
  if (p.kind === 'arc')
    return `A${ends};${pt(p.c, tol)};${pt(arcMid(p), tol)};${Math.round(Math.abs(p.sweep) * 1000)}`;
  return `C${[pt(p.c1, tol), pt(p.c2, tol)].sort().join(';')};${ends}`;
}

/** Odstraní kusy nakreslené dvakrát (stejný vzhled a tvar v toleranci); vrací zbylé a počet smazaných. */
export function dedupe(prims: readonly Prim[], tol: number): { prims: Prim[]; duplicates: number } {
  const seen = new Set<string>();
  const out: Prim[] = [];
  for (const p of prims) {
    const k = `${styleKey(p.s)}#${shapeKey(p, tol)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  return { prims: out, duplicates: prims.length - out.length };
}
