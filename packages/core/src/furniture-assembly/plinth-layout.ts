// Společný sokl po řadách sestavy (navrh-nozky S6–S9, S12, etapa 2): které hrany obvodu sokl mají a jak hluboko
// pod kusy je. Čelo vždy (kromě spotřebiče bez soklu), bok na volném konci, záda u ostrůvku. Roh dvou
// kolmých řad vyjde na pokos stejně uvnitř sestavy jako mezi dvěma sestavami – cizí řada se do obvodu
// přidá, ale dílce z ní nevzniknou.
import { toPlan } from '../cabinet/frame.ts';
import { isLegs } from '../cabinet/legs.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { edgeRuns, type EdgeUse, type Run } from './edge-runs.ts';
import { takenAt, walledIn } from './floor-around.ts';
import { betweenSides, floorSide, replacesReturn } from './plinth-ends.ts';
import { plinthGap } from './plinth-gap.ts';
import { foreignRows, frontInset } from './plinth-foreign.ts';
import type { RowEnd } from './row-links.ts';
import { rowOutline, type OutlineEdge } from './row-outline.ts';
import { across, opposite, reach, withReach, type Rect, type Side } from './row-sides.ts';
import { endSide, rectIn, type AssemblyRow, type AssemblyRows } from './rows.ts';
import { paramsOf, plinthSet } from './shared-params.ts';
import { memberBox } from './shared-box.ts';
import { partRows } from './shared-range.ts';
import type { FurnitureAssembly, SharedBinding } from './types.ts';

/** Jak daleko za koncem řady se hledá stěna nebo další kus (volný konec). */
const END_PROBE = 30;
/** Stěna blíž za zády = řada stojí u stěny, dál se kolem ní projde (ostrůvek). */
const BACK_PROBES = [30, 150, 300] as const;

export interface PlinthLayout {
  readonly rows: AssemblyRows;
  /** Řady s posunutými konci (odsazení začátku a konce). */
  readonly rects: readonly Rect[];
  readonly runs: readonly Run[];
  /** Výška podle prvního kusu se soklem (navrh-nozky 3.5); žádný = null. */
  readonly lead: number | null;
}

/** Druh soklu řady podle prvního kusu se soklem; kusy bez soklu = null. */
const styleOf = (r: AssemblyRow) => {
  const k = r.cabs.find((c) => (c.corpus?.plinth ?? 0) > 0)?.corpus;
  return k ? (isLegs(k) ? 'legs' : (k.plinthStyle ?? 'recessed')) : null;
};

/**
 * Zapuštění bočního a zadního soklu za líc boku a zad (S8, S12): na nožkách a předsazený stejně jako vpředu za
 * lícem čel, zapuštěný v líci korpusu. Vodítko posuvných dveří je jen vpředu, boky a záda neposouvá.
 */
const sideInset = (s: SharedBinding, r: AssemblyRow): number => {
  const st = styleOf(r);
  const set = plinthSet(s, r.box);
  return Math.max(0, st === 'legs' || st === 'flush' ? r.box.yc + set - r.box.y0 : set);
};

/** Nejkratší díl (jako MIN_SHARED_LENGTH u tahu za konec dílu). */
const MIN_LENGTH = 50;
const lengthAlong = (r: Rect, d: Side) => reach(r, d) + reach(r, opposite(d));

/** Zkrátí záporné odsazení konců některou krajní řadu pod nejmenší délku? */
export function offsetsTooShort(s: SharedBinding, rs: AssemblyRows): boolean {
  const left = (i: number) => {
    const r = rs.rows[i];
    const by = (i === rs.start ? s.startOffset : 0) + (i === rs.end ? s.endOffset : 0);
    return !r || by >= 0 || lengthAlong(r.rect, endSide(r, 'left')) + by >= MIN_LENGTH;
  };
  return !left(rs.start) || !left(rs.end);
}

/** Obdélníky s odsazením začátku a konce; protější řada ostrůvku se stejným koncem jde s ním. */
export function offsetRects(s: SharedBinding, rs: AssemblyRows): Rect[] {
  const rects = rs.rows.map((r) => r.rect);
  const move = (index: number, end: RowEnd, by: number) => {
    const r = rs.rows[index];
    if (!r || !by || r.corner[end]) return;
    const d = endSide(r, end);
    const at = reach(r.rect, d);
    // Kusy pod dílem se zúžily: odsazení nesmí díl obrátit do záporné délky.
    const least = Math.min(0, MIN_LENGTH - lengthAlong(rects[index] as Rect, d));
    const shift = Math.max(by, least);
    rs.rows.forEach((q, i) => {
      const twin = r.backed && q.backed && q.cluster === r.cluster && Math.abs(reach(q.rect, d) - at) < 1;
      if (i === index || twin) rects[i] = withReach(rects[i] as Rect, d, at + shift);
    });
  };
  move(rs.start, 'left', s.startOffset);
  move(rs.end, 'right', s.endOffset);
  return rects;
}

interface Ctx {
  readonly m: Model;
  readonly storeyId: Id;
  readonly s: SharedBinding;
  readonly rs: AssemblyRows;
  readonly rects: readonly Rect[];
  readonly own: ReadonlySet<Id>;
}

/** Bod v půdorysu `d` mm před hranou na straně `side` v místě `mid`. */
const probe = ({ rs }: Ctx, side: Side, at: number, mid: number, d: number) => {
  const v = side === 1 || side === 2 ? at + d : at - d;
  return side % 2 === 0 ? toPlan(rs.frame, mid, v) : toPlan(rs.frame, v, mid);
};

/** Konec řady je volný: těsně za ním není stěna ani další kus. */
function freeEnd(c: Ctx, i: number, end: RowEnd): boolean {
  const [r, rect] = [c.rs.rows[i] as AssemblyRow, c.rects[i] as Rect];
  const d = endSide(r, end);
  // Lišta zkrácená odsazením: rozhoduje, co je za bokem krajní skříně, ne uvnitř ní.
  const far = Math.max(reach(rect, d), reach(r.rect, d));
  const at = d === 1 || d === 2 ? far : -far;
  const [a, b] = across(rect, d);
  return !takenAt(c.m, c.storeyId, probe(c, d, at, (a + b) / 2, END_PROBE), c.own);
}

/** Stojí skupina řad v místnosti (stěny na všechny strany)? */
function inRoom(c: Ctx, cluster: number): boolean {
  const i = c.rs.rows.findIndex((r) => r.cluster === cluster);
  const k = c.rects[i] as Rect;
  const mid = toPlan(c.rs.frame, (k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2);
  const { ex, ey } = c.rs.frame;
  const back = (v: typeof ex) => ({ x: -v.x, y: -v.y });
  return walledIn(c.m, c.storeyId, mid, [ex, ey, back(ex), back(ey)]);
}

/** Hrana zad, za kterou se projde (ne u stěny ani u dalšího kusu). */
const openBack = (c: Ctx, e: OutlineEdge): boolean =>
  BACK_PROBES.every((d) => !takenAt(c.m, c.storeyId, probe(c, e.out, e.at, (e.from + e.to) / 2, d), c.own));

/** Kus na konci řady je spotřebič bez soklu – čelo jde k podlaze, boční sokl tam není. */
const gapAtEnd = (m: Model, r: AssemblyRow, end: RowEnd): boolean => {
  const low = r.cabs.filter((x) => x.elevation < 1);
  const last = end === 'left' ? low[0] : low[low.length - 1];
  return !!last && plinthGap(m, last);
};

/** Varianta „mezi krajní boky“: konec řady uzavře bok, který stojí na podlaze. */
function endOnFloor(c: Ctx, i: number, end: RowEnd): boolean {
  if (paramsOf(c.s).ends !== 'between') return false;
  const r = c.rs.rows[i] as AssemblyRow;
  const d = endSide(r, end);
  const side = floorSide(c.m, c.rs.frame, r.cabs, d);
  return replacesReturn(side, c.rects[i] as Rect, d, sideInset(c.s, r), paramsOf(c.s).thickness);
}

/** Které hrany obvodu sokl mají. */
function plinthEdges(c: Ctx, edges: readonly OutlineEdge[]): (e: OutlineEdge) => boolean {
  const { rows, start, end } = c.rs;
  const mode = c.s.params.returns ?? 'auto';
  const all = mode === 'around';
  const room = new Map<number, boolean>();
  const walk = (k: number) => {
    if (!room.has(k)) room.set(k, rows.some((r) => r.cluster === k && r.backed) || inRoom(c, k));
    return !!room.get(k);
  };
  const rowOf = (e: OutlineEdge) => rows[e.row] as AssemblyRow;
  // Zadní hrana je i bok ve vnitřním rohu: obvod tam pokračuje zády kolmé řady.
  const isBack = (e: OutlineEdge) =>
    e.side === 'back' || (e.side !== 'front' && !!rowOf(e).corner[e.side as RowEnd]);
  const back = (e: OutlineEdge) =>
    (mode === 'auto' || all) && openBack(c, e) && (all || walk(rowOf(e).cluster));
  // Ostrůvek: žádná řada skupiny nemá za zády stěnu.
  const island = (k: number) => {
    const own = edges.filter((e) => rows[e.row]?.cluster === k && isBack(e));
    return walk(k) && own.every((e) => openBack(c, e));
  };
  const isle = new Map(
    [...new Set(rows.map((r) => r.cluster))].map((k) => [k, mode === 'auto' && island(k)]),
  );
  const sides = new Map<string, boolean>();
  const bySide = (i: number, name: RowEnd): boolean => {
    const r = rows[i] as AssemblyRow;
    if (gapAtEnd(c.m, r, name) || endOnFloor(c, i, name)) return false;
    if (mode === 'none') return false;
    if (mode !== 'auto' && !all)
      return (mode === 'both' || mode === name) && i === (name === 'left' ? start : end);
    // Zapuštěný sokl končí v líci boku (S8), kolem jde jen u ostrůvku (S12).
    return (all || !!isle.get(r.cluster) || styleOf(r) !== 'recessed') && freeEnd(c, i, name);
  };
  return (e) => {
    if (e.side === 'front') return !e.gap;
    if (isBack(e)) return back(e);
    const key = `${e.row}${e.side}`;
    if (!sides.has(key)) sides.set(key, bySide(e.row, e.side as RowEnd));
    return !!sides.get(key);
  };
}

/** Vratka zkrácená na zadanou délku od líce čela (nejméně dvě tloušťky); do rohu u zad se nezkracuje. */
function shortened(r: Run, rows: readonly AssemblyRow[], rects: readonly Rect[], c: Ctx): Run {
  const { depth, thickness } = paramsOf(c.s);
  const e = r.edges[0];
  const row = e && rows[e.row];
  if (!depth || !e || !row || e.side === 'front' || e.side === 'back' || row.corner[e.side]) return r;
  const front = reach(rects[e.row] as Rect, row.turn) - frontInset(c.s, row);
  const len = Math.max(depth, 2 * thickness);
  if (row.turn === 0 || row.turn === 3) return r.miter.end ? r : { ...r, to: Math.min(r.to, len - front) };
  return r.miter.start ? r : { ...r, from: Math.max(r.from, front - len) };
}

/** Lišta podél čela a zad ve variantě „mezi krajní boky“ (plinth-ends.ts), jinak beze změny. */
function trimmed(r: Run, c: Ctx): Run | null {
  const long = r.edges.some((e) => e.side === 'front' || e.side === 'back');
  if (!long || paramsOf(c.s).ends !== 'between') return r;
  const ids = new Set(r.edges.map((e) => e.row));
  return betweenSides(
    c.m,
    c.rs.frame,
    r,
    c.rs.rows.filter((_, i) => ids.has(i)).flatMap((x) => x.cabs),
  );
}

/** Mezery soklu řady (šířky spotřebičů bez soklu, S10) po délce čela v soustavě dílu. */
const gapsOf = (m: Model, rs: AssemblyRows, r: AssemblyRow): (readonly [number, number])[] =>
  r.cabs.filter((x) => plinthGap(m, x)).map((x) => across(rectIn(m, rs.frame, x), r.turn));

/** Kusy soklu po obvodu řad pod dílem; díl nemá kusy = null. */
export function plinthLayout(m: Model, a: FurnitureAssembly, s: SharedBinding): PlinthLayout | null {
  const found = partRows(m, a, s);
  if (!found) return null;
  const rects = offsetRects(s, found);
  const own = new Set(found.rows.flatMap((r) => r.cabs.map((x) => x.id)));
  const corners = new Set<string>();
  const base = { m, storeyId: a.storeyId, s, own };
  const foreign = foreignRows({ ...base, rs: found }, rects, corners);
  const rows = found.rows.map((r, i) => {
    const more = (['left', 'right'] as const).filter((e) => corners.has(`${i}${e}`));
    return more.length
      ? { ...r, corner: { ...r.corner, ...Object.fromEntries(more.map((e) => [e, true])) } }
      : r;
  });
  const rs: AssemblyRows = { ...found, rows };
  const loops = rowOutline([
    ...rows.map((r, i) => ({ turn: r.turn, rect: rects[i] as Rect, gaps: gapsOf(m, rs, r) })),
    ...foreign.map((f) => f.row),
  ]);
  const has = plinthEdges(
    { ...base, rs, rects },
    loops.flat().filter((e) => e.row < rows.length),
  );
  const thickness = paramsOf(s).thickness;
  const use = (e: OutlineEdge): EdgeUse | null => {
    const r = rows[e.row];
    if (!r) {
      const f = foreign[e.row - rows.length];
      return f && e.side === 'front' ? { inset: f.inset, thickness: f.thickness, group: 'cizí' } : null;
    }
    if (!has(e)) return null;
    return { inset: e.side === 'front' ? frontInset(s, r) : sideInset(s, r), thickness, group: 'sokl' };
  };
  const ctx = { ...base, rs, rects };
  const runs = edgeRuns(loops, use)
    .filter((r) => r.group === 'sokl')
    .map((r) => shortened(r, rows, rects, ctx))
    .flatMap((r) => trimmed(r, ctx) ?? []);
  const lead = rows.flatMap((r) => r.cabs.map((x) => memberBox(m, r.frame, x).gap)).find((g) => g > 1);
  return { rows: rs, rects, runs, lead: lead ?? null };
}
