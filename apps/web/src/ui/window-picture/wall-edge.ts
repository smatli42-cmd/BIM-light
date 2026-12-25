// Ukázková stěna k obrázkům typu a hrana otvoru v ní: vrstvy, osazení rámu v tloušťce stěny, ostění a zateplení
// přetažené přes rám. Typ stěnu nezná – obvodová má zateplení 160, zdivo 300 a omítku 15, vnitřní dveře
// (osazené na střed) stojí v příčce 140 s omítkou (docs/maketa-editor-typu.md, část 3).
import type { Reveal, WindowType } from '@bim-light/core';
import type { P2 } from '../field-picture/solids.ts';
import { isFrameless, overlapOf, revealThickness } from './parts.ts';

export interface WallDepths {
  /** Hranice vrstev od vnějšího líce: omítka, zateplení, jádro (c0..c1), celková tloušťka. */
  readonly plaster: number;
  readonly insulation: number;
  readonly c0: number;
  readonly c1: number;
  readonly total: number;
  /** Přední (vnější) a zadní líc rámu. */
  readonly front: number;
  readonly back: number;
  /** Vztažný líc osazení. */
  readonly ref: number;
  readonly exterior: boolean;
}

export function wallDepths(t: WindowType): WallDepths {
  const partition = t.kind === 'door' && t.placement.ref === 'center';
  const [plaster, insulation, core, inside] = partition ? [10, 0, 140, 10] : [0, 160, 300, 15];
  const c0 = plaster + insulation;
  const c1 = c0 + core;
  const total = c1 + inside;
  const fd = t.frame.depth;
  const { ref, offset } = t.placement;
  const raw = {
    core: c0 + offset,
    exterior: offset,
    center: (total - fd) / 2 + offset,
    interior: total - fd - offset,
  }[ref];
  // Rám drží v tloušťce stěny (jako jádro, window/place.ts).
  const front = Math.max(0, Math.min(Math.max(0, total - fd), raw));
  return {
    plaster,
    insulation,
    c0,
    c1,
    total,
    front,
    back: front + fd,
    ref: { core: c0, exterior: 0, center: total / 2, interior: total }[ref],
    exterior: !partition,
  };
}

export type EdgeSide = 'left' | 'right' | 'top';

/** O kolik zateplení přesahuje přes rám; 0 = rám leží před izolací, stěna ji nemá, nebo se nezalamuje. */
const overFrame = (t: WindowType, d: WallDepths, side: EdgeSide): number => {
  const v = t.revealWrap?.exterior === 'none' ? 0 : overlapOf(t, side === 'top');
  return v > 0 && d.insulation > 0 && d.front >= d.c0 - 1 ? v : 0;
};

/** Zateplení v ostění od hrany otvoru: přes rám, u hlouběji osazeného rámu aspoň zadaná tloušťka (jádro reveal/). */
export function insulationPull(t: WindowType, d: WallDepths, side: EdgeSide): number {
  const over = overFrame(t, d, side);
  const deep = d.insulation > 0 && d.front > d.c0 + 1 && !isFrameless(t) && t.revealWrap?.exterior !== 'none';
  return Math.max(over > 0 ? t.joint + over : 0, deep ? revealThickness(t, side === 'top') : 0);
}

/** Přesah přes rám pro kótu; 0, když zateplení v ostění drží jeho vlastní tloušťka. */
export const insulationOver = (t: WindowType, d: WallDepths, side: EdgeSide): number => {
  const over = overFrame(t, d, side);
  return over > 0 && insulationPull(t, d, side) <= t.joint + over ? over : 0;
};

/** Hloubka ostění od líce; 0 u zalomeného = až k rámu, šikmé jde k rámu vždy (window/cut.ts). */
export const revealDepth = (r: Reveal, zone: number): number =>
  r.kind === 'rebate' && r.depth > 0 ? Math.min(r.depth, zone) : zone;

/** Ostění strany: bezrámové okno překryje stěnou celý rám i se spárou. */
export function revealsAt(t: WindowType, side: EdgeSide): { exterior: Reveal; interior: Reveal } {
  const at = (r: Reveal): Reveal => {
    if (isFrameless(t)) return { ...r, kind: 'rebate', width: -(t.joint + t.frame.width), depth: 0 };
    return r[side] ? r : { ...r, kind: 'straight' };
  };
  return { exterior: at(t.reveals.exterior), interior: at(t.reveals.interior) };
}

/**
 * Hrana otvoru v řezu stěnou: body [u, d], u = o kolik je otvor v hloubce d širší (+) nebo užší (−).
 * Úseky po dvojicích bodů, aby šel nakreslit ostrý zlom.
 */
export function openingEdge(t: WindowType, d: WallDepths, side: EdgeSide): P2[] {
  const { exterior: ex, interior: inn } = revealsAt(t, side);
  const outer = revealDepth(ex, d.front);
  const inner = d.total - revealDepth(inn, d.total - d.back);
  const pull = -insulationPull(t, d, side);
  const u = (v: number): number => {
    let r = v < d.c0 && v < d.front ? pull : 0;
    if (v < outer && ex.kind === 'rebate') r += ex.width;
    if (v < outer && ex.kind === 'splay') r += ex.width * (1 - v / outer);
    if (v > inner && inn.kind === 'rebate') r += inn.width;
    if (v > inner && inn.kind === 'splay') r += (inn.width * (v - inner)) / (d.total - inner);
    return r;
  };
  const cuts = [0, outer, d.c0, d.front, d.back, inner, d.c1, d.total].map((v) => Math.round(v * 10) / 10);
  const at = [...new Set(cuts)].filter((v) => v >= 0 && v <= d.total).sort((a, b) => a - b);
  return at.slice(1).flatMap((b, i): P2[] => {
    const a = at[i] as number;
    return [
      [u(a + 0.01), a],
      [u(b - 0.01), b],
    ];
  });
}

/** Pruh zateplení v ostění mezi zateplením stěny a rámem (souřadnice u, d); null = rám není hlouběji. */
export function revealStrip(t: WindowType, d: WallDepths, side: EdgeSide): P2[] | null {
  const pull = insulationPull(t, d, side);
  if (!pull || d.front <= d.c0 + 1) return null;
  const edge = openingEdge(t, d, side).filter(([, v]) => v >= d.c0 && v <= d.front);
  const points = edge.slice(edge[0]?.[1] === d.c0 && edge[1]?.[1] === d.c0 ? 1 : 0);
  return [...points, ...[...points].reverse().map(([u, v]): P2 => [u - pull, v])];
}

/** Mnohoúhelník vrstvy mezi hloubkami `a` a `b`, od hrany otvoru po `far` (v souřadnicích u, d). */
export function layerPolygon(edge: readonly P2[], a: number, b: number, far: number): P2[] {
  const out: P2[] = [[far, a]];
  for (let i = 0; i < edge.length - 1; i += 2) {
    const [p, q] = [edge[i] as P2, edge[i + 1] as P2];
    if (q[1] <= a || p[1] >= b) continue;
    const at = (d: number): P2 => [p[0] + ((q[0] - p[0]) * (d - p[1])) / (q[1] - p[1] || 1), d];
    out.push(at(Math.max(a, p[1])), at(Math.min(b, q[1])));
  }
  out.push([far, b]);
  return out;
}
