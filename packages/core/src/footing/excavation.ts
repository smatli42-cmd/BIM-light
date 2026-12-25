// Podklad pro výkopy (návrh kap. 5): obrys dna sloučený po úrovních včetně desky, její podsyp a patky schodiště.
// Zemní práce z něj udělají jámy a rýhy; tady se nic neukládá.
import { intersectPolys, polygonsArea, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { foundation, mergedOutline, soleOf, type FootingSolved } from './foundation.ts';
import { groundPads } from './stair-pads.ts';
import { loftVolume, reshapedLoft, type Loft } from './loft.ts';
import { isFloorSlab, slabCoreBottom } from './levels.ts';
import { cleanRing, snapRing } from './rings.ts';
import { slabLayerVolume } from './slab-cuts.ts';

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

/** Úsek základu s jednou úrovní dna a objemem konstrukcí nad ním. */
interface Sole {
  readonly s: FootingSolved;
  readonly bottom: number;
  readonly foot: readonly PlanePolygon[];
  readonly structures: number;
}

function solesOf(s: FootingSolved): Sole[] {
  const volume = (foot: readonly PlanePolygon[] | null) =>
    s.net
      .flatMap((b): readonly Loft[] => (foot ? reshapedLoft(b, (x) => intersectPolys(x, foot)) : [b]))
      .reduce((v, l) => v + loftVolume(l) / 1e9, 0);
  const many = s.segments.length > 1;
  return s.segments.map(({ bottom, foot }) => ({ s, bottom, foot, structures: volume(many ? foot : null) }));
}

/** Dna pasů a patek: spojená po stejném tvaru, úrovni a způsobu betonáže. */
function trenches(m: Model, storeyId: Id | undefined): Excavation[] {
  const groups = new Map<string, Sole[]>();
  for (const s of foundation(m)) {
    if (s.footing.variant.kind !== 'main' || !s.bodies.length) continue;
    if (s.footing.status === 'demolished' || (storeyId && s.footing.storeyId !== storeyId)) continue;
    for (const sole of solesOf(s)) {
      const key = `${s.type.shape}|${sole.bottom}|${s.type.pour}`;
      groups.set(key, [...(groups.get(key) ?? []), sole]);
    }
  }
  return [...groups.values()].map((list) => {
    const outline = mergedOutline(list.map((x) => ({ shape: x.foot })));
    const { s, bottom } = list[0] as Sole;
    return {
      kind: s.pad ? 'pad' : 'trench',
      level: Math.round(bottom),
      outline,
      area: polygonsArea(outline),
      workspace: s.type.pour === 'pit' ? 0 : WORKSPACE,
      layers: [],
      structures: list.reduce((v, x) => v + x.structures, 0),
      sourceIds: [...new Set(list.map((x) => x.s.footing.id))],
    };
  });
}

/** Jáma pod základovou deskou: spodní líc štěrku; základy procházející deskou se z ní odečtou. */
function slabPits(m: Model, storeyId: Id | undefined): Excavation[] {
  return allSlabs(m).flatMap((slab): Excavation[] => {
    if (storeyId && slab.storeyId !== storeyId) return [];
    if (slab.variant.kind !== 'main' || !isFloorSlab(m, slab)) return [];
    const type = m.slabTypes[slab.typeId];
    const { bottom, top } = slabLevels(m, slab);
    const layers = (type && m.compositions[type.compositionId]?.layers) || [];
    const under = foundation(m).some((s) => s.footing.storeyId === slab.storeyId && soleOf(s).low < top);
    // Jen deska na zemi: pod ní jsou základy, nebo má podsyp pod nosnou vrstvou.
    if (!under) return [];
    const outer = cleanRing(snapRing(slab.outline));
    const area = polygonsArea([{ outer, holes: slab.holes ?? [] }]);
    let z = bottom;
    const below = slabCoreBottom(m, slab);
    const rows: ExcavationLayer[] = [];
    for (const l of layers) {
      if (z >= below - 0.5) break;
      const volume = slabLayerVolume(m, slab, z, z + l.thickness);
      rows.push({ materialId: l.materialId, thickness: l.thickness, volume });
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
        structures: slabLayerVolume(m, slab, below, top),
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
