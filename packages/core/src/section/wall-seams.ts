// Spára mezi napojenými zdmi v pohledu (fronta-nalezu-2 DP-16): dvě přímé zdi stejného typu, které na sebe
// navazují v jedné přímce, jsou pro čtenáře výkresu jedna zeď – svislá hrana na jejich styku se nekreslí
// (Revit / Archicad: spojené stěny stejné skladby). Kde je jedna zeď vyšší, její hrana nad druhou zůstane.
// Totéž platí pro zdi nad sebou (zkušební stavby 1-10): fasáda přes dvě podlaží nemá čáru v úrovni podlahy.
import type { Primitive } from '../drawing/primitives.ts';
import { cross, dist, dot, leftNormal, mul, add, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { ProjItem } from './draw-fills.ts';
import { toFrame, type SectionFrame } from './frame.ts';
import { withoutSeams } from './merged-seams.ts';
import { ringsOf } from './pieces.ts';

type Seg = readonly [Vec2, Vec2];
type Line = Wall & { readonly path: { readonly kind: 'line'; readonly start: Vec2; readonly end: Vec2 } };
const EPS = 1;
/** Pod tímto zkrácením je zeď vidět jen z boku. */
const EDGE_ON = 0.05;

const isLine = (w: unknown): w is Line =>
  (w as Wall | undefined)?.category === 'wall' && (w as Wall).path.kind === 'line';

/** Body obou líců v místě styku zdí `a` a `b`; null = nenavazují v jedné přímce stejnou skladbou. */
function jointFaces(model: Model, a: Line, b: Line): Vec2[] | null {
  if (a.typeId !== b.typeId || a.status !== b.status) return null;
  const p = [a.path.start, a.path.end].find((q) => [b.path.start, b.path.end].some((r) => dist(q, r) < EPS));
  if (!p) return null;
  const [da, db] = [a, b].map((w) => norm(sub(w.path.end, w.path.start))) as [Vec2, Vec2];
  if (Math.abs(cross(da, db)) > 1e-3) return null;
  const faces = (w: Wall, d: Vec2) => {
    const f = wallSection(model, w).faces;
    return [f.ref, f.opp].map((o) => add(p, mul(leftNormal(d), o))).sort((x, y) => dot(x, n) - dot(y, n));
  };
  const n = leftNormal(da);
  const [fa, fb] = [faces(a, da), faces(b, db)];
  return fa.every((q, i) => dist(q, fb[i] as Vec2) < EPS) ? fa : null;
}

/** Svislé hrany průmětu v místě u (rozsahy výšek). */
const edgesAt = (items: readonly ProjItem[], u: number): [number, number][] =>
  items
    .flatMap((i) => ringsOf(i.shapes))
    .flatMap((r) =>
      r.flatMap((p, i): [number, number][] => {
        const q = r[(i + 1) % r.length] as Vec2;
        if (Math.abs(p.x - u) > EPS || Math.abs(q.x - u) > EPS) return [];
        return [[Math.min(p.y, q.y), Math.max(p.y, q.y)]];
      }),
    );

/** Vodorovné hrany průmětu: výška a rozsah u. */
const levels = (items: readonly ProjItem[]): [number, number, number][] =>
  items
    .flatMap((i) => ringsOf(i.shapes))
    .flatMap((r) =>
      r.flatMap((p, i): [number, number, number][] => {
        const q = r[(i + 1) % r.length] as Vec2;
        return Math.abs(p.y - q.y) > EPS ? [] : [[p.y, Math.min(p.x, q.x), Math.max(p.x, q.x)]];
      }),
    );

/** Leží obě zdi stejného typu a stavu oběma líci v týchž svislých rovinách? */
function samePlanes(model: Model, a: Line, b: Line): boolean {
  if (a.typeId !== b.typeId || a.status !== b.status) return false;
  const dir = (w: Line) => norm(sub(w.path.end, w.path.start));
  if (Math.abs(cross(dir(a), dir(b))) > 1e-3) return false;
  const n = leftNormal(dir(a));
  // Vzdálené souběžné zdi hned pryč (stejný typ, tedy nejvýš o dvě tloušťky vedle).
  if (Math.abs(dot(sub(b.path.start, a.path.start), n)) > 2 * wallSection(model, a).thickness) return false;
  const planes = (w: Line) => {
    const f = wallSection(model, w).faces;
    const at = [f.ref, f.opp].map((o) => dot(add(w.path.start, mul(leftNormal(dir(w)), o)), n));
    return at.sort((x, y) => x - y);
  };
  const pb = planes(b);
  return planes(a).every((x, i) => Math.abs(x - (pb[i] as number)) < EPS);
}

/** Vodorovné spáry zdí nad sebou: společný úsek koruny jedné a paty druhé. */
function stackedSeams(a: readonly ProjItem[], b: readonly ProjItem[]): Seg[] {
  const other = levels(b);
  return levels(a).flatMap(([v, a0, a1]) =>
    other.flatMap(([w, b0, b1]): Seg[] => {
      const [lo, hi] = [Math.max(a0, b0), Math.min(a1, b1)];
      if (Math.abs(v - w) > EPS || hi - lo <= EPS) return [];
      return [
        [
          { x: lo, y: v },
          { x: hi, y: v },
        ],
      ];
    }),
  );
}

/** Stojí jedna zeď celá nad druhou? (Zdi za sebou mají z boku stejnou korunu i patu – ty zůstanou.) */
function oneAbove(a: readonly ProjItem[], b: readonly ProjItem[]): boolean {
  const [ya, yb] = [a, b].map((x) => x.flatMap((i) => ringsOf(i.shapes)).flatMap((r) => r.map((p) => p.y)));
  if (!ya?.length || !yb?.length) return false;
  return Math.max(...ya) <= Math.min(...yb) + EPS || Math.max(...yb) <= Math.min(...ya) + EPS;
}

/** Vodorovná spára zdí nad sebou a hloubka jejich předního líce na obou koncích. */
interface Flat {
  readonly seg: Seg;
  readonly depth: number;
}

const flatOf = (seg: Seg, walls: readonly ProjItem[]): Flat => ({
  seg,
  depth: Math.max(...walls.flatMap((w) => seg.map((q) => w.front?.(q.x) ?? w.depth))),
});

/** Prvky za spojenou plochou: jejich hrana přesně ve výšce spáry by místo ní prosvitla (příčka, deska). */
function hideBehind(out: Map<Id, Seg[]>, proj: readonly ProjItem[], flats: readonly Flat[]): void {
  if (!flats.length) return;
  for (const p of proj) {
    const over = flats.filter((s) => p.depth > s.depth + EPS).map((s) => s.seg);
    if (over.length) out.set(p.elementId, [...(out.get(p.elementId) ?? []), ...over]);
  }
}

/** Společné spáry zdí v pohledu po prvcích. */
function wallSeams(model: Model, f: SectionFrame, proj: readonly ProjItem[]): Map<Id, Seg[]> {
  const items = new Map<Id, ProjItem[]>();
  for (const p of proj)
    if (isLine(model.elements[p.elementId])) items.set(p.elementId, [...(items.get(p.elementId) ?? []), p]);
  const walls = [...items.keys()].map((id) => model.elements[id] as Line);
  // Zeď viděná z boku má svislý styk přesně pod svým obrysem – tam se nic nevypouští. Vodorovná spára zdí nad
  // sebou zmizí i z boku, jinak by na nároží fasády zbyla čárka v tloušťce boční zdi.
  const edgeOn = (w: Line) => Math.abs(dot(norm(sub(w.path.end, w.path.start)), f.right)) <= EDGE_ON;
  const out = new Map<Id, Seg[]>();
  const flats: Flat[] = [];
  walls.forEach((a, i) => {
    for (const b of walls.slice(i + 1)) {
      const [pa, pb] = [items.get(a.id) ?? [], items.get(b.id) ?? []];
      const stack = samePlanes(model, a, b) && (!edgeOn(a) || oneAbove(pa, pb));
      const flat = stack ? stackedSeams(pa, pb) : [];
      flats.push(...flat.map((q) => flatOf(q, [...pa, ...pb])));
      if (flat.length) for (const id of [a.id, b.id]) out.set(id, [...(out.get(id) ?? []), ...flat]);
      for (const q of (!edgeOn(a) && jointFaces(model, a, b)) || []) {
        const u = toFrame(f, q).u;
        const other = edgesAt(pb, u);
        const segs = edgesAt(pa, u).flatMap(([a0, a1]) =>
          other.flatMap(([b0, b1]): Seg[] => {
            const [lo, hi] = [Math.max(a0, b0), Math.min(a1, b1)];
            return hi - lo > EPS
              ? [
                  [
                    { x: u, y: lo },
                    { x: u, y: hi },
                  ],
                ]
              : [];
          }),
        );
        for (const id of [a.id, b.id]) out.set(id, [...(out.get(id) ?? []), ...segs]);
      }
    }
  });
  hideBehind(out, proj, flats);
  return out;
}

/** Pohledové hrany bez spár mezi zdmi stejného typu v jedné přímce. */
export function withoutWallSeams(
  model: Model,
  f: SectionFrame,
  proj: readonly ProjItem[],
  prims: readonly Primitive[],
): Primitive[] {
  const seams = wallSeams(model, f, proj);
  if (!seams.size) return [...prims];
  return prims.flatMap((p) => withoutSeams([p], seams.get(p.source.elementId ?? '') ?? []));
}
