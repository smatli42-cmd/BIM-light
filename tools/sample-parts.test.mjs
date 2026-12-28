// revize 45-1 / hlídač 5: testy přes všechny ukázky jsou rozdělené do více souborů (packages/core/src/testing/
// sample-part.ts). Tady se hlídá, že žádný díl nechybí ani nepřebývá, takže součet dílů = všechny ukázky.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../packages/core/src/index.ts';
import { samplePart } from '../packages/core/src/testing/sample-part.ts';

const SAMPLES_DIR = 'packages/core/src/samples/';
const count = (file, name) =>
  Number(new RegExp(`const ${name} = (\\d+);`).exec(readFileSync(file, 'utf8'))?.[1]);

const GROUPS = [
  ['tools/', 'golden-drawings', 'mjs', () => count('tools/golden-drawings.mjs', 'PARTS')],
  [SAMPLES_DIR, 'samples-draw', 'ts', () => count('packages/core/src/testing/draw-all.ts', 'DRAW_PARTS')],
  [SAMPLES_DIR, 'roof-3d-sample', 'ts', () => count(`${SAMPLES_DIR}roof-3d-sample-1.test.ts`, 'ROOF_PARTS')],
];

describe('revize 45-1 / hlídač 5: díly testů přes ukázky', () => {
  it.each(GROUPS)(
    '%s%s: soubory dílů jsou právě 1 až počet a každý bere svůj díl',
    (dir, base, ext, total) => {
      const parts = total();
      const file = new RegExp(`^${base}-(\\d+)\\.test\\.${ext}$`);
      const found = readdirSync(dir).flatMap((f) => {
        const m = file.exec(f);
        return m ? [{ file: f, number: Number(m[1]) }] : [];
      });
      const numbers = found.map((f) => f.number).sort((a, b) => a - b);
      expect(numbers).toEqual(Array.from({ length: parts }, (_, i) => i + 1));
      for (const f of found) expect(count(dir + f.file, 'PART'), f.file).toBe(f.number);
      const covered = numbers.flatMap((k) => samplePart(SAMPLES, k, parts)).map((s) => s.key);
      expect(covered.sort()).toEqual(SAMPLES.map((s) => s.key).sort());
    },
  );
});
