// Spárořez obkladů a dlažeb ve 3D (prvky stavby 9, úkol 3D náhledu): osy spár z jádra (`roomTiling`, stejný
// zdroj jako dotaz covering.joints, půdorys a rozvinutý pohled) jako úsečky na povrchu, 2 mm před lícem
// (povrch je 1 mm, surface-sheets.ts). Barva a pero vždy z funkce grafiky (základ 11): kategorie úprav
// povrchů, barva spáry typu je vlastní výchozí grafika (patro 1) – stejně jako v půdorysu.
// Všechny spáry jedné plochy = jedno pole úseček (jedna síť ve scéně), počítá se jen při změně modelu.
import {
  categoryState,
  coveringFacts,
  finishJoint,
  FINISH_ITEM_KEY,
  resolveGraphics,
  roomTiling,
  showsTileJoints3d,
  surfaceNormal,
  surfacePoint,
  type CoveringSurface,
  type Id,
  type Model,
  type Room,
  type Vec2,
  type View3d,
} from '@bim-light/core';
import { stripCuts } from '@bim-light/core/solids-3d';

/** Odsazení spár před líc (mm): před povrchem (1 mm), aby se s ním nestřídaly. */
export const JOINT_OFFSET = 2;

export interface JointLines {
  /** Id plochy (= covering.surfaces / covering.joints surfaceId). */
  readonly id: string;
  readonly roomId: Id;
  readonly color: string;
  /** Číslo pera z funkce grafiky (WebGL kreslí čáry 1 px; pero pro pozdější silné čáry a export). */
  readonly pen: number;
  /** Počet spár podle jádra (úseček v rovině plochy; oblouk se ve 3D dělí na víc úseček). */
  readonly count: number;
  /** Úsečky [x, y, z, x, y, z, …] v mm. */
  readonly positions: readonly number[];
}

/** Body úsečky spáry v rovině plochy: rovinná plocha 2 body, po válci body na úhlech mřížky (tětivy líce). */
function pathOf(s: CoveringSurface, a: Vec2, b: Vec2): Vec2[] {
  if (s.frame.kind === 'plane' || Math.abs(b.x - a.x) < 0.01) return [a, b];
  const [p, q] = a.x < b.x ? [a, b] : [b, a];
  return stripCuts(s.frame, p.x, q.x).map((u) => ({
    x: u,
    y: p.y + ((q.y - p.y) * (u - p.x)) / (q.x - p.x),
  }));
}

/** Úsečky spár plochy ve 3D, odsazené po normále do místnosti. */
export function jointSegments(s: CoveringSurface, segments: readonly { a: Vec2; b: Vec2 }[]): number[] {
  const at = (p: Vec2) => {
    const q = surfacePoint(s.frame, p);
    const n = surfaceNormal(s.frame, p);
    return [q.x + n.x * JOINT_OFFSET, q.y + n.y * JOINT_OFFSET, q.z + n.z * JOINT_OFFSET];
  };
  const out: number[] = [];
  for (const seg of segments) {
    const pts = pathOf(s, seg.a, seg.b).map(at);
    for (let i = 0; i + 1 < pts.length; i++) out.push(...(pts[i] as number[]), ...(pts[i + 1] as number[]));
  }
  return out;
}

/** Spáry všech ploch místnosti, když pohled spárořez kreslí a kategorie úprav povrchů je viditelná. */
export function roomJoints(model: Model, view: View3d, r: Room): JointLines[] {
  if (!r.coverings || r.variant.kind !== 'main' || !showsTileJoints3d(model, view)) return [];
  if (!categoryState(model.display, view, 'covering').visible) return [];
  return roomTiling(model, r).flatMap((t): JointLines[] => {
    if (!t.layout.joints.length) return [];
    const facts = { ...coveringFacts(r, t.type), ownDefault: { lineColor: t.tile.jointColor } };
    const g = resolveGraphics(model.display, view, facts);
    // Šrafy › Spárořez a položka hatch.finish platí i ve 3D (H1c, pokyn uživatele 13. 12.).
    const e = g.effect.visible ? finishJoint(g.effect, g.itemState(FINISH_ITEM_KEY)) : null;
    if (!e) return [];
    const positions = jointSegments(t.surface, t.layout.joints);
    const count = t.layout.joints.length;
    return [{ id: t.surface.id, roomId: r.id, color: e.lineColor, pen: e.layerPen, count, positions }];
  });
}

/** Spáry jen ploch, které 3D ukazuje (`surfaceIds` = id povrchů po filtru stěn, podlaží a výběru). */
export const surfaceJoints = (model: Model, view: View3d, surfaceIds: ReadonlySet<string>): JointLines[] =>
  Object.values(model.rooms)
    .flatMap((r) => roomJoints(model, view, r))
    .filter((j) => surfaceIds.has(j.id));
