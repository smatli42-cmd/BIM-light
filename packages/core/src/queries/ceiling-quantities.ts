// Dotaz na výměry podhledů (návrh podhledů P8): tytéž řádky jako výkaz podhledů, čísla v m², m a kusech.
import { wholeBoxes } from '../beam-box/quantities.ts';
import { solvedBoxes } from '../beam-box/solve.ts';
import { ceilingQuantities } from '../ceiling/quantities.ts';
import { solvedCeilings } from '../ceiling/solve.ts';
import { S } from '../commands/schema.ts';
import { roundDecimals } from '../schedule/fields.ts';
import { defineQuery } from './types.ts';

export const ceilingQuantitiesQuery = defineQuery<
  { storeyId?: string; ceilingId?: string; minOpeningArea?: number },
  unknown
>({
  name: 'ceiling.quantities',
  label: 'Výměry podhledů',
  description:
    'Výměry podhledů hlavního modelu pro rozpočet, stejné jako ve výkazu ceilings: kind (level = úroveň, tile = celé a řezané kazety, edge = čelo nebo kaslík s ' +
    'rozvinutou plochou a délkou, box = kaslík na trám (čela a dno), led = LED pásek, wall = napojení na stěny, fixture = zařízení, area, faces a pieces = ' +
    'součty), mark, text, level (výška), area (m²), length (m) a count (ks). Otvory do minOpeningArea (m², výchozí 2) se ' +
    'od plochy neodečítají.',
  group: 'Podhledy',
  params: S.object(
    {
      ...{ storeyId: S.id, ceilingId: S.id },
      minOpeningArea: S.number('otvory do této plochy (m²) se neodečítají', { minimum: 0 }),
    },
    [],
  ),
  run: (m, p) =>
    ceilingQuantities(
      m,
      solvedCeilings(m)
        .filter((s) => s.ceiling.variant.kind === 'main')
        .filter((s) => !p.storeyId || s.ceiling.storeyId === p.storeyId)
        .filter((s) => !p.ceilingId || s.ceiling.id === p.ceilingId),
      p.minOpeningArea,
      // Jeden podhled = bez kaslíků na trám, ty mu nepatří.
      p.ceilingId
        ? []
        : wholeBoxes(
            solvedBoxes(m)
              .filter((b) => b.box.variant.kind === 'main')
              .filter((b) => !p.storeyId || b.box.storeyId === p.storeyId),
          ),
    ).map((q) => ({
      ...q,
      ...(q.area !== undefined && { area: roundDecimals(q.area / 1e6, 2) }),
      ...(q.length !== undefined && { length: roundDecimals(q.length / 1000, 2) }),
    })),
});
