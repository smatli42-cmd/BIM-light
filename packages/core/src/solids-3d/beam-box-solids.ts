// 3D tělesa kaslíku na trám: vrstvy obložení a izolace uvnitř ze společného výpočtu (beam-box/bodies.ts) v barvě
// materiálu.
import { boxBodies, type BoxBody } from '../beam-box/bodies.ts';
import { shownBoxes } from '../beam-box/facts.ts';
import type { Id } from '../ids/global-id.ts';
import type { TriMesh } from '../mesh/types.ts';
import type { Model } from '../model/types.ts';
import type { GraphicView } from '../view/types.ts';
import { materialOpacity, type Solid } from './solids.ts';
import { lookOf, withLook, type SurfaceLook } from './surface.ts';

const FALLBACK_COLOR = '#e4e4df';

/** Kaslík s hotovými tělesy: vstup přírůstkové scény. */
export interface ShownBoxBody {
  readonly id: Id;
  readonly storeyId: Id;
  readonly bodies: readonly BoxBody[];
  readonly look: SurfaceLook;
}

export const shownBoxBodies = (m: Model, view: GraphicView): ShownBoxBody[] =>
  shownBoxes(m, view).map(({ s, g }) => ({
    ...{ id: s.box.id, storeyId: s.box.storeyId, bodies: boxBodies(m, s), look: lookOf(g.effect) },
  }));

const soup = (m: TriMesh): number[] =>
  m.triangles.flatMap((i) => {
    const p = m.points[i];
    return p ? [p.x, p.y, p.z] : [];
  });
const creases = (m: TriMesh): number[] =>
  m.edges.flatMap((l) =>
    l
      .slice(1)
      .flatMap((b, i) => [m.points[l[i] as number], m.points[b]].flatMap((p) => (p ? [p.x, p.y, p.z] : []))),
  );

export const beamBoxSolids3d = (m: Model, b: ShownBoxBody): Solid[] =>
  withLook(
    b.bodies.map((x) => {
      const mat = m.materials[x.materialId];
      return {
        ...{ elementId: b.id, materialId: x.materialId, slabs: [] },
        color: mat?.color ?? FALLBACK_COLOR,
        opacity: materialOpacity(mat),
        mesh: soup(x.mesh),
        edges: creases(x.mesh),
      };
    }),
    b.look,
  );
