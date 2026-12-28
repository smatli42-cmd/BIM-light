// Díl testu vykreslení všech ukázek (testing/draw-all.ts, revize 45-1).
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { drawAll, drawPart } from '../testing/draw-all.ts';
import { buildSample } from './index.ts';

const PART = 1;

describe('revize 45-1: každá ukázka se vykreslí (půdorysy, řezy, pohledy)', () => {
  for (const s of drawPart(PART))
    it(
      `revize 45-1: ukázka „${s.key}“ se vykreslí bez chyby a bez vynechaných prvků`,
      () => {
        const r = drawAll(buildSample(s, sequentialIds()));
        expect(r.drawn).toBeGreaterThan(0);
        expect(r.problems).toEqual([]);
      },
      // Ukázkové domy: stavba ~2,5 s + kresba 7 půdorysů a 13 řezů / pohledů ~1,9 s (bez zátěže 4,4 s); při
      // souběžných bězích přes 20 s – vlastní limit, ať nepadá pod zátěží. Dům staví i ukázky jiných názvů
      // (export-pdf, 3d-na-vykrese), proto platí pro všechny.
      60_000,
    );
});
