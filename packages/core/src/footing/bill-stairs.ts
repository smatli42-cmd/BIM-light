// Patky schodiště ve výkazu základů: jsou to díly schodiště a jinde se nevykazují, takže tady jsou právě jednou
// (návrh základů Z2/6).
import { polygonsArea } from '../covering/polygon.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { FoundationBillRow } from './bill.ts';
import { groundPads } from './stair-pads.ts';

const NAME = { support: 'patka schodiště', start: 'patka schodiště pod nástupem' } as const;

export const stairPadRows = (m: Model): FoundationBillRow[] =>
  groundPads(m).flatMap((p) => {
    const stair = m.stairs[p.stairId];
    if (!stair) return [];
    const [a, b, , d] = p.outline as [Vec2, Vec2, Vec2, Vec2];
    const height = p.top - p.bottom;
    const [across, along] = [dist(a, d), dist(a, b)];
    return [
      {
        id: p.stairId,
        mark: m.stairTypes[stair.typeId]?.mark ?? '',
        element: NAME[p.under],
        storeyId: p.storeyId,
        status: stair.status,
        variant: stair.variant,
        materialId: p.materialId ?? '',
        concreteClass: '',
        size: [across, along, height].map((v) => Math.round(v)).join(' × '),
        concrete: (polygonsArea([{ outer: p.outline, holes: [] }]) * height) / 1e9,
        sides: (2 * (across + along) * height) / 1e6,
      },
    ];
  });
