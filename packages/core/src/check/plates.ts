// Kontrola modelu: pozednice a zeď pod ní (docs/navrh-podkrovi-detaily.md 1). Mimo nosnou vrstvu pod ní zdivo nekončí
// rovně; při dvou různých výškách nad jednou zdí platí nižší.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWalls } from '../wall/queries.ts';
import { platesOver, type SeatPlate } from '../wall-roof/plate-zone.ts';
import type { CheckIssue } from './walls.ts';

/** Menší rozdíl výšek pozednic (mm) je nepřesnost kresby. */
const LEVEL = 5;

const place = (p: SeatPlate) => {
  const n = p.polygon.length;
  return p.polygon.reduce((s, q) => ({ x: s.x + q.x / n, y: s.y + q.y / n }), { x: 0, y: 0 });
};

export function checkPlates(m: Model, storeyId?: Id): CheckIssue[] {
  const walls = allWalls(m).filter(
    (w) => w.roofAttach && w.plateDetail?.core !== 'slope' && (!storeyId || w.storeyId === storeyId),
  );
  return walls.flatMap((w): CheckIssue[] => {
    const { core, beside } = platesOver(m, w);
    const outside = core.length ? [] : beside;
    const zs = core.map((p) => p.z);
    const [low, high] = [Math.min(...zs), Math.max(...zs)];
    return [
      ...outside.map((p) => ({
        kind: 'plateOutsideCore' as const,
        wallIds: [w.id, p.id],
        at: place(p),
        message: 'Pozednice leží mimo nosnou vrstvu zdi, zdivo pod ní nekončí rovně. Posuň ji nad zdivo.',
      })),
      ...(core[0] && high - low > LEVEL
        ? [
            {
              kind: 'plateHeights' as const,
              wallIds: [w.id, ...core.map((p) => p.id)],
              at: place(core[0]),
              message: `Nad jednou zdí jsou pozednice v různé výšce (spodek ${Math.round(low)} a ${Math.round(high)}). Zdivo končí pod nižší z nich.`,
            },
          ]
        : []),
    ];
  });
}
