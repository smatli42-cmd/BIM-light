// Dotaz pro AI: spád ploché střechy (plocha-strecha P1).
import { S } from '../commands/schema.ts';
import { slabOf } from '../commands/slab/shared.ts';
import { drainageReport } from '../flat-roof/report.ts';
import { defineQuery } from './types.ts';

export const slabDrainage = defineQuery<{ slabId: string }, unknown>({
  name: 'slab.drainage',
  label: 'Spád střechy',
  description:
    'Spád desky ploché střechy: nastavení (mode, slope %, minThickness), vpusti, hřbety a úžlabí (úsečky), ' +
    'šipky spádu, horní líc v nejnižším a nejvyšším bodě (mm nad ±0), nejmenší a největší tloušťka spádové ' +
    'vrstvy a její objem (m³); problem = proč spád není (bez funkce Střecha, bez spádové vrstvy, bez vpusti).',
  group: 'Plochá střecha',
  params: S.object({ slabId: S.id }, ['slabId']),
  run: (m, p) => drainageReport(m, slabOf(m, p.slabId)),
});
