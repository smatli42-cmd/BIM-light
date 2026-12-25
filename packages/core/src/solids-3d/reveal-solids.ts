// Materiál vrstev stěny v ostění jako samostatná tělesa (export IFC): vrstva přetažená přes hranu stavebního otvoru
// i její zalomený kousek k rámu, po výškových pásech skladby. Ve 3D okně jsou součástí vrstev stěny (solids.ts).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingsOf } from '../opening/geometry.ts';
import { openingReveal } from '../reveal/build.ts';
import { ringMesh } from '../reveal/solid.ts';
import { NO_INSET, type RevealKind } from '../reveal/stack.ts';
import type { CutPlane3d } from '../view-3d/types.ts';
import { wallGeometryBands } from '../wall/geometry-bands.ts';
import type { Wall } from '../wall/types.ts';
import { cutMeshSolid } from './clip-mesh.ts';

export interface RevealSolid {
  readonly openingId: Id;
  readonly kind: RevealKind;
  readonly materialId: Id | null;
  readonly mesh: readonly number[];
}

/** Tělesa v ostění všech otvorů stěny; prázdné = nic se do ostění nezalamuje. */
export function wallRevealSolids(model: Model, wall: Wall): RevealSolid[] {
  const bands = wallGeometryBands(model, wall);
  return [...new Set(bands.map((b) => b.band))].flatMap((band) => {
    const own = bands.filter((b) => b.band === band);
    const [b, last] = [own[0], own.at(-1)];
    if (!b || !last) return [];
    const planes = [...levelPlane(b.bottom, 1), ...levelPlane(last.top, -1)];
    const several = own.length < bands.length;
    return openingsOf(b.model, wall.id).flatMap((o) =>
      openingSolids(b.model, o.id, b.wall).flatMap((s) => {
        if (!several) return [s];
        const solid = { elementId: wall.id, materialId: s.materialId, color: '', opacity: 1, slabs: [] };
        const cut = cutMeshSolid({ ...solid, mesh: s.mesh }, planes);
        return cut?.mesh?.length ? [{ ...s, mesh: cut.mesh }] : [];
      }),
    );
  });
}

const levelPlane = (z: number, up: 1 | -1): CutPlane3d[] =>
  Number.isFinite(z) ? [{ origin: { x: 0, y: 0, z }, normal: { x: 0, y: 0, z: up } }] : [];

function openingSolids(model: Model, id: Id, wall: Wall): RevealSolid[] {
  const o = model.openings[id];
  const r = o && openingReveal(model, o, wall);
  if (!r) return [];
  const over = r.stack.own.flatMap((to, i) => {
    const l = r.layers[i];
    if (!l || (to.side <= 0 && to.bottom <= 0)) return [];
    const [v0, v1] = r.range(i);
    const kind: RevealKind = l.finish ? 'finish' : 'insulation';
    return [{ kind, layer: l.index, from: NO_INSET, to, v0, v1 }];
  });
  return [...over, ...r.parts].map((w) => ({
    openingId: id,
    kind: w.kind,
    materialId: r.layers.find((l) => l.index === w.layer)?.materialId ?? null,
    mesh: ringMesh(r, w),
  }));
}
