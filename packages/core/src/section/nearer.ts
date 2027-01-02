// Co zakryje pohledovou plochu (barva povrchu, povrchová šrafa). Šikmá rovina střechy má hloubku v každém
// bodě jinou, nejbližší bod prvku tedy nestačí: krokev začíná u okapu stejně jako krytina nad ní, a přesto je
// celá pod ní (fronta-nalezu-2 DP-18). Porovnává se hloubka v bodě jako u hran (occlude.ts, surface-depth.ts).
import {
  clipRect,
  difference,
  intersectPolys,
  planePolygon,
  rect,
  type PlanePolygon,
} from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { coversAll, withoutInner } from './inner-rings.ts';
import { coverRings, simplePieces } from './pieces.ts';
import { shapesBox } from './ring-box.ts';
import { FACE_TOL, type Projected } from './projection.ts';

const BIG = 1e7;

type Item = Pick<Projected, 'depth' | 'shapes' | 'front' | 'at' | 'body' | 'rise' | 'cover'>;

/** Hloubka prvku v bodě výkresu; null = zná se jen nejbližší bod. */
function depthIn(q: Item, p: Vec2): number | null {
  if (q.at) return q.at(p);
  if (!q.front) return null;
  return Math.max(q.front(p.x, p.y), q.rise ? q.rise(p) : 0);
}

/** Obdélníky obou ploch se překrývají. */
function touch(p: Item, q: Item): boolean {
  const [a, b] = [shapesBox(p.shapes), shapesBox(q.cover ?? q.shapes)];
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

/** Část konvexně rozděleného kusu, kde je `gap` (o kolik je prvek blíž) kladné; mez se bere jako přímka. */
function positivePart(ring: readonly Vec2[], gap: (p: Vec2) => number): Vec2[] {
  // Líc může na kraji pásu skočit: hloubka se bere kousek uvnitř kusu.
  const c = ring.reduce((a, p) => ({ x: a.x + p.x / ring.length, y: a.y + p.y / ring.length }), {
    x: 0,
    y: 0,
  });
  const v = ring.map((p) => gap({ x: p.x + (c.x - p.x) * 1e-4, y: p.y + (c.y - p.y) * 1e-4 }));
  if (v.every((x) => x > 0)) return [...ring];
  const out: Vec2[] = [];
  ring.forEach((a, i) => {
    const j = (i + 1) % ring.length;
    const b = ring[j] as Vec2;
    const [va, vb] = [v[i] as number, v[j] as number];
    if (va > 0) out.push(a);
    if (va > 0 === vb > 0) return;
    // −Infinity = prvek v bodě `a` už není (konec obloukové stěny): mez je až v bodě `b` (RD-14).
    const t = va === -Infinity ? 1 : va / (va - vb);
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  });
  return out.length >= 3 ? out : [];
}

/** Kusy rozdělené svislicemi v místech, kde se líc láme (v pásu mezi nimi je hloubka lineární). */
function strips(pieces: readonly (readonly Vec2[])[], us: readonly number[]): (readonly Vec2[])[] {
  if (!us.length) return [...pieces];
  const all = [...new Set(us)].sort((a, b) => a - b);
  return pieces.flatMap((r) => {
    // Jen zlomy uvnitř kusu – oblá stěna jich má desítky, kus většinou žádný.
    const [u0, u1] = [Math.min(...r.map((p) => p.x)), Math.max(...r.map((p) => p.x))];
    const inner = all.filter((u) => u > u0 + 1e-3 && u < u1 - 1e-3);
    if (!inner.length) return [r];
    const xs = [-BIG, ...inner, BIG];
    return xs
      .slice(1)
      .flatMap((x1, i) =>
        clipRect(planePolygon(r), rect(xs[i] as number, -BIG, x1, BIG)).map((g) => g.outer),
      );
  });
}

/** Plošky tělesa jako samostatné plochy se svou hloubkou (rovina střechy – body-depth.ts). */
const facesOf = (q: Item): readonly Item[] =>
  q.body ? q.body.faces.map((x) => ({ depth: x.depth, shapes: planePolygon(x.ring), at: x.at })) : [q];

/**
 * Zaokrouhlení na 0,01 mm bez titěrných zbytků: na bodech lišících se o zlomek mikrometru se knihovna na průniky
 * mnohoúhelníků zacyklí (ukázka Široký vikýř, řez podél čela).
 */
const tidy = (rings: readonly (readonly Vec2[])[]): (readonly Vec2[])[] =>
  rings
    .map((r) => r.map((p) => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 })))
    .filter((r) => Math.abs(signedArea(r)) > 1);

/** Smyčky ploch ostatních prvků, které zakryjí plochu `p`. */
export function nearerRings<T extends Item>(p: T, items: readonly T[]): (readonly Vec2[])[] {
  return items.flatMap((q) => {
    if (q === p || !touch(p, q)) return [];
    if (!p.body) return q.body ? tidy(ringsNearer(p, facesOf(q))) : ringsNearer(p, [q]);
    return facesOf(q).flatMap((x) => nearerThanBody(p, x));
  });
}

/** Části plochy `q` před všemi ploškami tělesa `p`: ubere se, kde je některá ploška před ní. */
function nearerThanBody(p: Item, q: Item): (readonly Vec2[])[] {
  const over = tidy(intersectPolys(p.shapes, q.cover ?? q.shapes).flatMap(simplePieces));
  if (!over.length) return [];
  const { cover: _, ...rest } = q;
  const part = { ...rest, shapes: over.flatMap((r) => planePolygon(r)) };
  const front = tidy(ringsNearer(part, facesOf(p), -FACE_TOL));
  if (coversAll(front, part.shapes)) return [];
  return tidy(difference(part.shapes, withoutInner(front)).flatMap(simplePieces));
}

/** Líc v jedné hloubce po celé šířce i výšce. */
const even = (q: Item) => !q.front?.breaks && !q.front?.levels;

/** Plochy rozdělené ve výškách, kde líc ustoupí (stěna s vrstvami nad korunou). */
function rows(shapes: readonly PlanePolygon[], zs: readonly number[]): readonly PlanePolygon[] {
  if (!zs.length) return shapes;
  const ys = [-BIG, ...[...new Set(zs)].sort((a, b) => a - b), BIG];
  return ys.slice(1).flatMap((y1, i) => clipRect(shapes, rect(-BIG, ys[i] as number, BIG, y1)));
}

/** Líc bez zlomu se po šířce liší nejvýš o milimetr (front.ts). */
const UNEVEN = 1;
const behind = (p: Item, q: Item, tol: number) => q.depth >= p.depth + UNEVEN - tol + 0.01;

/** Plochy z `items` před plochou `p` (o víc než `tol`). */
function ringsNearer(p: Item, items: readonly Item[], tol = FACE_TOL): (readonly Vec2[])[] {
  return items.flatMap((q) => {
    // Rovnoběžné svislé prvky mají každý jednu hloubku; šikmá nebo oblá stěna v každém místě jinou.
    if (!p.at && !q.at && even(p) && even(q)) return q.depth < p.depth ? coverRings(q) : [];
    if (!q.at && !q.front) return q.depth < p.depth ? coverRings(q) : [];
    // Nejbližší bod `q` je za lícem `p` (ten je po celé šířce v jedné hloubce): nic z `q` před ním není.
    if (!p.at && even(p) && p.front && !p.rise && behind(p, q, tol)) return [];
    const gap = (x: Vec2) => (depthIn(p, x) ?? p.depth) - (depthIn(q, x) ?? q.depth) - tol;
    const shared: readonly PlanePolygon[] = intersectPolys(p.shapes, q.cover ?? q.shapes);
    const us = p.at ? [] : [...(p.front?.breaks ?? []), ...(q.front?.breaks ?? [])];
    const zs = p.at ? [] : [...(p.front?.levels ?? []), ...(q.front?.levels ?? [])];
    return strips(rows(shared, zs).flatMap(simplePieces), us).flatMap((r) => {
      const part = positivePart(r, gap);
      return part.length ? [part] : [];
    });
  });
}
