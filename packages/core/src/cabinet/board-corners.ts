// Rohy desky a jejich zaoblení číslem (průchod nábytkem 3): roh = místo, kde se potkají dvě hrany obrysu, i když je už
// zaoblený. Zaoblení je oblouk, který na hrany hladce navazuje; poloměr 0 = ostrý roh.
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Contour } from '../profile/types.ts';
import { boardOutlineEdges, type OutlineEdge } from './board-edges.ts';
import { boardOutline } from './board-outline.ts';
import { edgeTangent } from './edge-profile.ts';
import type { Board } from './types.ts';

export interface BoardCorner {
  /** Pořadí rohu na obrysu; zaoblením se nemění. */
  readonly index: number;
  readonly name: string;
  /** Vrchol ostrého rohu v rovině dílce. */
  readonly at: Vec2;
  readonly radius: number;
  /** Největší poloměr, který se při dnešních sousedních rozích vejde. */
  readonly max: number;
}

interface Vertex {
  readonly p: Vec2;
  readonly r: number;
  /** Vyboulení úseku k dalšímu vrcholu. */
  readonly bulge: number;
  readonly names: readonly [string, string];
}

const EPS = 0.01;
const cross = (a: Vec2, b: Vec2) => a.x * b.y - a.y * b.x;
const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y;
const at = <T>(list: readonly T[], i: number): T => list[(i + list.length) % list.length] as T;

/** Oblouk je zaoblený roh: hladce navazuje z obou stran a aspoň na jedné je rovná hrana. */
export function isRoundedCorner(edges: readonly OutlineEdge[], e: OutlineEdge): boolean {
  if (!e.bulge || Math.abs(e.bulge) > 0.98) return false;
  const [p, q] = [at(edges, e.index - 1), at(edges, e.index + 1)];
  if (p.bulge && q.bulge) return false;
  const smooth = (a: Vec2, b: Vec2) => dot(a, b) > 0.999;
  return (
    smooth(edgeTangent(p, true), edgeTangent(e, false)) && smooth(edgeTangent(e, true), edgeTangent(q, false))
  );
}

/** Obrys bez zaoblení: vrcholy s poloměrem. */
function skeleton(b: Board): Vertex[] {
  const edges = boardOutlineEdges(b);
  const arc = edges.map((e) => isRoundedCorner(edges, e));
  return edges.flatMap((e): Vertex[] => {
    const prev = at(edges, e.index - 1);
    if (arc[e.index]) {
      const [d, next] = [edgeTangent(e, false), at(edges, e.index + 1)];
      // Tečny oblouku mají od vrcholu stejnou délku: tětiva / (2 · cos poloviny odklonu).
      const half = 2 * Math.atan(Math.abs(e.bulge));
      const t = dist(e.a, e.b) / (2 * Math.cos(half));
      const p = { x: e.a.x + d.x * t, y: e.a.y + d.y * t };
      const bulge = arc[next.index] ? 0 : next.bulge;
      return [{ p, r: t / Math.tan(half), bulge, names: [prev.name, next.name] }];
    }
    if (arc[prev.index]) return [];
    return [{ p: e.a, r: 0, bulge: e.bulge, names: [prev.name, e.name] }];
  });
}

/** Tangenta poloviny odklonu hran ve vrcholu i a její znaménko; null = tady roh není (oblouk, rovná hrana). */
function turnAt(vs: readonly Vertex[], i: number): number | null {
  const [p, v, q] = [at(vs, i - 1), at(vs, i), at(vs, i + 1)];
  if (p.bulge || v.bulge) return null;
  const [a, b] = [
    { x: v.p.x - p.p.x, y: v.p.y - p.p.y },
    { x: q.p.x - v.p.x, y: q.p.y - v.p.y },
  ];
  const turn = Math.atan2(cross(a, b), dot(a, b));
  return Math.abs(turn) < 0.01 || Math.abs(turn) > 3.1 ? null : Math.tan(turn / 2);
}

const ORDER: readonly string[] = ['horní', 'dolní', 'přední', 'zadní', 'levá', 'pravá'];
const SIDE: Readonly<Record<string, string>> = { levá: 'levý', pravá: 'pravý' };
function nameOf(names: readonly [string, string], i: number): string {
  if (names.some((n) => n === 'šikmá' || n === 'oblouk')) return `roh ${i + 1}`;
  const own = [...names].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return own.map((n) => SIDE[n] ?? n).join(' ');
}

/** Rohy dílce mezi rovnými hranami. */
export function boardCorners(b: Board): BoardCorner[] {
  const vs = skeleton(b);
  const cut = vs.map((v, i) => v.r * Math.abs(turnAt(vs, i) ?? 0));
  return vs.flatMap((v, i) => {
    const k = turnAt(vs, i);
    if (k === null) return [];
    const room = Math.min(
      dist(at(vs, i - 1).p, v.p) - at(cut, i - 1),
      dist(v.p, at(vs, i + 1).p) - at(cut, i + 1),
    );
    const max = Math.max(0, Math.floor(room / Math.abs(k) + EPS));
    return [{ index: i, name: nameOf(v.names, i), at: v.p, radius: Math.round(v.r * 10) / 10, max }];
  });
}

/**
 * Obrys se zaoblenými rohy `corners` (pořadí z boardCorners) o poloměru `radius`; ostatní rohy drží svůj. Název rohu
 * = poloměr se vedle sousedů nevejde.
 */
export function withRoundedCorners(b: Board, corners: readonly number[], radius: number): Contour | string {
  const vs = skeleton(b).map((v, i) => (corners.includes(i) ? { ...v, r: radius } : v));
  const cut = vs.map((v, i) => v.r * Math.abs(turnAt(vs, i) ?? 0));
  const points: Vec2[] = [];
  const bulges: number[] = [];
  for (const [i, v] of vs.entries()) {
    const [p, q, t] = [at(vs, i - 1), at(vs, i + 1), at(cut, i)];
    if (t + at(cut, i + 1) > dist(v.p, q.p) + EPS && !v.bulge)
      return nameOf(corners.includes(i) ? v.names : q.names, corners.includes(i) ? i : (i + 1) % vs.length);
    const toward = (o: Vec2): Vec2 => {
      const d = dist(v.p, o) || 1;
      return { x: v.p.x + ((o.x - v.p.x) * t) / d, y: v.p.y + ((o.y - v.p.y) * t) / d };
    };
    if (t < EPS) {
      points.push(v.p);
      bulges.push(v.bulge);
      continue;
    }
    points.push(toward(p.p), toward(q.p));
    bulges.push(Math.tan(Math.atan(turnAt(vs, i) ?? 0) / 2), 0);
  }
  // Rovná hrana, kterou oblouky spotřebovaly celou, vypadne.
  const keep = points.map((p, i) => bulges[i] !== 0 || dist(p, at(points, i + 1)) > EPS);
  const { holes } = boardOutline(b);
  return {
    points: points.filter((_, i) => keep[i]),
    bulges: bulges.filter((_, i) => keep[i]),
    ...(holes && { holes }),
  };
}
