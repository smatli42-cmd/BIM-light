// 3D tělesa kaslíku na trám: vrstvy obložení a izolace uvnitř ze společného výpočtu (beam-box/bodies.ts) v barvě
// materiálu.
import { boxBodies, type BoxBody } from '../beam-box/bodies.ts';
import { shownBoxes } from '../beam-box/facts.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/global-id.ts';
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

const flat = (list: readonly Vec3[]): number[] => list.flatMap((p) => [p.x, p.y, p.z]);

/** Jedna vrstva = jedno těleso po celé délce. */
export const beamBoxSolids3d = (m: Model, b: ShownBoxBody): Solid[] =>
  withLook(
    [...new Set(b.bodies.map((x) => x.layer))].flatMap((layer): Solid[] => {
      const own = b.bodies.filter((x) => x.layer === layer);
      const materialId = own[0]?.materialId;
      if (!materialId) return [];
      const mat = m.materials[materialId];
      return [
        {
          ...{ elementId: b.id, materialId, slabs: [] },
          color: mat?.color ?? FALLBACK_COLOR,
          opacity: materialOpacity(mat),
          mesh: flat(own.flatMap((x) => x.surface)),
          edges: flat(own.flatMap((x) => x.edges.flat())),
        },
      ];
    }),
    b.look,
  );
