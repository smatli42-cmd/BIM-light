// Hrany obrysu dílce (atyp A3b, profil hrany): úsek i obrysu jde z bodu i do bodu i + 1 (poslední do prvního),
// u obdélníku 0 = dolní / přední, 1 = pravá / zadní, 2 = horní / zadní, 3 = levá / přední podle natočení.
// Název hrany podle vnější normály v soustavě skříně (přední, zadní, levá, pravá, horní, dolní), jinak šikmá
// nebo oblouk – pro výpis, panel dílce a dotaz cabinet.boardEdges.
import { contourRings } from '../profile/contour.ts';
import type { Contour } from '../profile/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { boardOutline } from './board-outline.ts';
import type { Board, BoardOrientation } from './types.ts';

export interface OutlineEdge {
  readonly index: number;
  readonly a: Vec2;
  readonly b: Vec2;
  /** Vyboulení úseku (0 = přímá hrana). */
  readonly bulge: number;
  readonly length: number;
  readonly name: string;
}

/** Osa skříně (x, y, z) pro osy roviny dílce u a v. */
const AXES: Readonly<Record<BoardOrientation, readonly ['x' | 'y' | 'z', 'x' | 'y' | 'z']>> = {
  front: ['x', 'z'],
  side: ['y', 'z'],
  flat: ['x', 'y'],
};

const NAMES: Readonly<Record<string, string>> = {
  'x-': 'levá',
  'x+': 'pravá',
  'y-': 'přední',
  'y+': 'zadní',
  'z-': 'dolní',
  'z+': 'horní',
};

/** Název přímé hrany a → b (obrys proti směru hodin, vnější normála vpravo od směru). */
export function edgeName(o: BoardOrientation, a: Vec2, b: Vec2): string {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const n = { u: (b.y - a.y) / len, v: -(b.x - a.x) / len };
  const [au, av] = AXES[o];
  if (Math.abs(n.u) > 0.999) return NAMES[`${au}${n.u > 0 ? '+' : '-'}`] ?? 'šikmá';
  if (Math.abs(n.v) > 0.999) return NAMES[`${av}${n.v > 0 ? '+' : '-'}`] ?? 'šikmá';
  return 'šikmá';
}

/** Úseky vnějšího kruhu obrysu. */
export function contourEdges(c: Contour, o: BoardOrientation): OutlineEdge[] {
  const [outer] = contourRings(c);
  const pts = outer?.points ?? [];
  return pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length] as Vec2;
    const bulge = outer?.bulges[i] ?? 0;
    const chord = Math.hypot(b.x - a.x, b.y - a.y);
    const arc = Math.abs(bulge) > 1e-9;
    // Délka oblouku z tětivy a středového úhlu (4 · atan(vyboulení)).
    const angle = 4 * Math.atan(Math.abs(bulge));
    const length = arc ? (chord / (2 * Math.sin(angle / 2))) * angle : chord;
    return { index: i, a, b, bulge, length, name: arc ? 'oblouk' : edgeName(o, a, b) };
  });
}

/** Hrany dílce (platný obrys, u obdélníku čtyři). */
export const boardOutlineEdges = (b: Board): OutlineEdge[] => contourEdges(boardOutline(b), b.orientation);

const near = (p: Vec2, q: Vec2, a: Vec2) => {
  const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  return Math.abs(((q.x - p.x) * (a.y - p.y) - (q.y - p.y) * (a.x - p.x)) / d) < 0.5;
};

/** Tentýž oblouk obrysu (stejné konce i vyboulení). */
export const sameArc = (e: OutlineEdge, x: OutlineEdge): boolean =>
  !!e.bulge &&
  Math.abs(e.bulge - x.bulge) < 1e-3 &&
  Math.hypot(e.a.x - x.a.x, e.a.y - x.a.y) < 0.5 &&
  Math.hypot(e.b.x - x.b.x, e.b.y - x.b.y) < 0.5;

/**
 * Profily hran přenesené na nový obrys: přímá hrana nového obrysu na stejné přímce a se stejným směrem jako
 * profilovaná hrana starého (seříznutý roh hranu zkrátí, profil zůstane), oblouk jen beze změny. Hrana, která zanikla, profil ztratí.
 */
export function remapEdgeProfiles(
  before: readonly OutlineEdge[],
  after: readonly OutlineEdge[],
  profiles: Readonly<Record<string, string>> | undefined,
): Record<string, string> | undefined {
  if (!profiles) return undefined;
  const out: Record<string, string> = {};
  for (const [k, id] of Object.entries(profiles)) {
    const e = before[Number(k)];
    if (!e) continue;
    const hit = after.find((x) =>
      e.bulge
        ? sameArc(e, x)
        : !x.bulge &&
          near(e.a, e.b, x.a) &&
          near(e.a, e.b, x.b) &&
          (x.b.x - x.a.x) * (e.b.x - e.a.x) + (x.b.y - x.a.y) * (e.b.y - e.a.y) > 0,
    );
    if (hit) out[String(hit.index)] = id;
  }
  return Object.keys(out).length ? out : undefined;
}
