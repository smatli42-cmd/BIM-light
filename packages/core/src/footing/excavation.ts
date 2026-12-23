// Podklad pro výkopy (návrh kap. 5): obrys dna sloučený po úrovních včetně desky, její podsyp a patky schodiště.
// Zemní práce z něj udělají jámy a rýhy; tady se nic neukládá.
import { polygonsArea, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { foundation, mergedOutline } from './foundation.ts';
import { groundPads } from './stair-pads.ts';
import { bodyVolume } from './quantities.ts';
import { slabCoreBottom } from './levels.ts';
import { cleanRing, snapRing } from './rings.ts';

export type ExcavationKind = 'trench' | 'pit' | 'pad';

export interface ExcavationLayer {
  readonly materialId: Id;
  readonly thickness: number;
  /** m³ po odečtení základů, které vrstvou procházejí. */
  readonly volume: number;
}

export interface Excavation {
  readonly kind: ExcavationKind;
  /** Úroveň dna nad ±0,000 (mm) = spodní líc nejnižší vrstvy. */
  readonly level: number;
  /** Obrys konstrukce na dně; pracovní prostor se k němu přidává zvlášť. */
  readonly outline: readonly PlanePolygon[];
  readonly area: number;
  /** Pracovní prostor po stranách (mm): 0 při betonáži do výkopu, jinak 600. */
  readonly workspace: number;
  readonly layers: readonly ExcavationLayer[];
  /** Objem konstrukcí nad dnem (m³) – odečte se od zásypu. */
  readonly structures: number;
  readonly sourceIds: readonly Id[];
}

const WORKSPACE = 600;

/** Dna pasů: spojená po stejné úrovni a způsobu betonáže. */
function trenches(m: Model, storeyId: Id | undefined): Excavation[] {
  const groups = new Map<string, ReturnType<typeof foundation>[number][]>();
  for (const s of foundation(m)) {
    if (s.footing.variant.kind !== 'main' || !s.bodies.length) continue;
    if (storeyId && s.footing.storeyId !== storeyId) continue;
    const key = `${s.range.bottom}|${s.type.pour}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.values()].map((list) => {
    const low = list.flatMap((s) => s.bodies.slice(-1));
    const outline = mergedOutline(low);
    return {
      kind: 'trench',
      level: Math.round(list[0]?.range.bottom ?? 0),
      outline,
      area: polygonsArea(outline),
      workspace: list[0]?.type.pour === 'pit' ? 0 : WORKSPACE,
      layers: [],
      structures: list.flatMap((s) => s.bodies).reduce((v, b) => v + bodyVolume(b), 0),
      sourceIds: list.map((s) => s.footing.id),
    };
  });
}

/** Jáma pod základovou deskou: spodní líc štěrku; základy procházející štěrkem se z něj odečtou. */
function slabPits(m: Model, storeyId: Id | undefined): Excavation[] {
  const bodies = foundation(m).flatMap((s) => s.bodies);
  return allSlabs(m).flatMap((slab): Excavation[] => {
    if (storeyId && slab.storeyId !== storeyId) return [];
    if (slab.variant.kind !== 'main' || slab.slabFunction !== 'structure') return [];
    const type = m.slabTypes[slab.typeId];
    const { bottom, top } = slabLevels(m, slab);
    const layers = (type && m.compositions[type.compositionId]?.layers) || [];
    const under = foundation(m).some((s) => s.footing.storeyId === slab.storeyId && s.range.bottom < top);
    // Jen deska na zemi: pod ní jsou základy, nebo má podsyp pod nosnou vrstvou.
    if (!type?.loadBearing || !under) return [];
    const outer = cleanRing(snapRing(slab.outline));
    const area = polygonsArea([{ outer, holes: slab.holes ?? [] }]);
    let z = bottom;
    const below = slabCoreBottom(m, slab);
    const rows: ExcavationLayer[] = [];
    for (const l of layers) {
      if (z >= below - 0.5) break;
      const mid = z + l.thickness / 2;
      const through = mergedOutline(bodies.filter((b) => b.z0 < mid && b.z1 > mid));
      const inside = Math.max(0, area - polygonsArea(through));
      rows.push({ materialId: l.materialId, thickness: l.thickness, volume: (inside * l.thickness) / 1e9 });
      z += l.thickness;
    }
    return [
      {
        kind: 'pit',
        level: Math.round(bottom),
        outline: [{ outer, holes: slab.holes ?? [] }],
        area,
        workspace: 0,
        layers: rows,
        structures: (area * (top - below)) / 1e9,
        sourceIds: [slab.id],
      },
    ];
  });
}

/** Patky ocelového schodiště na terénu (stair/pads). */
function stairPads(m: Model, storeyId: Id | undefined): Excavation[] {
  return groundPads(m)
    .filter((p) => !storeyId || p.storeyId === storeyId)
    .map((p) => {
      const outline = unionRings([p.outline]);
      const area = polygonsArea(outline);
      return {
        kind: 'pad',
        level: Math.round(p.bottom),
        outline,
        area,
        workspace: 0,
        layers: [],
        structures: (area * (p.top - p.bottom)) / 1e9,
        sourceIds: [p.stairId],
      };
    });
}

export const excavations = (m: Model, storeyId?: Id): Excavation[] => [
  ...trenches(m, storeyId),
  ...slabPits(m, storeyId),
  ...stairPads(m, storeyId),
];
