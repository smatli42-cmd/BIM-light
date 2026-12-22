// Místo pro společný sokl v bocích skříně (navrh-nozky 6.1): bok, který stojí na podlaze, dostane vpředu dole
// výřez o tloušťce lišty a výšce soklu. Bok, podél kterého jde vratka po celé hloubce, se zkrátí nad sokl
// (`floorZ` = spodek bez soklu). Výřez i zkrácení se dopočítávají ze skutečných dílců soklu po každém příkazu
// (furniture-assembly/side-cuts.ts); ruční výřezy a rozměry dílce zůstávají.
import type { Cutout } from '../cutout/types.ts';
import { stableJson } from '../standards/fingerprint.ts';
import { boardBox, type LocalBox } from './frame.ts';
import type { MiterKind } from './miter.ts';
import { isFront } from './roles.ts';
import type { Board, Cabinet } from './types.ts';

const TOL = 0.5;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Kus společného soklu v soustavě skříně. */
export interface PlinthRail {
  readonly along: 'x' | 'y';
  /** Rozsah po délce a napříč, horní hrana nad počátkem skříně. */
  readonly lo: number;
  readonly hi: number;
  readonly near: number;
  readonly far: number;
  readonly top: number;
  /** Pokos na začátku a konci: lišta tam zatáčí. */
  readonly miterLo?: MiterKind | undefined;
  readonly miterHi?: MiterKind | undefined;
}

type Span = readonly [number, number];
const overlap = (a: Span, b: Span) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);

const withCutouts = (b: Board, cs: readonly Cutout[]): Board => {
  const { cutouts: _, ...rest } = b;
  return cs.length ? { ...rest, cutouts: cs } : rest;
};
const shifted = (cs: readonly Cutout[], dv: number) => cs.map((c) => ({ ...c, y: r2(c.y + dv) }));

/** Dílec bez výřezů a zkrácení pro společný sokl. */
export function uncutBoard(b: Board): Board {
  const { floorZ, ...rest } = b;
  if (floorZ === undefined && !b.cutouts?.some((c) => c.joint)) return b;
  const own = (b.cutouts ?? []).filter((c) => !c.joint);
  if (floorZ === undefined) return withCutouts(rest, own);
  const up = b.z - floorZ;
  return withCutouts({ ...rest, z: floorZ, width: r2(b.width + up) }, shifted(own, up));
}

/**
 * Zkrácený bok, který uživatel posunul na výšku, otočil nebo mu dal vlastní obrys, už není dopočtený: platí tak,
 * jak je, a dál se bere jako každý jiný dílec.
 */
export function releaseEdited(was: Cabinet | undefined, c: Cabinet): Cabinet {
  if (!was || was === c || !c.boards.some((b) => b.floorZ !== undefined)) return c;
  const old = new Map(was.boards.map((b) => [b.id, b]));
  const boards = c.boards.map((b) => {
    const a = old.get(b.id);
    if (!a || b.floorZ === undefined || a.floorZ !== b.floorZ) return b;
    if (a.z === b.z && a.orientation === b.orientation && !b.outline) return b;
    const { floorZ: _, ...rest } = b;
    return rest;
  });
  return boards.some((b, i) => b !== c.boards[i]) ? { ...c, boards } : c;
}

/** Lišta prodloužená za roh, ve kterém zatáčí: bok v zaslepeném rohu nebo vně vratky má výřez stejně. */
function reachOf(r: PlinthRail): Span {
  const open = (m?: MiterKind) => (r.along === 'x' ? !!m : m === 'outer');
  return [open(r.miterLo) ? -Infinity : r.lo, open(r.miterHi) ? Infinity : r.hi];
}

/** Úsek boku (po hloubce skříně), který uvolní místo liště; lišta se ho netýká = null. */
function sideSpan(k: LocalBox, r: PlinthRail, box: LocalBox): Span | null {
  const long = reachOf(r);
  const mid = (r.near + r.far) / 2;
  const x: Span = [k.x, k.x + k.dx];
  if (r.along === 'x') {
    if (overlap(long, x) <= TOL) return null;
    // Před lištou (a za zadní lištou) nezbude patka boku.
    return mid < box.y + box.dy / 2 ? [k.y, r.far] : [r.near, k.y + k.dy];
  }
  const inside = mid < box.x + box.dx / 2 ? x[0] >= r.far - TOL : x[1] <= r.near + TOL;
  return inside ? null : long;
}

/** Úsek svislého dílce podél čela (dolištování, ruční dílec) jen tam, kde se s lištou protíná. */
function frontSpan(k: LocalBox, r: PlinthRail): Span | null {
  const y: Span = [k.y, k.y + k.dy];
  if (r.along === 'x') return overlap([r.near, r.far], y) > TOL ? [r.lo, r.hi] : null;
  return overlap([r.lo, r.hi], y) > TOL ? [r.near, r.far] : null;
}

/** Zasahuje lišta do půdorysu skříně? */
function meets(r: PlinthRail, box: LocalBox): boolean {
  const [x, y]: [Span, Span] = [
    [box.x, box.x + box.dx],
    [box.y, box.y + box.dy],
  ];
  const across: Span = [r.near, r.far];
  return r.along === 'x'
    ? overlap(reachOf(r), x) > TOL && overlap(across, y) > TOL
    : overlap(across, x) > TOL && overlap([r.lo, r.hi], y) > TOL;
}

/** Úseky dílce po jeho délce (od rohu dílce) spojené do souvislých. */
function spansOf(b: Board, rails: readonly PlinthRail[], box: LocalBox): Span[] {
  const k = boardBox(b);
  const from = b.orientation === 'side' ? k.y : k.x;
  const found = rails.flatMap((r): Span[] => {
    if (r.top - k.z <= TOL || !meets(r, box)) return [];
    const s = b.orientation === 'side' ? sideSpan(k, r, box) : frontSpan(k, r);
    if (!s) return [];
    const cut: Span = [r2(Math.max(0, s[0] - from)), r2(Math.min(b.length, s[1] - from))];
    return cut[1] - cut[0] > TOL ? [cut] : [];
  });
  const out: Span[] = [];
  for (const s of found.sort((p, q) => p[0] - q[0])) {
    const last = out[out.length - 1];
    if (last && s[0] <= last[1] + TOL) out[out.length - 1] = [last[0], Math.max(last[1], s[1])];
    else out.push(s);
  }
  return out;
}

const notch = (s: Span, h: number, i: number): Cutout => ({
  id: `sokl${i + 1}`,
  shape: 'rect',
  x: r2((s[0] + s[1]) / 2),
  y: r2(h / 2),
  width: r2(s[1] - s[0]),
  depth: h,
  radius: 0,
  angle: 0,
  joint: 'plinth',
});

/** Dílec, který může stát v soklu: svislý, ne čelo, záda ani sokl. */
const canStand = (b: Board) =>
  b.orientation !== 'flat' && !isFront(b) && b.role !== 'plinth' && b.role !== 'back';

function cutBoard(b: Board, rails: readonly PlinthRail[], box: LocalBox): Board {
  const n = uncutBoard(b);
  const spans = canStand(n) ? spansOf(n, rails, box) : [];
  const first = spans[0];
  if (!first) return n;
  const h = r2(Math.max(...rails.filter((r) => meets(r, box)).map((r) => r.top)) - n.z);
  if (h >= n.width - TOL) return n;
  const own = n.cutouts ?? [];
  // Vratka podél celého boku: bok stojí na soklu. Dílec z obrysu si tvar nechá a dostane výřez.
  if (first[0] <= TOL && first[1] >= n.length - TOL && !n.outline)
    return withCutouts({ ...n, z: r2(n.z + h), width: r2(n.width - h), floorZ: n.z }, shifted(own, -h));
  // Výřezy předmětů jsou poslední – řadí je tak i cutout/follow.ts, který běží potom.
  const notches = spans.map((s, i) => notch(s, h, i));
  return withCutouts(n, [...own.filter((x) => !x.source), ...notches, ...own.filter((x) => x.source)]);
}

/** Je skříň upravená pro společný sokl? */
export const hasPlinthCut = (c: Cabinet): boolean =>
  c.boards.some((b) => b.floorZ !== undefined || b.cutouts?.some((x) => x.joint));

/** Skříň s boky upravenými pro kusy soklu `rails` (žádné = boky v původním tvaru); beze změny tentýž objekt. */
export function withPlinthCuts(c: Cabinet, rails: readonly PlinthRail[]): Cabinet {
  if (!rails.length && !hasPlinthCut(c)) return c;
  const whole = c.boards.map(uncutBoard).map(boardBox);
  const lo = (f: (k: LocalBox) => number) => Math.min(...whole.map(f));
  const hi = (f: (k: LocalBox) => number) => Math.max(...whole.map(f));
  const [x, y] = [lo((k) => k.x), lo((k) => k.y)];
  const size = { dx: hi((k) => k.x + k.dx) - x, dy: hi((k) => k.y + k.dy) - y, dz: 0 };
  const boards = c.boards.map((b) => {
    const next = cutBoard(b, rails, { x, y, z: 0, ...size });
    return stableJson(next) === stableJson(b) ? b : next;
  });
  return boards.some((b, i) => b !== c.boards[i]) ? { ...c, boards } : c;
}

/**
 * Dílec s výřezy jen pro sokl jako kvádry: pás nad soklem a zbylé patky pod ním, dělené v krajích výřezů (hrany
 * sousedních kvádrů se kryjí, šev není vidět). Kvádr má přesný půdorys pro kolize a jde oříznout šikminou.
 */
export function notchParts(b: Board): Board[] | null {
  const cs = b.cutouts ?? [];
  if (!cs.length || !cs.every((c) => c.joint) || b.outline || b.edgeProfiles) return null;
  const h = Math.max(...cs.map((c) => c.depth));
  const at = (from: number, to: number, z: number, width: number): Board => ({
    ...b,
    ...(b.orientation === 'side' ? { y: b.y + from } : { x: b.x + from }),
    length: to - from,
    z: b.z + z,
    width,
  });
  const edges = [0, ...cs.flatMap((c) => [c.x - c.width / 2, c.x + c.width / 2]), b.length];
  return edges.slice(1).flatMap((q, i) => {
    const p = edges[i] as number;
    if (q - p <= TOL) return [];
    const above = at(p, q, h, b.width - h);
    // Liché úseky jsou výřezy.
    return i % 2 ? [above] : [above, at(p, q, 0, h)];
  });
}
