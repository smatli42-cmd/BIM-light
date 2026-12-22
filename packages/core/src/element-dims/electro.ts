// Dočasné kóty elektro prvku: volný (strop) od osy ve dvou směrech k lícům stěn a k ose dalšího prvku v řadě; na
// stěně jen po stěně – k rohu, k ostění otvoru a k ose sousedního prvku na témže líci (vzor kóty otvoru).
import { electroFrame, electroOnWall } from '../electro/place.ts';
import type { ElectroElement } from '../electro/types.ts';
import { add, cross, dot, mul, sub, tangentAt, type PathEnd, type Vec2 } from '../geometry/index.ts';
import { connectionsAtEnd } from '../junction/nodes.ts';
import type { Model } from '../model/types.ts';
import { openingsOf, openingSpan } from '../opening/geometry.ts';
import { pieceGaps } from '../temp-dims/gaps.ts';
import type { GapTarget, PieceGap, PieceSide } from '../temp-dims/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { findWall, sidesFor } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { pointObstacles, pointPiece, readableAngle } from './axes.ts';
import { wallOutlines } from './walls.ts';

type OnWall = ElectroElement & { readonly host: Extract<ElectroElement['host'], { kind: 'wall' }> };
const onWall = (el: ElectroElement): el is OnWall => el.host.kind === 'wall';

function freeGaps(el: ElectroElement, point: Vec2, deg: number, around: Model): PieceGap[] {
  const angle = readableAngle(deg);
  const others = Object.values(around.electroElements).flatMap((x) =>
    x.id !== el.id && x.storeyId === el.storeyId && x.variant.kind === 'main' && x.host.kind === 'free'
      ? pointObstacles({ kind: 'electro', id: x.id }, x.host.point, angle)
      : [],
  );
  const walls = wallOutlines(around, el.storeyId);
  return pieceGaps(pointPiece(el.id, el.storeyId, point, angle), [...walls, ...others]);
}

/** Místo na stěně, ke kterému se měří (mm po referenční čáře od začátku). */
interface Stop {
  readonly s: number;
  readonly target: GapTarget;
}

/** Kde líc končí: volné čelo nebo roh; stěna, která jen pokračuje rovně, roh není. */
function endStop(m: Model, w: Wall, side: 'ref' | 'opp', end: PathEnd): Stop[] {
  const u = tangentAt(w.path, 'start');
  const s = dot(sub(wallGeometry(m, w).faces[side][end], w.path.start), u);
  const joined = connectionsAtEnd(m, w.id, end).flatMap(
    (c) => findWall(m, sidesFor(c, w.id).other.wallId) ?? [],
  );
  if (!joined.length) return [{ s, target: { kind: 'wall', id: w.id } }];
  const corner = joined.find((x) => Math.abs(cross(tangentAt(x.path, 'start'), u)) > 0.05);
  return corner ? [{ s, target: { kind: 'wall', id: corner.id } }] : [];
}

/** Příčky, které na líc dosedají: průsečík čáry těsně před lícem s jejich obrysem. */
function wallStops(m: Model, w: Wall, face: Vec2, out: Vec2): Stop[] {
  const u = tangentAt(w.path, 'start');
  const line = dot(face, out) + 10;
  return wallOutlines(m, w.storeyId)
    .filter((o) => o.target.id !== w.id)
    .flatMap((o) =>
      o.edges.flatMap((e) => {
        const [a, b] = [dot(e.a, out) - line, dot(e.b, out) - line];
        if (a * b > 0 || a === b) return [];
        const q = add(e.a, mul(sub(e.b, e.a), a / (a - b)));
        return [{ s: dot(sub(q, w.path.start), u), target: o.target }];
      }),
    );
}

function wallElectroGaps(m: Model, el: OnWall, around: Model): PieceGap[] {
  const { wallId, side, offset } = el.host;
  const w = findWall(around, wallId);
  const f = electroFrame(m, el);
  // Na obloukové stěně by přímá kóta neměřila po stěně (kóty otvoru ji tam taky nemají).
  if (!w || !f || w.path.kind !== 'line') return [];
  const u = tangentAt(w.path, 'start');
  const ends = [endStop(around, w, side, 'start'), endStop(around, w, side, 'end')] as const;
  const inside = (x: Stop) => ends[0].every((e) => x.s > e.s - 1) && ends[1].every((e) => x.s < e.s + 1);
  const stops: Stop[] = [
    ...wallStops(around, w, f.origin, f.ey).filter(inside),
    ...ends.flat(),
    ...openingsOf(around, w.id).flatMap((o) => {
      const { s0, s1 } = openingSpan(o);
      return [s0, s1].map((s): Stop => ({ s, target: { kind: 'opening', id: o.id } }));
    }),
    ...electroOnWall(around, w.id).flatMap((x) =>
      x.id !== el.id && x.variant.kind === 'main' && onWall(x) && x.host.side === side
        ? [{ s: x.host.offset, target: { kind: 'electro', id: x.id } as const }]
        : [],
    ),
  ];
  return ([-1, 1] as const).flatMap((sign) => {
    const ahead = stops.filter((x) => (x.s - offset) * sign > 0.5);
    if (!ahead.length) return [];
    const best = ahead.reduce((a, b) => ((b.s - a.s) * sign < -1e-6 ? b : a));
    const value = Math.abs(best.s - offset);
    const dir = mul(u, sign);
    // Vlevo / vpravo při pohledu z místnosti na stěnu; `ex` míří doleva.
    const left: PieceSide = dot(dir, f.ex) > 0 ? 'left' : 'right';
    // Číslo smí uhnout do místnosti, dál od líce.
    const room = cross(dir, f.ey) > 0 ? ([0, 400] as const) : ([-400, 0] as const);
    const gap = { from: f.origin, to: add(f.origin, mul(dir, value)), dir, other: best.target, span: room };
    return [{ side: left, value, ...gap }];
  });
}

export function electroGaps(m: Model, el: ElectroElement, around: Model): PieceGap[] {
  if (onWall(el)) return wallElectroGaps(m, el, around);
  return el.host.kind === 'free' ? freeGaps(el, el.host.point, el.host.angle, around) : [];
}
