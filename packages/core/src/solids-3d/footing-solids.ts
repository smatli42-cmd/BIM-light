// 3D tělesa základů: hranoly částí ze společného výpočtu (footing/foundation.ts) v barvě materiálu. Základ, který
// zakrývá vrstvu desky pod nosnou částí (štěrk), ji vyřízne (návrh základů 3.7).
import type { MultiPolygon } from 'polygon-clipping';
import type { PlanePolygon } from '../covering/polygon.ts';
import { FOOTING_SUBJECT } from '../footing/draw-plan.ts';
import { footingFacts } from '../footing/facts.ts';
import { foundation, type FootingBody } from '../footing/foundation.ts';
import type { Id } from '../ids/global-id.ts';
import { joinRank } from '../join-priority/rank.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import type { Cutter } from './slice.ts';
import { materialOpacity, type Solid } from './solids.ts';
import { lookOf, withLook, type SurfaceLook } from './surface.ts';

const FALLBACK_COLOR = '#b4b8be';

/** Základ s hotovými tělesy: vstup přírůstkové scény, stejná data = tatáž tělesa. */
export interface ShownFooting {
  readonly id: Id;
  readonly storeyId: Id;
  readonly bodies: readonly FootingBody[];
  readonly look: SurfaceLook;
}

export function shownFootings(m: Model, view: GraphicView): ShownFooting[] {
  if (!subjectState(m.display, view, FOOTING_SUBJECT).visible) return [];
  return foundation(m).flatMap(({ footing: f, bodies }) => {
    if (f.variant.kind !== 'main' || !viewShows(m, view, f.id)) return [];
    const { effect } = resolveGraphics(m.display, view, footingFacts(m, f));
    return effect.visible ? [{ id: f.id, storeyId: f.storeyId, bodies, look: lookOf(effect) }] : [];
  });
}

const ring = (pts: PlanePolygon['outer']) => pts.map((p): [number, number] => [p.x, p.y]);
const multi = (shape: readonly PlanePolygon[]): MultiPolygon =>
  shape.map((p) => [ring(p.outer), ...p.holes.map(ring)]);

export function footingSolids3d(m: Model, f: ShownFooting): Solid[] {
  const parts = [...new Set(f.bodies.map((b) => b.part))];
  const solids = parts.map((part): Solid => {
    const mat = m.materials[part.materialId];
    return {
      elementId: f.id,
      materialId: part.materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: f.bodies
        .filter((b) => b.part === part)
        .map((b) => ({ z0: b.z0, z1: b.z1, shape: multi(b.shape) })),
    };
  });
  return withLook(solids, f.look);
}

/** Čím základy vyříznou vrstvu desky z materiálu `materialId` (jen materiál s nižší předností). */
export function footingCutters(m: Model, slab: Slab, materialId: Id | null): Cutter[] {
  const lv = slabLevels(m, slab);
  return foundation(m)
    .filter((s) => s.footing.variant.kind === 'main')
    .flatMap((s) => s.bodies)
    .filter((b) => b.z1 > lv.bottom && b.z0 < lv.top)
    .filter((b) => !materialId || joinRank(m, b.part.materialId) > joinRank(m, materialId))
    .flatMap((b) => b.shape.map((p) => ({ footprint: p.outer, bottom: b.z0, top: b.z1 })));
}
