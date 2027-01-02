// Šedý řez ve všech ukázkách (noční zkouška výstupů 2. 1. 2027): v sadě bez vrstev a šraf neleží žádná čára, ani kratší
// než 5 mm, uvnitř souvislé plochy stejné výplně. Záměrné výjimky (podlaha, trám, etapy) zná `strayLines`.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { strayLines, toneDrawing } from '../testing/one-tone-fixture.ts';

const P = 'zkouška výstupů 2027-01-02 / šedý řez v ukázkách';
const PARTS = 4;

describe(P, () => {
  it.each(Array.from({ length: PARTS }, (_, i) => i))(
    `${P}: čára uvnitř šedé plochy není v žádné ukázce (část %i)`,
    (part) => {
      const bad: string[] = [];
      let cut = 0;
      SAMPLES.filter((_, i) => i % PARTS === part).forEach((sample) => {
        const m = buildSample(sample, sequentialIds());
        for (const s of Object.values(m.sections).filter((x) => x.kind === 'section')) {
          const d = toneDrawing(m, s.id, 'Studie');
          if (d.fills.length) cut++;
          bad.push(...strayLines(m, d).map((l) => `${sample.key} / ${s.name}: ${l}`));
        }
      });
      expect(bad).toEqual([]);
      expect(cut).toBeGreaterThan(10);
    },
    300000,
  );
});
