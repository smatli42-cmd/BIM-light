// Kolínka a zlomy podhledu v podkroví (P10): kde šikmina dojde k nízké stěně, vede podhled svisle dolů po ní.
// Před předstěnou desky kolínka nejsou, má je ona. Délky zlomů jdou do výpisu, tělesa desek počítá
// attic-bodies.ts.
import type { Vec3 } from '../covering/frame.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { zAt } from '../wall-roof/underside.ts';
import { isWallFront } from '../wall-front/place.ts';
import { findWall } from '../wall/queries.ts';
import type { SlopePart } from './attic.ts';
import { edgesOf, insidePolys, lerp, splitBy, type Segment } from './segments.ts';
import type { CeilingSolved } from './solve.ts';
import type { CeilingType } from './types.ts';
import { ON_WALL, orientedRings, wallAt, wallSides, type CeilingWallSide } from './walls.ts';

/** Vyšší svislá část už není kolínko, ale stěna (mm nad podlahou). */
export const KNEE_MAX = 1800;
const KNEE_MIN = 50;
/** Větší spád po hraně: šikmina se stěny dotýká bokem (štít), kolínko tu není. */
const LEVEL = 0.02;
const SAME_Z = 1;

/** Kolínko u jedné stěny, místnost vlevo od a → b. */
export interface Knee {
  readonly wallId: Id;
  readonly side: CeilingWallSide['side'];
  readonly a: Vec2;
  readonly b: Vec2;
  readonly roofId: Id;
  /** Horní hrana (zlom) nad ±0,000 (mm). */
  readonly top: number;
  readonly type: CeilingType;
  /** Líc předstěny: desky má předstěna. */
  readonly front: boolean;
}

export type JointKind = 'flat' | 'knee' | 'ridge';
/** Zlom podhledu: šikmina se stropem, s kolínkem, nebo dvě šikminy spolu. */
export interface Joint {
  readonly kind: JointKind;
  readonly a: Vec3;
  readonly b: Vec3;
}

export interface AtticShape {
  readonly knees: readonly Knee[];
  readonly joints: readonly Joint[];
}

const at3 = (p: SlopePart, q: Vec2): Vec3 => ({ ...q, z: zAt(p.plane, q) });
/** Bod kousek vpravo od středu hrany (plocha je vlevo). */
const beside = ([a, b]: Segment, by = 2): Vec2 => {
  const [m, l] = [lerp(a, b, 0.5), dist(a, b) || 1];
  return { x: m.x + ((b.y - a.y) / l) * by, y: m.y - ((b.x - a.x) / l) * by };
};

function kneeOf(m: Model, s: CeilingSolved, p: SlopePart, e: Segment, w: CeilingWallSide): Knee | null {
  const [za, zb] = [zAt(p.plane, e[0]), zAt(p.plane, e[1])];
  const top = (za + zb) / 2;
  const { wallId, side } = w;
  const wall = findWall(m, wallId);
  // Hluboká předstěna podkroví sahá výš než kolínko a pořád ho nahrazuje.
  const front = isWallFront(wall);
  const high = !(front && wall.roofAttach) && top - s.floor > KNEE_MAX;
  if (Math.abs(za - zb) > LEVEL * dist(...e) || high || top - s.floor < KNEE_MIN) return null;
  return { wallId, side, a: e[0], b: e[1], roofId: p.roofId, top, type: p.type, front };
}

/** Hrana mezi dvěma šikminami; každá ji má jednou, počítá se u první. */
function ridgeOf(s: CeilingSolved, i: number, e: Segment): Joint | null {
  const p = s.slopes[i] as SlopePart;
  const [out, z] = [beside(e), zAt(p.plane, lerp(...e, 0.5))];
  const j = s.slopes.findIndex(
    (q, k) => k !== i && insidePolys(out, q.polygons) && Math.abs(zAt(q.plane, lerp(...e, 0.5)) - z) < 5,
  );
  return j > i ? { kind: 'ridge', a: at3(p, e[0]), b: at3(p, e[1]) } : null;
}

function edgeOf(m: Model, s: CeilingSolved, i: number, e: Segment, walls: readonly CeilingWallSide[]) {
  const p = s.slopes[i] as SlopePart;
  const bottom = s.levels.find((l) => l.id === p.levelId)?.bottom ?? s.bottom;
  const wall = wallAt(walls, lerp(...e, 0.5), ON_WALL);
  if (wall) {
    const knee = kneeOf(m, s, p, e, wall);
    return knee && { knee, joint: { kind: 'knee' as const, a: at3(p, e[0]), b: at3(p, e[1]) } };
  }
  const flat =
    e.every((q) => Math.abs(zAt(p.plane, q) - bottom) < SAME_Z) &&
    s.regions.some((r) => r.levelId === p.levelId && insidePolys(beside(e), r.polygons));
  if (flat) return { joint: { kind: 'flat' as const, a: at3(p, e[0]), b: at3(p, e[1]) } };
  const joint = ridgeOf(s, i, e);
  return joint && { joint };
}

const cache = new WeakMap<CeilingSolved, AtticShape>();

/** Kolínka a zlomy podhledu; jiný podhled než v podkroví je nemá. */
export function atticShape(m: Model, s: CeilingSolved): AtticShape {
  const hit = cache.get(s);
  if (hit) return hit;
  const knees: Knee[] = [];
  const joints: Joint[] = [];
  const walls = s.slopes.length ? wallSides(m, s.room) : [];
  const lines = walls.map((w): Segment => [w.a, w.b]);
  const rings = s.slopes.map((p) => orientedRings(p.polygons).flatMap(edgesOf));
  rings.forEach((own, i) => {
    const others = [...lines, ...rings.flatMap((r, j) => (j === i ? [] : r))];
    for (const e of own.filter((q) => dist(...q) >= 1).flatMap((q) => splitBy(q, others))) {
      const found = edgeOf(m, s, i, e, walls);
      if (found && 'knee' in found && found.knee) knees.push(found.knee);
      if (found) joints.push(found.joint);
    }
  });
  const made = { knees, joints };
  cache.set(s, made);
  return made;
}

/** Zlomy v ploše místnosti (ne u stěn) jako úsečky půdorysu. */
export const foldLines = (m: Model, s: CeilingSolved): Segment[] =>
  atticShape(m, s).joints.flatMap((j) => (j.kind === 'knee' ? [] : [[j.a, j.b] as const]));

export const jointLength = ({ a, b }: Joint): number => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

/** Část šikminy pod plochou (popiska, zařízení). */
export const slopeAt = (s: CeilingSolved, p: Vec2): SlopePart | null =>
  s.slopes.find((x) => insidePolys(p, x.polygons)) ?? null;
