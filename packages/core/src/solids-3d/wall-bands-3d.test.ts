// Hlášení uživatele 2026-11-29 / napojení stěn: 3D stěn po výškových pásech napojení – tělesa všech ukázek
// se postaví (polygon-clipping nesmí spadnout na téměř shodných souřadnicích pásů pod střechou).
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/global-id.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { allWalls } from '../wall/queries.ts';
import { wallSolids } from './solids.ts';

describe('hlášení uživatele 2026-11-29 / napojení stěn: 3D po výškových pásech', () => {
  it.each(['strechy-s3', 'strechy-typy-rez', 'strechy-pozednice', 'napojeni-sten'])(
    'hlášení uživatele 2026-11-29 / napojení stěn: %s – tělesa všech stěn bez chyby',
    (key) => {
      const s = SAMPLES.find((x) => x.key === key);
      if (!s) throw new Error(key);
      const m = buildSample(s, sequentialIds());
      for (const w of allWalls(m)) expect(() => wallSolids(m, w)).not.toThrow();
    },
  );
});
