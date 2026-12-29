// Díly skříně v zrcadle (cabinet/mirror.ts): dílec i s výřezy, obrysem, profily hran a pokosem, lišty, ohýbané
// desky a lamely po dráze a kování. `flip` = obraz lokální souřadnice x. Dráhy a obrysy se obrátí, aby profil
// lišty, líc desky i vnější strana obrysu zůstaly na své straně.
import type { Cutout } from '../cutout/types.ts';
import type { Contour } from '../profile/types.ts';
import type { BentBoard } from './bent-board.ts';
import { boardOutlineEdges } from './board-edges.ts';
import { boardOutline } from './board-outline.ts';
import { mirroredHinge } from './door-types.ts';
import { boardBox } from './frame.ts';
import type { PartPathFollow } from './path-follow.ts';
import type { CabinetProfilePart } from './profile-part.ts';
import type { SlatClad, SlatHost } from './slat-clad.ts';
import { TABLE_GEN, type BarAt, type TableBar, type TableParams } from './table.ts';
import { legTypeOf } from './table-leg-shape.ts';
import type { Board, Cabinet } from './types.ts';

export type FlipX = (x: number) => number;

const neg = (v: number) => (v ? -v : 0);

/** Obrys v zrcadle, dál proti směru hodin; hrana i přejde na místo (−i mod n) – u obdélníku přední zůstane. */
function mirrorRing(c: Contour, length: number): Contour {
  const n = c.points.length;
  const at = (i: number) => ((i % n) + n) % n;
  const points = c.points.map((_, j) => {
    const p = c.points[at(1 - j)] as Contour['points'][number];
    return { ...p, x: length - p.x };
  });
  return { points, bulges: c.points.map((_, j) => c.bulges[at(-j)] ?? 0) };
}

function mirrorCutout(c: Cutout, length: number): Cutout {
  const points = c.points && [...c.points].reverse().map((p) => ({ x: neg(p.x), y: p.y }));
  return { ...c, x: length - c.x, angle: neg(c.angle), ...(points && { points }) };
}

/** Dílec v zrcadle; u boku leží výřezy a obrys v rovině y–z, mění se jen poloha a strana líce pokosu. */
export function mirrorBoard(b: Board, flip: FlipX): Board {
  const k = boardBox(b);
  const at: Board = { ...b, x: flip(k.x + k.dx) };
  const hinged = b.hinge ? { ...at, hinge: mirroredHinge(b.hinge) } : at;
  if (b.orientation === 'side') {
    if (!b.miter) return hinged;
    const { faceHigh, ...ends } = b.miter;
    return { ...hinged, miter: faceHigh ? ends : { ...ends, faceHigh: true } };
  }
  const { start, end, ...face } = b.miter ?? {};
  const o = b.outline && boardOutline(b);
  const n = boardOutlineEdges(b).length;
  const holes = o?.holes?.map((h) => mirrorRing(h, b.length));
  const edges = Object.entries(b.edgeProfiles ?? {}).map(([i, id]) => [String((n - Number(i)) % n), id]);
  return {
    ...hinged,
    ...(b.cutouts && { cutouts: b.cutouts.map((c) => mirrorCutout(c, b.length)) }),
    ...(o && { outline: { ...mirrorRing(o, b.length), ...(holes && { holes }) } }),
    ...(b.edgeProfiles && { edgeProfiles: Object.fromEntries(edges) as Record<string, string> }),
    ...(b.miter && { miter: { ...face, ...(end && { start: end }), ...(start && { end: start }) } }),
  };
}

interface PathLike {
  readonly path: readonly { readonly x: number; readonly y: number; readonly z: number }[];
  readonly arcs?: readonly (number | null)[];
}

/** Body dráhy v zrcadle v opačném pořadí; vyboulení úseku zůstane (zrcadlení i obrácení mění znaménko). */
function mirrorPath<T extends PathLike>(p: T, flip: FlipX): T {
  const n = p.path.length;
  const path = [...p.path].reverse().map((q) => ({ ...q, x: flip(q.x) }));
  const arcs = p.arcs && p.path.map((_, j) => p.arcs?.[(2 * n - 2 - j) % n] ?? null);
  return { ...p, path, ...(arcs && { arcs }) };
}

const SIDE_PLANE = { left: 'right', right: 'left' } as const;
const GEN_SIDE: Readonly<Record<string, string>> = {
  ...{ fl: 'fr', fr: 'fl', bl: 'br', br: 'bl' },
  ...{ left: 'right', right: 'left' },
};

/** Klíč nohy nebo lubu stolu (`table:leg:fl`, `table:rail:left`) v zrcadle. */
export const mirrorPartGen = (gen: string) =>
  gen.replace(/^(table:(?:leg|rail):)(.+)$/, (_, head: string, k: string) => head + (GEN_SIDE[k] ?? k));

const mirrorAt = (at: BarAt): BarAt => ({
  side: at.side === 'low' ? 'high' : at.side === 'high' ? 'low' : 'mid',
  ...(at.d !== undefined && { d: at.side === 'mid' ? neg(at.d) : at.d }),
});

/** Úpravy nohou a lubů stolu v zrcadle. */
export function mirrorTable(t: TableParams): TableParams {
  const bar = (b: TableBar): TableBar => ({
    ...b,
    key: mirrorPartGen(TABLE_GEN + b.key).slice(TABLE_GEN.length),
    ...(b.x && { x: mirrorAt(b.x) }),
    // Noha z AI se zrcadlí se stranou stolu, natočení má od své strany.
    ...(b.roll !== undefined && !legTypeOf(t, b) && b.key.startsWith('leg:') && { roll: neg(b.roll) }),
  });
  return {
    ...t,
    ...(t.legRoll !== undefined && !t.legTypeId && { legRoll: neg(t.legRoll) }),
    ...(t.bars && { bars: t.bars.map(bar) }),
  };
}

export function mirrorProfilePart(p: CabinetProfilePart, flip: FlipX): CabinetProfilePart {
  const m = mirrorPath(p, flip);
  // Vygenerovaný dílec stolu si nechá směr dráhy z generátoru (zleva doprava, zepředu dozadu, zdola nahoru).
  const [a, b] = [p.path[0], p.path.at(-1)];
  // Noha stoupá vždy od podlahy, ať se naklání kamkoli; jinak rozhoduje, jestli dráha vede napříč.
  const across = !!a && !!b && (Math.abs(b.z - a.z) > 1 || Math.abs(b.x - a.x) <= Math.abs(b.y - a.y));
  const same = p.gen && !p.locked && across;
  return {
    ...m,
    ...(same && { path: [...m.path].reverse() }),
    ...((p.plane === 'left' || p.plane === 'right') && { plane: SIDE_PLANE[p.plane] }),
    ...(p.gen && { gen: mirrorPartGen(p.gen) }),
    // Průřez nohy se překlopí, natočení jde na druhou stranu.
    ...(same && p.roll && !p.typeId && p.gen?.startsWith('table:leg:') && { roll: -p.roll }),
  };
}

/** Vazba na obrys dílce: úsek hran v opačném pořadí, začátek a konec uvnitř hran se prohodí. */
function mirrorFollow(c: Cabinet, f: PartPathFollow): PartPathFollow {
  const b = c.boards.find((x) => x.id === f.boardId);
  const edges = b ? boardOutlineEdges(b) : [];
  const n = edges.length;
  if (!n) return f;
  const { fromAt, toAt, fromLength, toLength, ...rest } = f;
  const len = (i: number) => edges[i]?.length ?? 0;
  return {
    ...rest,
    ...{ from: (n - f.to) % n, to: (n - f.from) % n },
    ...(toAt !== undefined && { fromAt: 1 - toAt }),
    ...(fromAt !== undefined && { toAt: 1 - fromAt }),
    ...(toLength !== undefined && { fromLength: Math.max(0, len(f.to) - toLength) }),
    ...(fromLength !== undefined && { toLength: Math.max(0, len(f.from) - fromLength) }),
  };
}

export const mirrorBentBoard = (c: Cabinet, b: BentBoard, flip: FlipX): BentBoard => ({
  ...mirrorPath(b, flip),
  ...(b.follow && { follow: mirrorFollow(c, b.follow) }),
});

function mirrorHost(c: Cabinet, h: SlatHost, flip: FlipX): SlatHost {
  if (h.kind === 'bent') return h;
  if (h.kind === 'path')
    return { ...mirrorPath(h, flip), ...(h.follow && { follow: mirrorFollow(c, h.follow) }) };
  const side = c.boards.find((b) => b.id === h.id)?.orientation === 'side';
  return side ? { ...h, face: h.face === 'front' ? 'back' : 'front' } : h;
}

const JUSTIFY = { start: 'end', center: 'center', end: 'start' } as const;

/** Lamely: hostitel v zrcadle má opačný směr, proto se prohodí odsazení začátku a konce i zarovnání. */
export function mirrorSlats(c: Cabinet, s: SlatClad, flip: FlipX): SlatClad {
  const { from, to, ...rest } = s;
  return {
    ...rest,
    host: mirrorHost(c, s.host, flip),
    layout: { ...s.layout, justify: JUSTIFY[s.layout.justify] },
    ...(to !== undefined && { from: to }),
    ...(from !== undefined && { to: from }),
  };
}
