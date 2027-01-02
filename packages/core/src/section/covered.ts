// Prvky, které v pohledu na fasádu celé zakryje jedna bližší stěna (nábytek, schodiště a stropy uvnitř domu):
// zakrývání hran, šrafy a obklady by pro ně počítaly dlouho a nenakreslily nic. Vynechá se jen prvek, který by zakrývání
// (occlude.ts) zakrylo v každém bodě: celý jeho obrys leží uvnitř plné plochy stěny (okno, dveře ani otvor do ní
// nepatří) a celý za jejím lícem. V pochybnosti se prvek počítá jako dosud.
import { maxOf, minOf, type Vec2 } from '../geometry/index.ts';
import type { ProjItem } from './draw-fills.ts';
import { occluderOf, type Occluder } from './occlude.ts';
import { edgesOf } from './smooth-seams.ts';

/** Obdélník na výkrese (mm). */
interface Box {
  readonly min: Vec2;
  readonly max: Vec2;
}

/** O tolik (mm) musí být obrys uvnitř plochy a prvek za lícem: víc než všechny tolerance zakrývání. */
const SURE = 3;

const boxOf = (pts: readonly Vec2[]): Box => {
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return { min: { x: minOf(xs), y: minOf(ys) }, max: { x: maxOf(xs), y: maxOf(ys) } };
};

/** Zasahuje úsečka do obdélníku? (Jistota stačí jedním směrem: při pochybnosti ano.) */
function touches(a: Vec2, b: Vec2, { min, max }: Box): boolean {
  if (Math.max(a.x, b.x) < min.x || Math.min(a.x, b.x) > max.x) return false;
  if (Math.max(a.y, b.y) < min.y || Math.min(a.y, b.y) > max.y) return false;
  // Všechny rohy na jedné straně přímky = úsečka obdélník míjí.
  const side = (x: number, y: number) => (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
  const all = [side(min.x, min.y), side(max.x, min.y), side(min.x, max.y), side(max.x, max.y)];
  return !(all.every((s) => s > 0) || all.every((s) => s < 0));
}

/** Leží celý obdélník uvnitř plochy (mimo její díry)? */
function within(box: Box, o: Occluder): boolean {
  const { min, max } = o.box;
  if (!(box.min.x > min.x && box.max.x < max.x && box.min.y > min.y && box.max.y < max.y)) return false;
  let odd = false;
  const p = box.min;
  for (const r of o.rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [a, b] = [r[i] as Vec2, r[j] as Vec2];
      if (touches(a, b, box)) return false;
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
    }
  return odd;
}

/** Hloubka líce stěny, když je v celém obdélníku jedna (rovnoběžná stěna bez zlomu a ústupku); jinak null. */
function flatFront(o: Occluder, { min, max }: Box): number | null {
  const { front, rise } = o;
  if (!front) return null;
  if (front.breaks?.some((u) => u > min.x && u < max.x) || front.levels?.some((z) => z < max.y)) return null;
  // Stěna pod šikmou střechou je v horním pásu až tam, kde doroste do výšky bodu.
  if (rise) {
    const full = rise.fullTo?.(min.x, max.x) ?? Infinity;
    if (!Number.isFinite(full) || full < max.y) return null;
  }
  const ds = [min.x, (min.x + max.x) / 2, max.x].map((u) => front(u, min.y));
  const [near, far] = [minOf(ds), maxOf(ds)];
  return far - near < 1 ? far : null;
}

/** Obdélník obrysu zvětšený o rezervu. */
function sureBox(pts: readonly Vec2[]): Box {
  const { min, max } = boxOf(pts);
  return { min: { x: min.x - SURE, y: min.y - SURE }, max: { x: max.x + SURE, y: max.y + SURE } };
}

/** Hloubky líců stěn, z nichž každá celý obdélník prvku s nejbližší hloubkou `depth` zakryje. */
const frontsBefore = (walls: readonly Occluder[], box: Box, depth: number): number[] =>
  walls.flatMap((o) => {
    if (!(o.depth < depth) || !within(box, o)) return [];
    const d = flatFront(o, box);
    return d !== null && d + SURE < depth ? [d] : [];
  });

/** Zakryje jedna ze stěn `walls` celý obrys `pts` prvku s nejbližší hloubkou `depth`? */
export const coveredBy = (walls: readonly Occluder[], pts: readonly Vec2[], depth: number): boolean =>
  pts.length > 0 && frontsBefore(walls, sureBox(pts), depth).length > 0;

/** Plné stěny pohledu, za kterými se hledají zakryté prvky. */
export const coveringWalls = (items: readonly ProjItem[]): Occluder[] =>
  items
    .filter((p) => p.edge === 'wall.view' && p.front && !p.at && !p.body && !p.sheet)
    .map((p) => occluderOf(p));

const skippable = (p: ProjItem) => !p.body && p.edge !== 'wall.view';

/** Obrys, hrany a značky plochy. */
const pointsOf = (p: ProjItem): Vec2[] => [
  ...p.shapes.flatMap((s) => s.outer),
  ...(p.cover ?? []).flatMap((s) => s.outer),
  ...edgesOf(p).flat(),
  ...(p.marks ?? []).flatMap((k) => k.points),
];

/** Čáry plochy: hrany a značky. */
const linesOf = (p: ProjItem): (readonly [Vec2, Vec2])[] => [
  ...edgesOf(p),
  ...(p.marks ?? []).flatMap((k) =>
    k.points.map((a, i) => [a, k.points[(i + 1) % k.points.length] as Vec2] as const),
  ),
];

/**
 * Plochy, které celé zakryje stěna a před kterými ve výkresu neběží žádná čára prvku blíž než ta stěna (přesah střechy,
 * střešní okno): dělení cizí čáry na kusy tak nezávisí na tom, co se vynechalo, a šikmý vršek bližší stěny se posoudí
 * jako dosud. Kusy složeného tělesa (schodiště, zábradlí) se vynechají jen všechny najednou – podle sousedních kusů se
 * pozná plynulá hrana (smooth-seams.ts). Zůstávají vždy: stěny (podle nich se hledají místnosti s obklady) a roviny
 * střech (hloubka po ploškách, se stěnami mají vlastní pravidla).
 */
export function coveredItems(items: readonly ProjItem[], walls: readonly Occluder[]): ReadonlySet<ProjItem> {
  if (!walls.length) return new Set();
  const known = new Map<ProjItem, ReturnType<typeof linesOf>>();
  const lines = (p: ProjItem) => known.get(p) ?? known.set(p, linesOf(p)).get(p) ?? [];
  const free = (box: Box, d: number) =>
    !items.some((q) => q.depth <= d + SURE && lines(q).some(([a, b]) => touches(a, b, box)));
  const hides = (p: ProjItem) => {
    const pts = pointsOf(p);
    if (!skippable(p) || !pts.length) return false;
    const box = sureBox(pts);
    return frontsBefore(walls, box, p.depth).some((d) => free(box, d));
  };
  const behind = new Set(items.filter(hides));
  const open = new Set(items.filter((p) => p.face && !behind.has(p)).map((p) => p.elementId));
  return new Set([...behind].filter((p) => !p.face || !open.has(p.elementId)));
}
