// Šrafa DXF (HATCH) a výplň (SOLID, TRACE): obrysy z křivek nebo hran, ostrůvky podle vnoření obrysů, vzor
// → nejbližší kreslicí šrafa knihovny podle úhlů čar (základ 34), SOLID → jen výplň.
import { ellipsePath } from '../drafting/curves.ts';
import { pathPoints } from '../drafting/path.ts';
import type { DraftPath, DraftShape } from '../drafting/types.ts';
import { DRAFT_DEFAULTS } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { cleanPath, joinEdges, reversed, splinePath } from './paths.ts';
import type { Pair, Rec } from './types.ts';
import { BadEntity, numbersOf, numOf, pointOf, strOf, toNumber } from './values.ts';

/** Nejvíc obrysů jedné šrafy: vnoření se zjišťuje každý s každým. */
const MAX_LOOPS = 2_000;

/** Čtení dvojic popořadě (obrys šrafy závisí na pořadí kódů). */
class Cursor {
  private readonly pairs: readonly Pair[];
  private i: number;
  constructor(pairs: readonly Pair[], i: number) {
    this.pairs = pairs;
    this.i = i;
  }
  /** Hodnota kódu, je-li na řadě; jinak `fallback`. */
  opt(code: number, fallback: number): number {
    const p = this.pairs[this.i];
    if (p?.[0] !== code) return fallback;
    this.i++;
    return toNumber(p[1]);
  }
  take(code: number): number {
    const v = this.opt(code, NaN);
    if (Number.isNaN(v)) throw new BadEntity(`šrafa: čeká se ${code}`);
    return v;
  }
  point(code: number): Vec2 {
    return { x: this.take(code), y: this.take(code + 10) };
  }
  list<T>(n: number, read: () => T): T[] {
    if (n < 0 || n > this.pairs.length) throw new BadEntity('šrafa: počet');
    return Array.from({ length: n }, read);
  }
  skipWhile(codes: readonly number[]) {
    while (this.i < this.pairs.length && codes.includes((this.pairs[this.i] as Pair)[0])) this.i++;
  }
  skipTo(codes: readonly number[]) {
    while (this.i < this.pairs.length && !codes.includes((this.pairs[this.i] as Pair)[0])) this.i++;
  }
}

/** Oblouk hrany: po směru hodin (73 = 0) jsou úhly zapsané se záporným znaménkem. */
function turned(from: number, to: number, ccw: boolean, build: (a: number, b: number) => DraftPath) {
  return ccw ? build(from, to) : reversed(build(-to, -from));
}

/** Celá elipsa z `ellipsePath` je uzavřená; hrana obrysu potřebuje i koncový bod. */
const opened = (p: DraftPath): DraftPath =>
  p.closed ? { points: [...p.points, p.points[0] as Vec2], bulges: p.bulges, closed: false } : p;

function edge(c: Cursor): DraftPath | null {
  const type = c.take(72);
  if (type === 1) return { points: [c.point(10), c.point(11)], bulges: [0], closed: false };
  if (type === 2) {
    const center = c.point(10);
    const r = c.take(40);
    const [from, to] = [c.take(50), c.take(51)];
    const end = { x: center.x + r, y: center.y };
    return turned(from, to, c.opt(73, 1) !== 0, (a, b) => opened(ellipsePath(center, end, 1, a, b)));
  }
  if (type === 3) {
    const center = c.point(10);
    const axis = c.point(11);
    const ratio = c.take(40);
    const [from, to] = [c.take(50), c.take(51)];
    const end = { x: center.x + axis.x, y: center.y + axis.y };
    return turned(from, to, c.opt(73, 1) !== 0, (a, b) => opened(ellipsePath(center, end, ratio, a, b)));
  }
  if (type !== 4) throw new BadEntity('šrafa: hrana');
  const degree = c.take(94);
  c.opt(73, 0);
  c.opt(74, 0);
  const [nk, nc] = [c.take(95), c.take(96)];
  const knots = c.list(nk, () => c.take(40));
  const weights: number[] = [];
  const control = c.list(nc, () => {
    const p = c.point(10);
    weights.push(c.opt(42, 1));
    return p;
  });
  // AutoCAD 2010+ píše i prokládané body a tečny (97, 11/21, 12/22, 13/23); tvar už dávají řídicí body.
  c.skipWhile([97, 11, 21, 12, 22, 13, 23]);
  const p = splinePath({ degree, knots, control, weights, fit: [] });
  return p && opened(p);
}

function loop(c: Cursor): DraftPath | null {
  c.skipTo([92]);
  const flags = c.take(92);
  if (flags & 2) {
    const bulged = c.opt(72, 0) !== 0;
    c.opt(73, 1);
    const bulges: number[] = [];
    const points = c.list(c.take(93), () => {
      const p = c.point(10);
      bulges.push(bulged ? c.opt(42, 0) : 0);
      return p;
    });
    return cleanPath({ points, bulges, closed: true });
  }
  const edges = c.list(c.take(93), () => edge(c));
  return joinEdges(edges.filter((e): e is DraftPath => e !== null));
}

interface Ring {
  readonly path: DraftPath;
  readonly pts: readonly Vec2[];
  readonly box: readonly [number, number, number, number];
}

function ringOf(path: DraftPath): Ring {
  const pts = pathPoints(path);
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of pts) {
    box[0] = Math.min(box[0], p.x);
    box[1] = Math.min(box[1], p.y);
    box[2] = Math.max(box[2], p.x);
    box[3] = Math.max(box[3], p.y);
  }
  return { path, pts, box };
}

function inside(p: Vec2, r: Ring): boolean {
  if (p.x < r.box[0] || p.x > r.box[2] || p.y < r.box[1] || p.y > r.box[3]) return false;
  let hit = false;
  for (let i = 0, j = r.pts.length - 1; i < r.pts.length; j = i++) {
    const [a, b] = [r.pts[i] as Vec2, r.pts[j] as Vec2];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** Obrysy s ostrůvky: sudá hloubka vnoření = plocha, lichá = otvor nejbližší plochy; styl 1 jen vnější. */
function nested(paths: readonly DraftPath[], style: number): { outer: DraftPath; holes: DraftPath[] }[] {
  const rings = paths.map(ringOf);
  const around = rings.map((r) => rings.filter((o) => o !== r && inside(r.pts[0] as Vec2, o)));
  const depth = new Map(rings.map((r, i) => [r, (around[i] as Ring[]).length]));
  const out = new Map<Ring, { outer: DraftPath; holes: DraftPath[] }>();
  const max = style === 1 ? 1 : style === 2 ? 0 : Infinity;
  const shown = rings.filter((r) => (depth.get(r) ?? 0) <= max);
  for (const r of shown) if ((depth.get(r) ?? 0) % 2 === 0) out.set(r, { outer: r.path, holes: [] });
  for (const r of shown) {
    const d = depth.get(r) ?? 0;
    if (d % 2 === 0) continue;
    const host = (around[rings.indexOf(r)] as Ring[]).find((o) => depth.get(o) === d - 1);
    if (host) out.get(host)?.holes.push(r.path);
  }
  return [...out.values()];
}

/** Vzor → šrafa knihovny podle úhlů čar vzoru (kód 53), jinak podle názvu. */
export function hatchIdOf(r: Rec): string {
  const name = (strOf(r, 2) ?? '').trim().toUpperCase();
  if (/CONC|BETON/.test(name)) return 'hatch.beton-trojuhelniky';
  if (/SAND|DOTS|PISEK/.test(name)) return 'hatch.anhydrit';
  const named = /^ANSI3[1-6]/.test(name) ? [45] : /^(ANSI3[78]|NET3?)/.test(name) ? [45, 135] : [];
  const lines = numbersOf(r.pairs, 53);
  const angles = lines.length ? lines : named.map((a) => a + numOf(r, 52, 0));
  const set = [...new Set(angles.map((a) => Math.round((((a % 180) + 180) % 180) / 45) % 4))].sort();
  if (set.length === 1)
    return ['hatch.krytina', 'hatch.teren', 'hatch.sendvic', 'hatch.teren'][set[0] ?? 0] as string;
  if (set.length === 2) return 'hatch.plasty';
  return 'hatch.obecne';
}

const area = (outer: DraftPath, holes: readonly DraftPath[], hatchId: string | null): DraftShape => ({
  kind: 'hatch',
  boundary: outer,
  holes,
  hatchId,
  hatchPen: DRAFT_DEFAULTS.hatchPen,
  // Barvu výplně doplní vlastnosti entity (hladina, blok).
  fillColor: hatchId ? null : '#000000',
  outline: false,
});

export function hatchShapes(r: Rec): DraftShape[] {
  const i = r.pairs.findIndex(([c]) => c === 91);
  if (i < 0) throw new BadEntity('šrafa bez obrysu');
  const c = new Cursor(r.pairs, i);
  const count = c.take(91);
  if (count > MAX_LOOPS) throw new BadEntity('šrafa: moc obrysů');
  const loops = c.list(count, () => loop(c)).filter((p): p is DraftPath => p !== null);
  const solid = numOf(r, 70, 0) === 1;
  const id = solid ? null : hatchIdOf(r);
  return nested(
    loops.filter((p) => pathPoints(p).length > 2),
    numOf(r, 75, 0),
  ).map((a) => area(a.outer, a.holes, id));
}

/** SOLID / TRACE: čtyřúhelník s prohozeným 3. a 4. bodem (bod 4 smí chybět). */
export function solidShapes(r: Rec): DraftShape[] {
  const [a, b, c] = [pointOf(r, 10), pointOf(r, 11), pointOf(r, 12)];
  const d = strOf(r, 13) === undefined ? c : pointOf(r, 13);
  const path = cleanPath({ points: [a, b, d, c], bulges: [0, 0, 0, 0], closed: true });
  return path.points.length > 2 ? [area(path, [], null)] : [];
}
