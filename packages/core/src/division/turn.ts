// Dělení ploch po otočení a zrcadlení (RD-103). Čáry se měří od kraje plochy: na zrcadlené stěně se zleva
// stane zprava, u podlahy a stropu se otočí i směr čar (svislá ↔ vodorovná, u obecného úhlu šikmá).
import type { Vec2 } from '../geometry/index.ts';
import { clipParam, lineOf, lineThrough, paramOf, pointAt, sideOf, type Line } from './line.ts';
import { EPS, type RunExtent } from './segments.ts';
import type { Divider, DividerAt, DivisionPart, SurfaceDivision } from './types.ts';

const SWAP: Readonly<Record<string, string>> = { left: 'right', right: 'left' };

/** Vazba svislé polohy zrcadlené po líci: konec za začátek, levé ostění za pravé. */
function mirroredAt(at: DividerAt): DividerAt {
  if (at.from === 'start') return { from: 'end', d: at.d };
  if (at.from === 'end') return { from: 'start', d: at.d };
  const [kind, id, side = ''] = at.from.split(':');
  if (kind !== 'opening') return at;
  return { from: `opening:${id}:${SWAP[side] ?? side}` as DividerAt['from'], d: -at.d + 0 };
}

/** Podpisy dílů s obrácenou stranou u čar `flip`. */
function flippedParts(parts: readonly DivisionPart[], flip: ReadonlySet<string>): DivisionPart[] {
  const term = (t: string) =>
    flip.has(t.slice(0, -1)) ? `${t.slice(0, -1)}${t.endsWith('+') ? '-' : '+'}` : t;
  return parts.map((p) => ({ ...p, cells: p.cells.map((c) => c.split(' ').map(term).join(' ')) }));
}

/** Dělení líce stěny při pohledu na zrcadlenou stěnu (úsek líce zůstává). */
export function mirrorFaceDivision(div: SurfaceDivision): SurfaceDivision {
  const dividers = div.dividers.map((d): Divider => {
    if (d.dir === 'v') return { ...d, at: mirroredAt(d.at) };
    const ends = [d.ends[1], d.ends[0]] as const;
    if (!d.pts) return { ...d, ends };
    const [a, b] = d.pts;
    const pts = [
      { ...a, u: mirroredAt(a.u) },
      { ...b, u: mirroredAt(b.u) },
    ] as const;
    return { ...d, at: pts[0].u, pts, ends };
  });
  const flip = new Set(div.dividers.filter((d) => d.dir === 'v').map((d) => d.id));
  return { dividers, parts: flippedParts(div.parts, flip) };
}

const mm = (v: number) => Math.round(v * 1000) / 1000 + 0;
const boxOf = (e: RunExtent) => ({ u0: e.uo ?? 0, u1: (e.uo ?? 0) + e.length, v0: e.vb, v1: e.vt });

/** Vazba na bližší z krajů `lo`, `hi`. */
function nearer<T extends DividerAt['from']>(v: number, lo: number, hi: number, from: readonly [T, T]) {
  return v - lo <= hi - v
    ? { from: from[0], d: mm(Math.max(0, v - lo)) }
    : { from: from[1], d: mm(Math.max(0, hi - v)) };
}
const atU = (u: number, e: RunExtent) => nearer(u, boxOf(e).u0, boxOf(e).u1, ['start', 'end']);
const atV = (v: number, e: RunExtent) => nearer(v, boxOf(e).v0, boxOf(e).v1, ['floor', 'ceiling']);

/** Směr a vazby čáry vedoucí přímkou `l` na ploše `e`; null = přímka plochu mine. */
function placedOn(l: Line, e: RunExtent): Pick<Divider, 'dir' | 'at' | 'pts'> | null {
  if (Math.abs(l.d.x) < 1e-6) return { dir: 'v', at: atU(l.o.x, e) };
  if (Math.abs(l.d.y) < 1e-6) return { dir: 'h', at: atV(l.o.y, e) };
  const range = clipParam(l, boxOf(e));
  if (!range || range[1] - range[0] < EPS) return null;
  const [p, q] = range.map((t) => {
    const x = pointAt(l, t);
    return { u: atU(x.x, e), v: atV(x.y, e) };
  }) as [NonNullable<Divider['pts']>[0], NonNullable<Divider['pts']>[1]];
  return { dir: 'free', at: p.u, pts: [p, q] };
}

/** Kladná strana čáry: vpravo od svislé, nad vodorovnou a šikmou. */
const plusSide = (dir: Divider['dir'], l: Line, p: Vec2) =>
  dir === 'v' ? p.x > l.o.x : dir === 'h' ? p.y > l.o.y : sideOf(l, p) > 0;

/** Dělení podlahy nebo stropu po shodnosti `map` bodů roviny plochy; `was`, `now` = rozměry před a po. */
export function turnFlatDivision(
  div: SurfaceDivision,
  map: (p: Vec2) => Vec2,
  was: RunExtent,
  now: RunExtent,
): SurfaceDivision {
  const flip = new Set<string>();
  const dividers = div.dividers.map((d): Divider => {
    const l = lineOf(d, was);
    if (!l) return d;
    const [a, b] = [map(l.o), map(pointAt(l, 1000))];
    const next = lineThrough(a, b);
    const put = next && placedOn(next, now);
    if (!next || !put) return d;
    // Bod na kladné straně původní čáry: po shodnosti ukáže, která strana je kladná teď.
    const side = { x: l.o.x - l.d.y * 100, y: l.o.y + l.d.x * 100 };
    const plus = plusSide(d.dir, l, side) ? side : { x: 2 * l.o.x - side.x, y: 2 * l.o.y - side.y };
    if (!plusSide(put.dir, next, map(plus))) flip.add(d.id);
    const turned = paramOf(next, b) < paramOf(next, a);
    const { pts: _p, ...rest } = d;
    return { ...rest, ...put, ends: turned ? [d.ends[1], d.ends[0]] : d.ends };
  });
  return { dividers, parts: flippedParts(div.parts, flip) };
}
