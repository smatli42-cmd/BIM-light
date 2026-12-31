// Střechy ležící v jedné rovině se stejnou krytinou v pohledu navazují (výplň otvoru ve střeše samostatnou střechou,
// nálezy ze skutečného projektu 30. 12. 2026): hrana mezi nimi se na fasádě nekreslí, stejně jako spára zdí téhož
// typu v jedné přímce (section/wall-seams.ts). Hrany, za kterými rovina nepokračuje, zůstávají.
import { insidePolygons } from '../covering/clip-line.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SectionFrame } from '../section/frame.ts';
import { crossings } from '../section/occlude.ts';
import { ringsOf } from '../section/pieces.ts';
import type { Projected } from '../section/projection.ts';
import { faceAt } from './join.ts';
import { roofGeometry } from './planes.ts';
import { roofLayerOffsets, roofLayers } from './queries.ts';

/** Vzdálenost zkušebních bodů od hrany (mm). */
const SIDE = 0.3;
/** Největší posun horních líců, který je ještě jedna plocha (mm). */
const SAME = 1;

interface Face {
  readonly elementId: string;
  readonly shapes: readonly PlanePolygon[];
  readonly n: { readonly x: number; readonly y: number; readonly z: number };
  readonly k: number;
  readonly look: string;
}

/** Horní líc roviny střechy přivrácený k pohledu. */
function faceOf(model: Model, f: SectionFrame, p: Projected): Face[] {
  const roof = model.elements[p.elementId];
  if (roof?.category !== 'roof' || p.plane === undefined) return [];
  const layers = roofLayers(model, roof);
  const geo = roofGeometry(model, roof);
  const { n, k } = faceAt({ geo, plane: p.plane }, roofLayerOffsets(layers).at(-1) ?? 0);
  if (n.x * f.look.x + n.y * f.look.y > -0.01) return [];
  const look = `${layers.at(-1)?.materialId}|${roof.status}`;
  return [{ elementId: p.elementId, shapes: p.shapes, n, k, look }];
}

const continues = (a: Face, b: Face) =>
  a.look === b.look &&
  Math.abs(a.k - b.k) < SAME &&
  Math.hypot(a.n.x - b.n.x, a.n.y - b.n.y, a.n.z - b.n.z) < 1e-4;

/** Části úsečky, po jejichž obou stranách plocha `shapes` nepokračuje. */
function outerParts(a: Vec2, b: Vec2, shapes: readonly PlanePolygon[]): [Vec2, Vec2][] {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 1e-6) return [];
  const n = { x: (-(b.y - a.y) / len) * SIDE, y: ((b.x - a.x) / len) * SIDE };
  const at = (t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const ts = [0, ...crossings(a, b, ringsOf(shapes)), 1].sort((x, y) => x - y);
  return ts.slice(1).flatMap((t1, i): [Vec2, Vec2][] => {
    const t0 = ts[i] ?? 0;
    if ((t1 - t0) * len < 1e-3) return [];
    const m = at((t0 + t1) / 2);
    const inside = [1, -1].every((s) => insidePolygons({ x: m.x + n.x * s, y: m.y + n.y * s }, shapes));
    return inside ? [] : [[at(t0), at(t1)]];
  });
}

/** Pohledové hrany střech bez hran uvnitř společné plochy dvou střech. */
export function withoutRoofSeams(
  model: Model,
  f: SectionFrame,
  proj: readonly Projected[],
  prims: readonly Primitive[],
): Primitive[] {
  const faces = proj.flatMap((p) => faceOf(model, f, p));
  const groups = faces.flatMap((a) => {
    const others = faces.filter((b) => b.elementId !== a.elementId && continues(a, b));
    return others.length ? [[a, ...others]] : [];
  });
  if (!groups.length) return [...prims];
  return prims.flatMap((p) => {
    if (p.kind !== 'line' || p.source.role !== 'pohledová hrana' || p.points.length !== 2) return [p];
    const own = groups.filter(([a]) => a?.elementId === p.source.elementId);
    if (!own.length) return [p];
    const kept = own.reduce<[Vec2, Vec2][]>(
      (segs, g) =>
        segs.flatMap(([a, b]) =>
          outerParts(
            a,
            b,
            g.flatMap((x) => x.shapes),
          ),
        ),
      [p.points as [Vec2, Vec2]],
    );
    return kept.map((points) => ({ ...p, points }));
  });
}
