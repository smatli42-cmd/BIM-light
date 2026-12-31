// Živá kóta od prvního kliku (pokyn uživatele 2026-12-31): z vybraného líce, bodu nebo stěny vede ke kurzoru, dokud
// není druhý cíl. Není to kóta modelu – jen náhled na obrazovce; vzhled a formát má stejný jako hotová kóta.
import {
  add,
  arcData,
  carrierOf,
  dist,
  distanceToCarrier,
  dot,
  mul,
  nearestOnPath,
  norm,
  pointAt,
  sub,
  tangentAt,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import { findWall } from '../wall/queries.ts';
import { paintDimensionLayout } from './draw.ts';
import { formatAngle, formatDimension } from './format.ts';
import { angleLayout, extension, straight, type DimensionLayout } from './layout.ts';
import { isCorner } from './line-base.ts';
import type { DimensionLook } from './look.ts';
import { facePathOrNull, isArcPath } from './measure.ts';
import type { DimRef } from './types.ts';

/** Od čeho živá kóta vede a kde je kurzor. */
export type FreeDimension =
  | { readonly kind: 'linear'; readonly from: DimRef; readonly to: Vec2 }
  | { readonly kind: 'angular'; readonly wallId: Id; readonly to: Vec2 };

/** Nejmenší poloměr oblouku úhlové kóty (mm), stejný při usazení i v náhledu. */
export const MIN_ANGLE_RADIUS = 300;

interface Free {
  readonly lay: DimensionLayout;
  /** Vzdálenost (mm), u úhlu stupně. */
  readonly value: number;
}

/** Pata kótovací čáry na prvním líci (i prodlouženém); roh se měří vodorovně nebo svisle podle kurzoru. */
function footOf(path: Path, corner: boolean, to: Vec2): Vec2 {
  if (corner) {
    const p = pointAt(path, 0.5);
    return Math.abs(to.x - p.x) >= Math.abs(to.y - p.y) ? { x: p.x, y: to.y } : { x: to.x, y: p.y };
  }
  if (isArcPath(path)) {
    const { center, radius } = arcData(path);
    return add(center, mul(norm(sub(to, center)), radius));
  }
  const t = tangentAt(path, 'start');
  return add(path.start, mul(t, dot(sub(to, path.start), t)));
}

function linear(model: Model, from: DimRef, to: Vec2, k: number, set: DimensionSettings): Free | null {
  const path = facePathOrNull(model, from);
  if (!path) return null;
  const corner = isCorner(from);
  const foot = footOf(path, corner, to);
  const value = dist(foot, to);
  if (value < 0.5) return null;
  const near = corner ? pointAt(path, 0.5) : nearestOnPath(path, foot).point;
  const fixed = set.extensionLength === null ? null : set.extensionLength * k;
  const ext = extension(near, foot, set.extensionGap * k, set.extensionOvershoot * k, fixed);
  return { lay: straight(foot, to, ext ? [ext] : [], k, set), value };
}

/** Úhel od stěny ke kurzoru; vrchol je bližší konec stěny, dokud druhá stěna neurčí průsečík. */
function angular(model: Model, wallId: Id, to: Vec2, k: number, set: DimensionSettings): Free | null {
  const path = findWall(model, wallId)?.path;
  if (!path) return null;
  const vertex = dist(path.start, to) <= dist(path.end, to) ? path.start : path.end;
  const radius = dist(vertex, to);
  if (radius < 0.5 || distanceToCarrier(to, carrierOf(path)) < 0.5) return null;
  const dirs = [norm(sub(pointAt(path, 0.5), vertex)), norm(sub(to, vertex))] as const;
  const value = (Math.acos(Math.max(-1, Math.min(1, dot(...dirs)))) * 180) / Math.PI;
  const lay = angleLayout({ vertex, dirs }, Math.max(MIN_ANGLE_RADIUS, radius), k, set);
  return { lay: { ...lay, extensions: [[vertex, to]] }, value };
}

const freeOf = (model: Model, f: FreeDimension, k: number, set: DimensionSettings) =>
  f.kind === 'linear' ? linear(model, f.from, f.to, k, set) : angular(model, f.wallId, f.to, k, set);

/** Kresba živé kóty; kurzor na samém líci nebo neplatný odkaz = nic. */
export function drawFreeDimension(
  model: Model,
  f: FreeDimension,
  scale: number,
  look: DimensionLook,
): Primitive[] {
  const free = look.visible ? freeOf(model, f, scale, look.set) : null;
  if (!free) return [];
  const text =
    f.kind === 'linear' ? formatDimension(Math.round(free.value), look.set) : formatAngle(free.value);
  return paintDimensionLayout('náhled', free.lay, text, look, scale);
}
