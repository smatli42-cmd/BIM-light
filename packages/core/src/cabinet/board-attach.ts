// Přitažené dílce (připomínka uživatele k náhledu A1 2026-12-15, Rozhodl Code A1 14): když se líc dílce posune
// (myší, číslem kóty, tahem), dílce, jejichž hrana na tom líci ležela, tu hranu posunou s ním – police
// přitažená k příčce se prodlouží / zkrátí a mezera nevznikne. Hýbe se jen hrana (protější stojí), výřezy
// zůstanou na místě. Vygenerované dílce bez zámku řeší generátor; dílce, které akce sama změnila, se nehýbou.
import type { LocalAxis } from './dim-anchors.ts';
import { cutoutBox, PLANE_AXES } from './dim-cutouts.ts';
import { boardBox, boardFromBox, type LocalBox } from './frame.ts';
import type { Board, Cabinet } from './types.ts';

/** Nejmenší rozměr dílce po natažení; menší = hláška a nic se nezmění. */
export const ATTACH_MIN = 50;
const TOL = 0.5;
const SIZE = { x: 'dx', y: 'dy', z: 'dz' } as const;
const AXES = ['x', 'y', 'z'] as const;

/** Osa tloušťky dílce (kolmice k líci). */
export const thicknessAxis = (b: Board): LocalAxis =>
  b.orientation === 'front' ? 'y' : b.orientation === 'side' ? 'x' : 'z';

const same = (p: LocalBox, q: LocalBox) => AXES.every((a) => p[a] === q[a] && p[SIZE[a]] === q[SIZE[a]]);
const overlap = (p: LocalBox, q: LocalBox, a: LocalAxis) =>
  Math.min(p[a] + p[SIZE[a]], q[a] + q[SIZE[a]]) - Math.max(p[a], q[a]) > TOL;

/** Posun hrany: [osa, strana 0 = spodní / levá, nová souřadnice]. */
type EdgeMove = readonly [LocalAxis, 0 | 1, number];

/** Hrany dílce q, které leží na posunutém líci dílce p (před → po). */
function edgesOnFace(p0: LocalBox, p1: LocalBox, a: LocalAxis, q: LocalBox): EdgeMove[] {
  if (!AXES.every((o) => o === a || overlap(p0, q, o))) return [];
  const out: EdgeMove[] = [];
  const [lo0, hi0, lo1, hi1] = [p0[a], p0[a] + p0[SIZE[a]], p1[a], p1[a] + p1[SIZE[a]]];
  if (Math.abs(q[a] + q[SIZE[a]] - lo0) < TOL && lo1 !== lo0) out.push([a, 1, lo1]);
  if (Math.abs(q[a] - hi0) < TOL && hi1 !== hi0) out.push([a, 0, hi1]);
  return out;
}

/** Leží kvádr otvoru uvnitř dílce (šikmý otvor / otvor předmětu se nehlídá)? */
const inside = (h: LocalBox | null, k: LocalBox) =>
  !h || AXES.every((a) => h[a] >= k[a] - TOL && h[a] + h[SIZE[a]] <= k[a] + k[SIZE[a]] + TOL);

/** Dílec s posunutými hranami; výřezy zůstanou na místě ve skříni. */
function stretched(b: Board, moves: readonly EdgeMove[]): Board {
  let k = boardBox(b);
  let [du, dv] = [0, 0];
  const [u, v] = PLANE_AXES[b.orientation];
  for (const [a, side, at] of moves) {
    const [lo, hi] = [k[a], k[a] + k[SIZE[a]]];
    const [n0, n1] = side === 0 ? [at, hi] : [lo, at];
    k = { ...k, [a]: n0, [SIZE[a]]: n1 - n0 } as LocalBox;
    if (side === 0 && a === u) du += n0 - lo;
    if (side === 0 && a === v) dv += n0 - lo;
  }
  const cutouts = b.cutouts?.map((cu) => ({ ...cu, x: cu.x - du, y: cu.y - dv }));
  const nb = boardFromBox(b, k);
  return { ...nb, ...(cutouts && { cutouts }), ...(b.gen && { locked: true }) };
}

/**
 * Natáhne dílce přitažené k dílcům, jejichž líc se mezi `before` a `after` posunul. Vrací skříň, nebo text
 * hlášky (dílec by byl kratší než ATTACH_MIN).
 */
export function followAttached(before: Cabinet, after: Cabinet): Cabinet | string {
  const old = new Map(before.boards.map((b) => [b.id, boardBox(b)]));
  const changed = after.boards.flatMap((b) => {
    const b0 = old.get(b.id);
    // Změna natočení dílce není posun líce (osa tloušťky by se brala z jiného tvaru).
    const turned = before.boards.find((x) => x.id === b.id)?.orientation !== b.orientation;
    return b0 && !turned && !same(b0, boardBox(b)) ? [{ b, b0 }] : [];
  });
  if (!changed.length) return after;
  const moves = new Map<string, EdgeMove[]>();
  for (const q of after.boards) {
    const q0 = old.get(q.id);
    if (!q0 || !same(q0, boardBox(q)) || (q.gen && !q.locked)) continue;
    for (const { b: p, b0 } of changed) {
      const a = thicknessAxis(p);
      if (thicknessAxis(q) === a) continue;
      const m = edgesOnFace(b0, boardBox(p), a, q0);
      if (m.length) moves.set(q.id, [...(moves.get(q.id) ?? []), ...m]);
    }
  }
  if (!moves.size) return after;
  const boards = after.boards.map((b) => {
    const m = moves.get(b.id);
    return m ? stretched(b, m) : b;
  });
  for (const b of boards) {
    const m = moves.get(b.id);
    if (!m) continue;
    // Hlídá se jen natažená osa (úzká lišta smí zůstat úzká).
    const k = boardBox(b);
    if (m.some(([a]) => k[SIZE[a]] < ATTACH_MIN))
      return `Dílec ${b.name} by byl kratší než ${ATTACH_MIN} mm – posuň méně.`;
    if (b.cutouts?.some((cu) => !inside(cutoutBox(b, cu), k)))
      return `Otvor v dílci ${b.name} by po zkrácení vyšel mimo dílec – posuň méně nebo otvor přesuň.`;
  }
  return { ...after, boards };
}
