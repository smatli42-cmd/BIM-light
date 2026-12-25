// Izolace základu (návrh základů kap. 6, detail paty): vrstvy na vnější straně nosné vrstvy od horního líce pasu po
// spodek stěny. Tam na ně navazuje sokl (výškový pás typu stěny), takže hydroizolace pod stěnou i na soklu jde v kuse.
// V rohu dvou izolovaných pasů se vrstvy potkají na úkos. Kreslí je řez, 3D a výkaz; beton ani výkop nemění.
import type { PlanePolygon } from '../covering/polygon.ts';
import {
  carrierOf,
  endPoint,
  intersectNearest,
  offsetPath,
  pathLength,
  pointAt,
  splitPath,
  tessellate,
  withEnd,
  type Path,
  type PathEnd,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { endNode } from '../junction/nodes.ts';
import type { Model } from '../model/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallProperties } from '../wall-props/resolve.ts';
import type { Wall } from '../wall/types.ts';
import { coverLofts, coverSlope, type CoverSlope } from './cover-slope.ts';
import type { FootingBody } from './outline.ts';
import type { Prepared } from './prepare.ts';
import type { FootingBase } from './resolve.ts';
import { ownWidth } from './resolve.ts';
import { signedArea } from '../slab/geometry.ts';
import type { Footing, FootingPart, FootingType } from './types.ts';

/** Má pas izolaci? Ručně, jinak jen pod vnější stěnou; typ bez vrstev ji nemá nikdy. */
export const isCovered = (m: Model, f: Footing, type: FootingType, wall: Wall | null): boolean =>
  !!type.cover?.length && (f.covered ?? (!!wall && wallProperties(m, wall).isExternal));

const parts = new WeakMap<FootingType, readonly FootingPart[]>();

/** Vrstvy izolace jako části základu (řez, 3D a výkaz je berou stejně jako beton). */
export function coverParts(type: FootingType): readonly FootingPart[] {
  const have = parts.get(type);
  if (have) return have;
  const made = (type.cover ?? []).map((l): FootingPart => ({
    id: l.id,
    name: 'Izolace základu',
    materialId: l.materialId,
    profile: 'rect',
    width: { fixed: l.thickness },
    height: 'rest',
  }));
  parts.set(type, made);
  return made;
}

interface Covered {
  readonly p: Prepared;
  readonly wall: Wall | null;
}

/** Čára ve vzdálenosti `by` od vnějšího líce nosné vrstvy. */
const outerLine = ({ path, width, outward }: FootingBase, by: number): Path =>
  offsetPath(path, outward * (width / 2 + by));

/** Izolovaný pas, se kterým konec tvoří roh. */
function neighbour(m: Model, c: Covered, end: PathEnd, byWall: ReadonlyMap<Id, Covered>): Covered | null {
  if (!c.wall) return null;
  const node = endNode(m, c.wall.id, end);
  if (node.kind !== 'group') return null;
  const arm = node.arms.find((a) => a.wallId !== c.wall?.id && byWall.has(a.wallId));
  return (arm && byWall.get(arm.wallId)) ?? null;
}

/** Vnější čára s konci v rozích na úkos. */
function mitred(line: Path, by: number, next: Readonly<Record<PathEnd, Covered | null>>): Path {
  return (['start', 'end'] as const).reduce((path, end) => {
    const n = next[end];
    const at =
      n && intersectNearest(carrierOf(path), carrierOf(outerLine(n.p.base, by)), endPoint(path, end));
    return at ? withEnd(path, end, at) : path;
  }, line);
}

/** Kus čáry mezi podíly délky (pas s odskoky má izolaci po úsecích). */
function piece(line: Path, from: number, to: number): Path {
  const head = to < 1 ? splitPath(line, pointAt(line, to))[0] : line;
  return from > 0 ? splitPath(head, pointAt(line, from))[1] : head;
}

const bandOf = (inner: Path, outer: Path): Vec2[] => {
  const ring = [...tessellate(inner), ...tessellate(outer).reverse()];
  return signedArea(ring) < 0 ? ring.reverse() : ring;
};

/** Úsek pasu (podíly délky čáry stěny), horní líc jeho nejširší části a zkosení, na kterém může vrstva stát. */
interface Run {
  readonly from: number;
  readonly to: number;
  readonly bottom: number;
  readonly slope: CoverSlope | null;
}

function runs({ p }: Covered): Run[] {
  const widest = p.type.parts.reduce((a, b) =>
    ownWidth(p.type, p.values, p.base.width, b.width) > ownWidth(p.type, p.values, p.base.width, a.width)
      ? b
      : a,
  );
  const topOf = (list: Prepared['parts']) => {
    const level = list.find((x) => x.part === widest);
    return { bottom: level?.z1 ?? p.range.top, slope: level ? coverSlope(p, level) : null };
  };
  const total = pathLength(p.base.path) || 1;
  const segments = p.stack?.segments ?? [];
  if (!p.extent || segments.length < 2) return [{ from: 0, to: 1, ...topOf(p.parts) }];
  const at = (s: number) => Math.min(1, Math.max(0, (s + (p.extent?.start ?? 0)) / total));
  return segments.map((x, i) => ({
    from: i ? at(x.from) : 0,
    to: i === segments.length - 1 ? 1 : at(x.to),
    ...topOf(x.parts),
  }));
}

function coverOf(m: Model, c: Covered, byWall: ReadonlyMap<Id, Covered>): FootingBody[] {
  const { type, footing, base, range } = c.p;
  const top = c.wall ? wallHeight(m, c.wall).bottom : range.top;
  const next = { start: neighbour(m, c, 'start', byWall), end: neighbour(m, c, 'end', byWall) };
  let by = 0;
  return coverParts(type).flatMap((part, i) => {
    const thickness = type.cover?.[i]?.thickness ?? 0;
    const line = (d: number) => mitred(outerLine(base, d), d, next);
    const [d0, d1] = [by, by + thickness];
    by = d1;
    return runs(c).flatMap(({ from, to, bottom, slope }): FootingBody[] => {
      if (top - bottom < 0.5 || to - from < 1e-6) return [];
      const band = (a: number, b: number): PlanePolygon[] => [
        { outer: bandOf(piece(line(a), from, to), piece(line(b), from, to)), holes: [] },
      ];
      return coverLofts(band, [d0, d1], [bottom, top], slope).map((l) => ({
        ...{ footingId: footing.id, part },
        ...l,
      }));
    });
  });
}

/** Tělesa izolace podle základu; základ bez izolace v mapě není. */
export function solveCovers(m: Model, list: readonly Prepared[]): ReadonlyMap<Id, readonly FootingBody[]> {
  const own = list
    .filter((p) => !p.pad && isCovered(m, p.footing, p.type, p.wall))
    .map((p): Covered => ({ p, wall: p.wall }));
  const byWall = new Map(own.flatMap((c) => (c.wall ? [[c.wall.id, c] as const] : [])));
  return new Map(own.map((c) => [c.p.footing.id, coverOf(m, c, byWall)]));
}
