// Řada zařízení v podhledu (podhledy P7, akceptační list 1 až 3): kde leží proti stěnám a jak se její čísla mění. Řada se
// neukládá, čte se z poloh kusů. Čísla drží souměrně: změna jednoho dopočítá ostatní a kraje zůstanou stejné.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { ElectroElement } from '../electro/types.ts';
import { add, dist, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { edgesOf, ringsOf, toSegment } from '../ceiling/segments.ts';
import { solvedCeiling, roomPolys } from '../ceiling/solve.ts';
import { fixtureOf, fixturePlace, fixtures, roomAt, surfaceOver, type Fixture } from './place.ts';

/** Přibližná rozteč, podle které se počet v řadě navrhne sám (mm). */
const PITCH = 1200;
/** Krok polohy řady od stěny a dosah, ve kterém si řada sedne na osu úrovně (mm). */
export const [STEP, AXIS] = [50, 130] as const;
/** Úzká úroveň (pás po obvodu) má řadu vždy na ose (mm). */
const NARROW = 1000;
const SAME = 2;

/** Pravoúhlé pole, ve kterém řada leží: počátek v rohu, `u` podél řady, `v` od bližší stěny. */
export interface RowFrame {
  readonly origin: Vec2;
  readonly u: Vec2;
  readonly v: Vec2;
  readonly length: number;
  readonly width: number;
  /** Drží se kraje na stěnách místnosti (jinak na kraji úrovně)? */
  readonly walls: boolean;
}

export interface RowSpec {
  /** Kusů v řadě a počet řad. */
  readonly count: number;
  readonly rows: number;
  /** Od stěny k ose první a rozteč v řadě (mm). */
  readonly edge: number;
  readonly spacing: number;
  /** Od stěny k ose první řady a mezi řadami (mm). */
  readonly side: number;
  readonly rowSpacing: number;
}
export const ROW_KEYS = ['count', 'rows', 'edge', 'spacing', 'side', 'rowSpacing'] as const;
export const ROW_LIMIT = 50;

/** Vzdálenost od bodu k okraji plochy ve směru `d`; mimo plochu 0. */
export function reach(polys: readonly PlanePolygon[], p: Vec2, d: Vec2): number {
  let best = Infinity;
  for (const [a, b] of ringsOf(polys).flatMap(edgesOf)) {
    const e = sub(b, a);
    const k = d.x * e.y - d.y * e.x;
    if (Math.abs(k) < 1e-9) continue;
    const w = sub(a, p);
    const t = (w.x * e.y - w.y * e.x) / k;
    const s = (w.x * d.y - w.y * d.x) / k;
    if (t > 1e-6 && s >= -1e-9 && s <= 1 + 1e-9) best = Math.min(best, t);
  }
  return Number.isFinite(best) ? best : 0;
}

type Of = Pick<ElectroElement, 'storeyId' | 'status' | 'variant'>;

/** Plocha úrovně podhledu nad bodem, bez podhledu celá místnost; `room` = obrys místnosti. */
export function areaOver(m: Model, of: Of, p: Vec2): { area: readonly PlanePolygon[]; room: PlanePolygon[] } {
  const room = roomAt(m, of, p);
  const walls = room ? roomPolys(m, room) : [];
  const at = surfaceOver(m, of, p);
  const s = at.ceilingId ? solvedCeiling(m, at.ceilingId) : null;
  const plan = s?.levels.find((l) => l.id === at.levelId)?.plan ?? s?.plan;
  return { area: plan ?? walls, room: walls };
}

const unit = (v: Vec2): Vec2 => mul(v, 1 / (Math.hypot(v.x, v.y) || 1));
/** Směr řady vždy doprava, svisle vzhůru. */
const forward = (v: Vec2): Vec2 => (v.x < -1e-6 || (Math.abs(v.x) <= 1e-6 && v.y < 0) ? mul(v, -1) : v);
const across = (u: Vec2): Vec2 => ({ x: -u.y, y: u.x });

/** Pole kolem bodu ve směru `u`; null = bod mimo podhled i místnost. */
export function frameAlong(m: Model, of: Of, p: Vec2, dir: Vec2): RowFrame | null {
  const { area, room } = areaOver(m, of, p);
  const u = forward(unit(dir));
  const n = across(u);
  const to = (d: Vec2) => reach(area, p, d);
  const [back, ahead, low, high] = [to(mul(u, -1)), to(u), to(mul(n, -1)), to(n)];
  if (back + ahead < 1 || low + high < 1) return null;
  const v = low <= high ? n : mul(n, -1);
  const near = Math.min(low, high);
  const origin = sub(sub(p, mul(u, back)), mul(v, near));
  const ends = [sub(p, mul(u, back)), add(p, mul(u, ahead)), sub(p, mul(v, near))];
  const edges = ringsOf(room).flatMap(edgesOf);
  const walls = ends.every((q) => edges.some((e) => toSegment(q, e) < SAME));
  return { origin, u, v, length: back + ahead, width: low + high, walls };
}

/** Pole řady pro klik: jde podél nejbližší hrany úrovně. */
export function frameAt(m: Model, of: Of, p: Vec2): RowFrame | null {
  const edges = ringsOf(areaOver(m, of, p).area).flatMap(edgesOf);
  const long = edges.filter(([a, b]) => dist(a, b) > 200);
  const [best] = [...(long.length ? long : edges)].sort((a, b) => toSegment(p, a) - toSegment(p, b));
  return best ? frameAlong(m, of, p, sub(best[1], best[0])) : null;
}

/** Řada, kterou položí klik `off` mm od stěny: počet podle délky, kraj je polovina rozteče. */
export function autoRow(f: RowFrame, off: number): RowSpec {
  const count = Math.max(1, Math.round(f.length / PITCH));
  const middle = f.width / 2;
  const side = f.width <= NARROW || Math.abs(off - middle) <= AXIS ? middle : Math.round(off / STEP) * STEP;
  return { count, rows: 1, ...evenly(f.length, count), side: Math.max(STEP, side), rowSpacing: 0 };
}

const evenly = (length: number, n: number) => ({ edge: length / (2 * n), spacing: n > 1 ? length / n : 0 });
/** Rozteč při daném kraji a kraj při dané rozteči. */
const between = (length: number, n: number, edge: number) => (n > 1 ? (length - 2 * edge) / (n - 1) : 0);
const margin = (length: number, n: number, spacing: number) => (length - spacing * (n - 1)) / 2;

function sides(f: RowFrame, rows: number, side: number): Pick<RowSpec, 'side' | 'rowSpacing'> {
  if (rows < 2) return { side, rowSpacing: 0 };
  const near = Math.min(side, f.width - side);
  // Řada na ose druhou souměrnou nemá: řady se rozdělí rovnoměrně.
  if (Math.abs(f.width / 2 - near) <= AXIS) return { side: f.width / (2 * rows), rowSpacing: f.width / rows };
  return { side: near, rowSpacing: between(f.width, rows, near) };
}

/** Řada po změně čísel; ostatní se dopočítají souměrně. */
export function changedRow(f: RowFrame, was: RowSpec, p: Partial<RowSpec>): RowSpec {
  let z = was;
  if (p.count !== undefined) {
    const auto = Math.abs(was.edge - f.length / (2 * was.count)) <= SAME;
    const n = p.count;
    const even = auto || n < 2 || was.edge * 2 >= f.length;
    z = {
      ...z,
      count: n,
      ...(even ? evenly(f.length, n) : { edge: was.edge, spacing: between(f.length, n, was.edge) }),
    };
  }
  if (p.rows !== undefined) z = { ...z, rows: p.rows, ...sides(f, p.rows, z.side) };
  if (p.side !== undefined)
    z = { ...z, side: p.side, rowSpacing: z.rows > 1 ? between(f.width, z.rows, p.side) : 0 };
  if (p.rowSpacing !== undefined && z.rows > 1)
    z = { ...z, rowSpacing: p.rowSpacing, side: margin(f.width, z.rows, p.rowSpacing) };
  if (p.edge !== undefined) z = { ...z, edge: p.edge, spacing: between(f.length, z.count, p.edge) };
  if (p.spacing !== undefined && z.count > 1)
    z = { ...z, spacing: p.spacing, edge: margin(f.length, z.count, p.spacing) };
  return z;
}

const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

/** Proč řada nejde položit; null = jde. `size` = rozměr kusu podél řady a napříč. */
export function rowProblem(f: RowFrame, z: RowSpec, size: readonly [number, number]): string | null {
  const whole = (n: number) => Number.isInteger(n) && n >= 1 && n <= ROW_LIMIT;
  if (!whole(z.count) || !whole(z.rows)) return `Počet je celé číslo od 1 do ${ROW_LIMIT}.`;
  const last = z.edge + z.spacing * (z.count - 1);
  if (z.edge < size[0] / 2 || last > f.length - size[0] / 2 + 0.5)
    return `Řada se nevejde: na délku je tu ${mm(f.length)} mm.`;
  const far = z.side + z.rowSpacing * (z.rows - 1);
  if (z.side < size[1] / 2 || far > f.width - size[1] / 2 + 0.5)
    return `Řada se nevejde: na šířku je tu ${mm(f.width)} mm.`;
  if ((z.count > 1 && z.spacing < size[0]) || (z.rows > 1 && z.rowSpacing < size[1]))
    return 'Kusy by se překrývaly. Zmenšete počet nebo vzdálenost od stěny.';
  return null;
}

/** Body řady po řadách od počátku. */
export const rowPoints = (f: RowFrame, z: RowSpec): Vec2[] =>
  Array.from({ length: z.rows }, (_, j) =>
    Array.from({ length: z.count }, (_, i) =>
      add(
        add(f.origin, mul(f.u, z.edge + z.spacing * i)),
        mul(f.v, z.side + (z.rows > 1 ? z.rowSpacing * j : 0)),
      ),
    ),
  ).flat();

export interface ReadRow {
  readonly frame: RowFrame;
  readonly spec: RowSpec;
  /** Kusy v pořadí `rowPoints`. */
  readonly ids: readonly Id[];
}

/** Souřadnice sloučené po toleranci, vzestupně. */
const steps = (vs: readonly number[]): number[] =>
  [...vs]
    .sort((a, b) => a - b)
    .reduce<number[]>((l, v) => (v - (l.at(-1) ?? -Infinity) > SAME ? [...l, v] : l), []);
const even = (vs: readonly number[]) =>
  vs.slice(2).every((v, i) => Math.abs(v - 2 * (vs[i + 1] as number) + (vs[i] as number)) <= SAME * 2);

function readAlong(m: Model, list: readonly Fixture[], dir: Vec2): ReadRow | null {
  const [first] = list;
  const f = first && frameAlong(m, first.el, first.at, dir);
  if (!f) return null;
  const at = list.map((x) => ({ x, a: dot(sub(x.at, f.origin), f.u), b: dot(sub(x.at, f.origin), f.v) }));
  const [as, bs] = [steps(at.map((q) => q.a)), steps(at.map((q) => q.b))];
  if (as.length * bs.length !== list.length || !even(as) || !even(bs)) return null;
  const [a0 = 0, a1] = as;
  // Od bližší stěny: řady se počítají od té, ke které mají krajní řady blíž.
  const [b0 = 0, bn = 0] = [bs[0], bs.at(-1)];
  const flip = f.width - bn < b0 - SAME;
  const frame = flip ? { ...f, origin: add(f.origin, mul(f.v, f.width)), v: mul(f.v, -1) } : f;
  const step = (vs: readonly number[]) =>
    vs.length > 1 ? ((vs.at(-1) as number) - (vs[0] as number)) / (vs.length - 1) : 0;
  const spec: RowSpec = {
    ...{ count: as.length, rows: bs.length, edge: a0, spacing: a1 === undefined ? 0 : step(as) },
    ...{ side: flip ? f.width - bn : b0, rowSpacing: step(bs) },
  };
  const sorted = [...at].sort((p, q) =>
    Math.abs(p.b - q.b) > SAME ? (flip ? q.b - p.b : p.b - q.b) : p.a - q.a,
  );
  return { frame, spec, ids: sorted.map((q) => q.x.el.id) };
}

/** Čísla vybraných kusů jako řada nebo pravidelná síť; null = neleží pravidelně, nebo je jeden. `along` = směr řady. */
export function readRow(m: Model, ids: readonly Id[], along?: Vec2): ReadRow | null {
  const list = ids.flatMap((id) => fixtureOf(m, m.electroElements[id]) ?? []);
  const [first] = list;
  if (!first || list.length < 2 || list.length !== ids.length) return null;
  if (list.some((x) => x.type !== first.type || x.el.storeyId !== first.el.storeyId)) return null;
  const others = list.slice(1).map((x) => sub(x.at, first.at));
  const sides = ringsOf(areaOver(m, first.el, first.at).area)
    .flatMap(edgesOf)
    .filter(([a, b]) => dist(a, b) > 200)
    .map(([a, b]) => sub(b, a));
  const nearest = [...others].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)).slice(0, 2);
  const read = [...(along ? [along] : []), ...sides, ...nearest].flatMap((d) => {
    const r = readAlong(m, list, d);
    return r ? [r] : [];
  });
  const same = along && read.find((r) => Math.abs(dot(r.frame.u, unit(along))) > 0.9999);
  return same ?? read.sort((a, b) => b.spec.count - a.spec.count)[0] ?? null;
}

/** Celá řada, ve které kus leží: všechny stejné kusy úrovně, tvoří-li síť, jinak ty na jeho čáře po stejné rozteči. */
export function fixtureRowOf(m: Model, id: Id): Id[] {
  const own = fixtureOf(m, m.electroElements[id]);
  if (!own) return [id];
  const place = fixturePlace(m, own);
  const same = fixtures(m).filter((x) => {
    if (x.type !== own.type || x.el.storeyId !== own.el.storeyId) return false;
    const p = fixturePlace(m, x);
    return p.ceilingId === place.ceilingId && p.levelId === place.levelId;
  });
  const whole = readRow(
    m,
    same.map((x) => x.el.id),
  );
  if (whole) return [...whole.ids];
  const near = same
    .filter((x) => dist(x.at, own.at) > SAME)
    .sort((a, b) => dist(a.at, own.at) - dist(b.at, own.at));
  const chains = near.slice(0, 8).map((x) => {
    const v = sub(x.at, own.at);
    return [...walk(same, own.at, mul(v, -1)).reverse(), id, ...walk(same, own.at, v)];
  });
  return chains.sort((a, b) => b.length - a.length)[0] ?? [id];
}

/** Kusy ležící od bodu po krocích `step`. */
function walk(all: readonly Fixture[], from: Vec2, step: Vec2): Id[] {
  const out: Id[] = [];
  let at = from;
  while (out.length < ROW_LIMIT) {
    const want = add(at, step);
    const hit = all.find((x) => dist(x.at, want) <= SAME);
    if (!hit) break;
    out.push(hit.el.id);
    at = hit.at;
  }
  return out;
}
