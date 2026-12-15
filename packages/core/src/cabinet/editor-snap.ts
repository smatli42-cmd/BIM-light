// Přichycení bodu v pohledech editoru skříně (nástroj Kóta, tah bodu kóty; standard-rucni-kresleni 2.11):
// roh, střed hrany a hrana dílce i otvoru (výřezu) v dílci, v tomto pořadí do vzdálenosti tol. Zásah nese
// popisek značky („roh otvoru“), klíč konce kóty (dílec / dílec#výřez), obrys a hranu ke zvýraznění.
// Hrany navázané vybrané kóty (dimAnchorLines) se zvýrazní stejně.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boxRange, chainHorizontal, dimAxes, edgeValue, resolveDimPoints, VIEW_AXES } from './dim-anchors.ts';
import { anchorBox, anchorKey, anchorTargets } from './dim-cutouts.ts';
import { editorBoardRects } from './editor-view.ts';
import { cabinetRails } from './rails.ts';
import { boardBox, boxOutline, cabinetFrame, type LocalBox } from './frame.ts';
import type { Cabinet, CabinetDim, CabinetDimView } from './types.ts';
import { viewMap } from './user-dims.ts';

type Ring = { readonly key: string; readonly hole: boolean; readonly extra?: boolean; readonly ring: Vec2[] };

/** Druh přichycení (značka a popisek). */
export type EditorSnapKind = 'corner' | 'mid' | 'edge';

/** Přichycený bod pohledu, konec kóty (klíč dílce / dílec#výřez, null = volný bod) a co zvýraznit. */
export interface EditorSnapHit {
  readonly p: Vec2;
  readonly boardId: string | null;
  readonly kind?: EditorSnapKind;
  readonly label?: string;
  readonly ring?: readonly Vec2[];
  readonly edge?: readonly [Vec2, Vec2];
}

const NAMES: Record<EditorSnapKind, string> = { corner: 'roh', mid: 'střed hrany', edge: 'hrana' };

/** Obrys kvádru v pohledu (čelo, řez, půdorys) v souřadnicích kresby. */
function boxRing(m: Model, c: Cabinet, view: CabinetDimView, k: LocalBox): Vec2[] {
  const [h, v] = VIEW_AXES[view];
  const [[u0, u1], [v0, v1]] = [boxRange(k, h), boxRange(k, v)];
  const map = viewMap(m, c, view);
  return [
    map.to({ x: u0, y: v0 }),
    map.to({ x: u1, y: v0 }),
    map.to({ x: u1, y: v1 }),
    map.to({ x: u0, y: v1 }),
  ];
}

/** Obrysy dílců a otvorů podle verze modelu – přichycení běží při každém pohybu myši (výkon). */
const ringCache = new WeakMap<Model, Map<string, Ring[]>>();

function rings(m: Model, c: Cabinet, view: CabinetDimView): Ring[] {
  let byKey = ringCache.get(m);
  if (!byKey) ringCache.set(m, (byKey = new Map()));
  const k = `${c.id}:${view}`;
  let hit = byKey.get(k);
  if (!hit) {
    const cf = cabinetFrame(m, c);
    const boards: Ring[] =
      view !== 'plan'
        ? editorBoardRects(m, c, view).map((r) => ({ key: r.boardId, hole: false, ring: r.ring }))
        : c.boards.map((b) => ({ key: b.id, hole: false, ring: boxOutline(cf, boardBox(b)) }));
    const holes = anchorTargets(c).flatMap((t) =>
      t.cutout ? [{ key: anchorKey(t), hole: true, ring: boxRing(m, c, view, t.box) }] : [],
    );
    // Šatní tyče (A2): obrys a osa – kóta k ose tyče je řídicí (dim-cutouts.ts).
    const rails = cabinetRails(c).flatMap((r) => [
      { key: r.id, hole: false, extra: true, ring: boxRing(m, c, view, r.box) },
      { key: r.id, hole: false, extra: true, ring: boxRing(m, c, view, { ...r.box, z: r.z, dz: 0 }) },
    ]);
    // Otvory až za dílci: při stejné vzdálenosti vyhraje otvor (hrana otvoru na hraně dílce).
    hit = [...boards, ...holes, ...rails];
    byKey.set(k, hit);
  }
  return hit;
}

const edgesOf = (r: Ring) => r.ring.map((a, i) => [a, r.ring[(i + 1) % r.ring.length] as Vec2] as const);

/** Nejbližší kandidát daného druhu do vzdálenosti tol. */
function nearest(rs: readonly Ring[], p: Vec2, tol: number, kind: EditorSnapKind) {
  let best: { q: Vec2; r: Ring; e?: readonly [Vec2, Vec2] } | null = null;
  let dist = tol;
  for (const r of rs)
    for (const e of edgesOf(r)) {
      const [a, b] = e;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t =
        kind === 'corner'
          ? 0
          : kind === 'mid'
            ? 0.5
            : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const q = { x: a.x + t * dx, y: a.y + t * dy };
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d <= dist) [best, dist] = [{ q, r, ...(kind !== 'corner' && { e }) }, d];
    }
  return best;
}

/** Přichycení bodu pohledu: roh, střed hrany, hrana dílce nebo otvoru do vzdálenosti tol; jinak bod. */
export function editorSnapRef(
  m: Model,
  c: Cabinet,
  view: CabinetDimView,
  p: Vec2,
  tol: number,
): EditorSnapHit {
  const rs = rings(m, c, view);
  for (const kind of ['corner', 'mid', 'edge'] as const) {
    const hit = nearest(rs, p, tol, kind);
    if (!hit) continue;
    const label = `${NAMES[kind]}${hit.r.hole ? ' otvoru' : ''}`;
    return { p: hit.q, boardId: hit.r.key, kind, label, ring: hit.r.ring, ...(hit.e && { edge: hit.e }) };
  }
  return { p, boardId: null };
}

/** Přichycení bodu pohledu (jen bod). */
export const editorSnap = (m: Model, c: Cabinet, view: CabinetDimView, p: Vec2, tol: number): Vec2 =>
  editorSnapRef(m, c, view, p, tol).p;

/** Hrany dílců a otvorů, ke kterým jsou body kóty navázané (zvýraznění vybrané kóty), v kresbě pohledu. */
export function dimAnchorLines(m: Model, c: Cabinet, d: CabinetDim): [Vec2, Vec2][] {
  const pts = resolveDimPoints(c, d);
  if (!pts || !d.anchors) return [];
  const map = viewMap(m, c, d.view);
  const { h, cross } = dimAxes(d.view, chainHorizontal(d.points));
  return d.anchors.flatMap((a) => {
    const k = a && anchorBox(c, a);
    if (!a || !k) return [];
    const v = edgeValue(k, a.edge);
    const [lo, hi] = boxRange(k, cross);
    const ends = h
      ? [
          { x: v, y: lo },
          { x: v, y: hi },
        ]
      : [
          { x: lo, y: v },
          { x: hi, y: v },
        ];
    return [[map.to(ends[0] as Vec2), map.to(ends[1] as Vec2)] as [Vec2, Vec2]];
  });
}
