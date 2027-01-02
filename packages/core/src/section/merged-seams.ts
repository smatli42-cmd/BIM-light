// Spáry spojeného materiálu v řezu (navrh-schodiste-materialy-rez 3.2, MS1): kde na sebe doléhají kusy stejného
// materiálu dvou prvků (ŽB těleso schodiště a ŽB deska), cut-lines dělicí čáru nekreslí. Pohledová nebo
// zakrytá hrana tělesa za rovinou, která leží přesně na té spáře, by tam čáru vrátila – proto se z ní ta část
// vypustí. Jen skupiny s druhem `resolve` (schodiště), desky se střechami mezi sebou a vnitřek střech, ostatní kresba
// se nemění.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { CUT_WELD, neighbours, subEdges } from '../junction/edges.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementKind } from '../rules/cross-rules.ts';
import type { JoinCutItem } from './beam-joins.ts';
import { kindsOf, mergesFlat, roofsMeet, sectionJoinsOf, statusOf } from './joins.ts';
import { simplePieces } from './pieces.ts';

export type Seg = readonly [Vec2, Vec2];

interface SeamPiece {
  readonly item: number;
  readonly material: Id;
  readonly kind: ElementKind | null;
  readonly resolve: boolean;
}

/** Dotyk dvou kusů (různých prvků, u střechy i jedné), na kterém pohledová hrana nemá být. */
function withoutEdge(model: Model, items: readonly JoinCutItem[]) {
  const element = (p: SeamPiece) => model.elements[items[p.item]?.elementId ?? ''];
  // Napojený strop × jeho střecha: hranici různých materiálů kreslí řez sám (podle podrobnosti).
  const onRoof = (p: SeamPiece, q: SeamPiece) => {
    const el = element(p);
    return el?.category === 'slab' && !!el.roofJoin && el.roofJoin.roofId === items[q.item]?.elementId;
  };
  return (p: SeamPiece, q: SeamPiece): boolean => {
    if (onRoof(p, q) || onRoof(q, p)) return true;
    const status = (x: SeamPiece) => statusOf(model, items[x.item]?.elementId ?? '');
    // Uvnitř střechy a mezi dvěma střechami kreslí hranice vrstev řez sám; hřeben ani styk s vikýřem čáru nemá.
    if (roofsMeet({ ...p, status: status(p) }, { ...q, status: status(q) })) return true;
    if (p.item === q.item) return false;
    if (p.material !== q.material) return false;
    // Stávající a nová deska se nespojí (dělicí čára etap zůstane).
    return p.resolve || q.resolve || (mergesFlat(p, q) && status(p) === status(q));
  };
}

/** Dílčí hrany, kde se dotýkají kusy stejného materiálu různých prvků (druh s `resolve`, desky a střechy). */
export function mergedSeams(model: Model, items: readonly JoinCutItem[]): Seg[] {
  const joins = sectionJoinsOf(model, items);
  const kinds = kindsOf(model, items);
  const polys = items.flatMap((it, item) => {
    const join = joins[item];
    if (!join) return [];
    return it.pieces.flatMap((p) =>
      p.shapes.flatMap(simplePieces).map((poly) => ({
        poly,
        item,
        material: p.materialId,
        kind: kinds[item] ?? null,
        resolve: join.resolve,
      })),
    );
  });
  if (!polys.some((p) => p.resolve || p.kind === 'slab' || p.kind === 'roof')) return [];
  const set = subEdges(
    polys.map((p) => p.poly),
    CUT_WELD,
  );
  const nb = neighbours(set);
  const plain = withoutEdge(model, items);
  const out: Seg[] = [];
  set.edges.forEach((e, i) => {
    const j = nb[i] ?? -1;
    if (j < 0) return;
    const other = set.edges[j]?.owner ?? -1;
    const p = polys[e.owner];
    const q = polys[other];
    if (!p || !q || e.owner > other) return;
    if (!plain(p, q)) return;
    out.push([set.points[e.ia] as Vec2, set.points[e.ib] as Vec2]);
  });
  return out;
}

const TOL = 0.5;
/** Kratší zbytek hrany vedle spáry (mm) je jen nepřesnost zakrývání: v šedé ploše by z něj byla tečka. */
const CRUMB = 1;

const ROLES = new Set(['pohledová hrana', 'zakrytá hrana']);

/** Úsek parametru (0–1) úsečky a–b, který leží na spáře s; null = neleží. */
function onSeam(a: Vec2, b: Vec2, s: Seg): [number, number] | null {
  const d = { x: b.x - a.x, y: b.y - a.y };
  const len = Math.hypot(d.x, d.y);
  if (len < 1e-9) return null;
  const off = (p: Vec2) => Math.abs((p.x - a.x) * d.y - (p.y - a.y) * d.x) / len;
  if (off(s[0]) > TOL || off(s[1]) > TOL) return null;
  const t = (p: Vec2) => ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (len * len);
  const lo = Math.max(0, Math.min(t(s[0]), t(s[1])));
  const hi = Math.min(1, Math.max(t(s[0]), t(s[1])));
  return hi - lo > TOL / len ? [lo, hi] : null;
}

/** Části úsečky mimo spáry. */
export function outside(a: Vec2, b: Vec2, seams: readonly Seg[]): [Vec2, Vec2][] {
  const cuts = seams
    .map((s) => onSeam(a, b, s))
    .filter((c): c is [number, number] => c !== null)
    .sort((x, y) => x[0] - y[0]);
  if (!cuts.length) return [[a, b]];
  const at = (t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const out: [Vec2, Vec2][] = [];
  let from = 0;
  for (const [lo, hi] of cuts) {
    if (lo > from + 1e-9) out.push([at(from), at(lo)]);
    from = Math.max(from, hi);
  }
  if (from < 1 - 1e-9) out.push([at(from), b]);
  return out;
}

/** Pohledové a zakryté hrany bez částí na spárách spojeného materiálu. */
export function withoutSeams(prims: readonly Primitive[], seams: readonly Seg[]): Primitive[] {
  if (!seams.length) return [...prims];
  return prims.flatMap((p) => {
    if (p.kind !== 'line' || p.points.length < 2 || !ROLES.has(p.source.role)) return [p];
    // Lomená čára po úsečkách; úsečka mimo spáry zůstane celá, lomená čára beze spáry beze změny.
    const segs: [Vec2, Vec2][] = p.points
      .slice(p.closed ? 0 : 1)
      .map((q, i) => [p.points[p.closed ? (i + p.points.length - 1) % p.points.length : i] as Vec2, q]);
    const parts = segs.map(([a, b]) => outside(a, b, seams));
    if (parts.every((x, i) => x.length === 1 && x[0]?.[0] === segs[i]?.[0] && x[0]?.[1] === segs[i]?.[1]))
      return [p];
    const kept = parts.flatMap((x, i) =>
      x.filter(
        ([a, b]) => (a === segs[i]?.[0] && b === segs[i]?.[1]) || Math.hypot(b.x - a.x, b.y - a.y) >= CRUMB,
      ),
    );
    return kept.map((pts): Primitive => ({ ...p, points: pts, closed: false }));
  });
}
