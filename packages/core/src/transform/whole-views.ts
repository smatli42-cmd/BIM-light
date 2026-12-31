// Výřezy a kamery pohledů po otočení nebo posunu celého domu (návrhy 30. 12., B2): na výkrese a ve 3D okně
// zůstane dům tam, kde byl. Situace stojí – ukazuje pozemek. Výřez je vždy rovný s výkresem, takže po otočení
// je to nejmenší obdélník, do kterého se ten původní vejde.
import { maxOf, minOf, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SheetDrawing } from '../sheet/types.ts';
import type { Box3, Point3, View3d } from '../view-3d/types.ts';
import { mapDir, mapPt, type Similarity } from './similar.ts';

interface Box {
  readonly min: Vec2;
  readonly max: Vec2;
}

function turnedBox(t: Similarity, { min, max }: Box): Box {
  const pts = [min, { x: max.x, y: min.y }, max, { x: min.x, y: max.y }].map((p) => mapPt(t, p));
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return { min: { x: minOf(xs), y: minOf(ys) }, max: { x: maxOf(xs), y: maxOf(ys) } };
}

const turnedPoint = (t: Similarity, p: Point3): Point3 => ({ ...mapPt(t, p), z: p.z });

function turnedBox3(t: Similarity, b: Box3): Box3 {
  const { min, max } = turnedBox(t, b);
  return { min: { ...min, z: b.min.z }, max: { ...max, z: b.max.z } };
}

const turned3d = (t: Similarity, v: View3d): View3d => ({
  ...v,
  sectionBox: v.sectionBox && turnedBox3(t, v.sectionBox),
  cutPlane: v.cutPlane && {
    origin: turnedPoint(t, v.cutPlane.origin),
    normal: { ...mapDir(t, v.cutPlane.normal), z: v.cutPlane.normal.z },
  },
  ...(v.camera && {
    camera: {
      ...v.camera,
      position: turnedPoint(t, v.camera.position),
      target: turnedPoint(t, v.camera.target),
    },
  }),
});

const mapped = <T>(rec: Readonly<Record<string, T>>, f: (x: T) => T): Record<string, T> =>
  Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, f(x)]));

/** Půdorys domu, ne situace. */
const isPlan = (m: Model, id: string) => !!m.views[id] && m.views[id].kind !== 'site';

export function turnViews(m: Model, t: Similarity): Model {
  const drawing = (d: SheetDrawing): SheetDrawing =>
    d.source.kind === 'view' && isPlan(m, d.source.id)
      ? { ...d, anchor: mapPt(t, d.anchor), ...(d.crop && { crop: turnedBox(t, d.crop) }) }
      : d;
  return {
    ...m,
    views: mapped(m.views, (v) => (v.crop && isPlan(m, v.id) ? { ...v, crop: turnedBox(t, v.crop) } : v)),
    views3d: mapped(m.views3d, (v) => turned3d(t, v)),
    sheets: mapped(m.sheets, (s) => ({ ...s, drawings: s.drawings.map(drawing) })),
  };
}
