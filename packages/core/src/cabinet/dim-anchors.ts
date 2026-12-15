// Řídicí kóty editoru atypu (navrh-atyp-nabytek-2 3.4, A1a): bod vlastní kóty může být odkaz na hranu dílce
// (dílec + hrana x0 / x1 / y0 / y1 / z0 / z1 v lokální soustavě skříně) místo souřadnice. Kóta se tak drží
// posunutého dílce a se smazaným dílcem zmizí. Uložené body zůstávají: u odkazu je souřadnice podél kóty
// z hrany dílce a souřadnice napříč z uloženého bodu sevřená do rozsahu dílce (vynášecí čára k dílci).
import type { Vec2 } from '../geometry/index.ts';
import { anchorBox, anchorKey, anchorTargets } from './dim-cutouts.ts';
import type { LocalBox } from './frame.ts';
import type { Cabinet, CabinetDim, CabinetDimView } from './types.ts';

export type LocalAxis = 'x' | 'y' | 'z';
export type BoxEdge = 'x0' | 'x1' | 'y0' | 'y1' | 'z0' | 'z1';
export const BOX_EDGES: readonly BoxEdge[] = ['x0', 'x1', 'y0', 'y1', 'z0', 'z1'];

/** Odkaz bodu kóty na hranu (plochu) dílce, nebo hranu výřezu `cutout` v dílci (dim-cutouts.ts). */
export interface DimAnchor {
  readonly board: string;
  readonly edge: BoxEdge;
  readonly cutout?: string;
  /** Osa kvádru po ose hrany (šatní tyč, atyp A2): hodnota = střed místo líce. */
  readonly axis?: true;
}

/** Lokální osy pohledu: [vodorovná, svislá] (čelo x, z; řez y, z; půdorys x, y). */
export const VIEW_AXES: Readonly<Record<CabinetDimView, readonly [LocalAxis, LocalAxis]>> = {
  front: ['x', 'z'],
  section: ['y', 'z'],
  plan: ['x', 'y'],
};

const SIZE = { x: 'dx', y: 'dy', z: 'dz' } as const;

/** Souřadnice hrany dílce v lokální soustavě skříně. */
export function edgeValue(k: LocalBox, e: BoxEdge): number {
  const a = e[0] as LocalAxis;
  return e[1] === '0' ? k[a] : k[a] + k[SIZE[a]];
}

/** Rozsah kvádru po ose. */
export const boxRange = (k: LocalBox, a: LocalAxis): [number, number] => [k[a], k[a] + k[SIZE[a]]];

/** Je řetěz bodů vodorovný (podle prvního a posledního bodu – delší průmět)? */
export const chainHorizontal = (pts: readonly Vec2[]) => {
  const [a, b] = [pts[0] as Vec2, pts[pts.length - 1] as Vec2];
  return Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
};

/** Osy kóty v lokální soustavě: podél (měří se) a napříč. */
export function dimAxes(view: CabinetDimView, h: boolean) {
  const [ha, va] = VIEW_AXES[view];
  return { h, along: h ? ha : va, cross: h ? va : ha };
}

const clamp = (v: number, [lo, hi]: [number, number]) => Math.min(Math.max(v, lo), hi);

/**
 * Body kóty v lokální soustavě pohledu po dosazení odkazů; null = odkaz na dílec, který už ve skříni není
 * (kóta zmizí – jako kóty v půdorysu k smazanému prvku).
 */
export function resolveDimPoints(c: Cabinet, d: CabinetDim): Vec2[] | null {
  if (!d.anchors?.some(Boolean)) return d.points.map((p) => ({ x: p.x, y: p.y }));
  const { h, cross } = dimAxes(d.view, chainHorizontal(d.points));
  const out: Vec2[] = [];
  for (const [i, p] of d.points.entries()) {
    const a = d.anchors[i];
    if (!a) {
      out.push({ x: p.x, y: p.y });
      continue;
    }
    const k = anchorBox(c, a);
    if (!k) return null;
    const v = edgeValue(k, a.edge);
    const w = clamp(h ? p.y : p.x, boxRange(k, cross));
    out.push(h ? { x: v, y: w } : { x: w, y: v });
  }
  return out;
}

/** Úsek kóty (v pořadí podél kóty): konce s odkazy, délka a zámek. */
export interface DimSegment {
  readonly index: number;
  /** Indexy bodů kóty (uložené pořadí) na začátku a konci úseku. */
  readonly from: number;
  readonly to: number;
  readonly a: Vec2;
  readonly b: Vec2;
  readonly value: number;
  readonly locked: boolean;
}

/** Úseky řetězu seřazené podél kóty (lokální body); null = kóta s odkazem na chybějící dílec. */
export function dimSegments(c: Cabinet, d: CabinetDim): DimSegment[] | null {
  const pts = resolveDimPoints(c, d);
  if (!pts) return null;
  const h = chainHorizontal(d.points);
  const along = (p: Vec2) => (h ? p.x : p.y);
  const order = pts.map((p, i) => ({ p, i })).sort((u, w) => along(u.p) - along(w.p));
  return order.slice(1).map((e, s) => {
    const f = order[s] as { p: Vec2; i: number };
    return {
      index: s,
      from: f.i,
      to: e.i,
      a: f.p,
      b: e.p,
      value: Math.round((along(e.p) - along(f.p)) * 10) / 10,
      locked: !!d.locked?.[s],
    };
  });
}

/**
 * Odkaz bodu na hranu dílce: hrana kolmá ke kótě leží v bodě (±0,5 mm) a bod je v rozsahu dílce napříč.
 * Přednost má dílec `hint` (přichycení v rozhraní), jinak nejmenší dílec napříč (police před bokem, se
 * kterým sdílí líc). null = volný bod.
 */
export function anchorAt(
  c: Cabinet,
  view: CabinetDimView,
  h: boolean,
  p: Vec2,
  hint?: string | null,
): DimAnchor | null {
  const { along, cross } = dimAxes(view, h);
  const [va, vc] = h ? [p.x, p.y] : [p.y, p.x];
  const hits: { a: DimAnchor; span: number }[] = [];
  for (const { board, cutout, axis, box: k } of anchorTargets(c)) {
    const [lo, hi] = boxRange(k, cross);
    if (vc < lo - 0.5 || vc > hi + 0.5) continue;
    if (axis && along !== 'z') continue;
    for (const end of axis ? (['0'] as const) : (['0', '1'] as const)) {
      const edge = `${along}${end}` as BoxEdge;
      if (Math.abs(edgeValue(k, edge) - va) > 0.5) continue;
      const a = cutout ? { board, edge, cutout } : axis ? { board, edge, axis } : { board, edge };
      hits.push({ a, span: hi - lo });
    }
  }
  const own = hits.find((x) => anchorKey(x.a) === hint);
  if (own) return own.a;
  // Dílec před otvorem zarovnaným s jeho hranou, pak nejmenší napříč (police před bokem).
  hits.sort((u, w) => Number(!!u.a.cutout) - Number(!!w.a.cutout) || u.span - w.span);
  return hits[0]?.a ?? null;
}

/** Odkazy všech bodů kóty (body v lokální soustavě pohledu; hints = dílce z přichycení po bodech). */
export function dimAnchorsFor(
  c: Cabinet,
  view: CabinetDimView,
  points: readonly Vec2[],
  hints: readonly (string | null | undefined)[] = [],
): (DimAnchor | null)[] {
  const h = chainHorizontal(points);
  return points.map((p, i) => anchorAt(c, view, h, p, hints[i]));
}

/** Kóty, které odkazují na dílec (i na jeho výřez) (výběr dílce → čísla k přepsání). */
export const dimsOfBoard = (c: Cabinet, boardId: string) =>
  (c.dims ?? []).filter((d) => d.anchors?.some((a) => a?.board === boardId));
