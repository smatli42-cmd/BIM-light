// Náhled typu stěny: svislý řez (vně vlevo) a půdorys s volným koncem a otvorem – z generátorů výkresu.
import { vec } from '../geometry/index.ts';
import { referenceDepth } from '../wall/layers.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { layerBandFrame } from '../wall/draw-hatch.ts';
import { allWalls } from '../wall/queries.ts';
import type { ReferenceLine } from '../wall/types.ts';
import type { Model } from '../model/types.ts';
import { wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import type { WallType } from '../wall-type/types.ts';
import { only, sceneWith } from './models.ts';
import { cutPart, shifted, type TypeCut } from './types.ts';

/** Stavba se stěnou typu z jednoho výškového pásu (`null` = se všemi), vysokou `height`. */
function wallScene(project: Model, type: WallType, bandIndex: number | null, height: number) {
  const base = sceneWith('wall', project);
  const wall0 = only(allWalls(base), 'stěnu');
  const band = type.bands[bandIndex ?? type.bands.length - 1] ?? type.bands[0];
  const one = band ? [{ ...band, height: null }] : [];
  const own: WallType = { ...type, id: wall0.typeId, bands: bandIndex === null ? type.bands : one };
  const wall = { ...wall0, height: { ...wall0.height, top: { kind: 'height' as const, value: height } } };
  const model: Model = {
    ...base,
    wallTypes: { ...base.wallTypes, [own.id]: own },
    elements: { ...base.elements, [wall.id]: wall },
  };
  return { model, wall, band };
}

/** Svislý řez stěnou: x = 0 na vnějším líci (vrstva n), dovnitř roste; y = 0 u paty. */
export function wallTypeCut(project: Model, type: WallType, bandIndex: number, height: number): TypeCut {
  const { model, wall, band } = wallScene(project, type, bandIndex, height);
  const total = (band?.layers ?? []).reduce((s, l) => s + l.thickness, 0);
  // Za otvorem; pozorovatel vidí vnější stranu (+y) vlevo.
  const points = [vec(3000, total), vec(3000, -500)];
  const f = sectionFrame({ points, direction: 'left', depth: 0 });
  return { own: wallCut(model, wall, f, null).map((p) => cutPart(p)), env: [], materials: model.materials };
}

/** Svislý řez celou stěnou se všemi výškovými pásy: x = 0 na vnějším líci hlavního pásu, y = 0 u paty. */
export function wallTypeFull(project: Model, type: WallType, height: number): TypeCut {
  const { model, wall, band } = wallScene(project, type, null, height);
  // Řez začíná před stěnou: sokl může před hlavní pás vystupovat.
  const before = 1000;
  const total = (band?.layers ?? []).reduce((s, l) => s + l.thickness, 0) + before;
  const f = sectionFrame({ points: [vec(3000, total), vec(3000, -before)], direction: 'left', depth: 0 });
  const own = wallCut(model, wall, f, null).map((p) => cutPart(p));
  return shifted({ own, env: [], materials: model.materials }, -before, 0);
}

export interface WallPlanCut extends TypeCut {
  /** Vzdálenost referenční čáry od vnitřního líce (mm). */
  readonly ref: number;
}

/**
 * Půdorys: volný konec na x = 0, otvor `opening` (od–do), stěna končí na `length`; y = 0 na vnitřním líci,
 * vnější líc nahoře.
 */
export function wallTypePlan(
  project: Model,
  type: WallType,
  o: {
    readonly band: number;
    readonly length: number;
    readonly opening: readonly [number, number];
    readonly ref: ReferenceLine;
  },
): WallPlanCut {
  const { model, wall: wall0, band } = wallScene(project, type, o.band, 3000);
  const wall = { ...wall0, path: { kind: 'line' as const, start: vec(0, 0), end: vec(o.length, 0) } };
  const hole = only(Object.values(model.openings), 'otvor');
  const [from, to] = o.opening;
  const m: Model = {
    ...model,
    elements: { ...model.elements, [wall.id]: wall },
    openings: { [hole.id]: { ...hole, offset: from, width: to - from } },
  };
  const g = wallGeometry(m, wall, 1000);
  return {
    own: g.layers.map((l, i) => ({
      layer: i,
      materialId: l.span.layer.materialId,
      fn: l.span.layer.function,
      shapes: l.polygons.map((outer) => ({ outer, holes: [] })),
      band: layerBandFrame(g, l),
    })),
    env: [],
    materials: model.materials,
    ref: band ? referenceDepth(band, o.ref) : 0,
  };
}
