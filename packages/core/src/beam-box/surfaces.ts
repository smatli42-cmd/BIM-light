// Co kolem kaslíku visí: spodní líce podhledů, stropů z desky a střech tak, jak vyšly bez kaslíku. Z nich se poznají
// strany (čelo, nebo dno navazující na šikminu) a převezme se skladba.
import type { PlanePolygon } from '../covering/polygon.ts';
import { solvedCeilings } from '../ceiling/solve.ts';
import { insidePolys } from '../ceiling/segments.ts';
import type { CeilingType } from '../ceiling/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { slabPlan } from '../slab/plan.ts';
import { allSlabs } from '../slab/queries.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import { plainCeilingLayers } from '../slab-roof/solids.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import type { WallLayer } from '../wall-type/types.ts';
import { flatPlane, zAt, type ZPlane } from '../wall-roof/underside.ts';

/** Vrstva obložení od viditelného líce dovnitř. */
export interface BoxLayer {
  readonly materialId: Id;
  readonly thickness: number;
  readonly kind: 'board' | 'vapour';
}

export interface BoxSurface {
  readonly id: Id;
  readonly of: 'ceiling' | 'slab' | 'roof';
  readonly kind: 'flat' | 'slope';
  /** Viditelný (spodní) líc a jeho půdorys. */
  readonly plane: ZPlane;
  readonly polygons: readonly PlanePolygon[];
  readonly layers: readonly BoxLayer[];
  /** Izolace hned nad obložením; null = nad ním je dutina. */
  readonly fill: Id | null;
}

/** Tenčí izolační vrstva je fólie (mm). */
const FOIL = 5;

/** Obložení ze skladby odspodu: desky a fólie pod izolací nebo nosnou vrstvou. */
export function claddingOf(m: Model, layers: readonly WallLayer[]): Pick<BoxSurface, 'layers' | 'fill'> {
  const end = layers.findIndex(
    (l) => !(l.function === 'finish' || (l.function === 'insulation' && l.thickness <= FOIL)),
  );
  const own = end < 0 ? layers : layers.slice(0, end);
  const above = end < 0 ? undefined : layers[end];
  const warm =
    above && (above.function === 'insulation' || /izolac/i.test(m.materials[above.materialId]?.name ?? ''));
  return {
    layers: own.map((l) => ({
      materialId: l.materialId,
      thickness: l.thickness,
      kind: l.function === 'insulation' ? 'vapour' : 'board',
    })),
    fill: warm ? above.materialId : null,
  };
}

/** Dá se z desek podhledu udělat celistvé čelo (kazety a lamely ne)? */
export const boardType = (t: CeilingType): boolean => !t.panel || t.panel.kind === 'perforated';

export function typeLayers(m: Model, t: CeilingType): BoxLayer[] {
  const own = boardType(t) ? t : (Object.values(m.ceilingTypes).find(boardType) ?? t);
  return own.layers.map(({ materialId, thickness }) => ({ materialId, thickness, kind: 'board' }));
}

/** Podhledy a stropy z desky hlavního modelu ve stejné fázi. */
export function boxSurfaces(m: Model, status: Status): BoxSurface[] {
  const hung = solvedCeilings(m)
    .filter((s) => s.ceiling.variant.kind === 'main' && canJoinStatus(s.ceiling.status, status))
    .flatMap((s) =>
      s.regions.map((r): BoxSurface => ({
        ...{ id: s.ceiling.id, of: 'ceiling', kind: 'flat', plane: flatPlane(r.bottom) },
        ...{ polygons: r.polygons, layers: typeLayers(m, r.type), fill: null },
      })),
    );
  const slabs = allSlabs(m)
    .filter((s) => s.slabFunction === 'ceiling' && s.variant.kind === 'main')
    .filter((s) => m.storeys[s.storeyId] && canJoinStatus(s.status, status))
    .map((s): BoxSurface => ({
      ...{ id: s.id, of: 'slab', kind: 'flat', plane: flatPlane(slabLevels(m, s).bottom) },
      polygons: plainCeilingLayers(m, s)[0]?.bottom ?? slabPlan(m, s),
      ...claddingOf(m, slabLayers(m, s)),
    }));
  return [...hung, ...slabs];
}

/** Nejnižší líc v bodě mezi výškami `lo` a `hi`. */
export function surfaceAt(
  list: readonly BoxSurface[],
  p: Vec2,
  [lo, hi]: readonly [number, number],
): BoxSurface | null {
  let best: { s: BoxSurface; z: number } | null = null;
  for (const s of list) {
    const z = zAt(s.plane, p);
    if (z < lo || z > hi || (best && best.z <= z) || !insidePolys(p, s.polygons)) continue;
    best = { s, z };
  }
  return best?.s ?? null;
}
