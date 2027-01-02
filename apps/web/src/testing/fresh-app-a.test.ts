// Dvojice fresh-app-a / fresh-app-b: každý soubor změní stav modulu rozhraní a čeká, že ho druhý soubor neuvidí.
import { expect, it } from 'vitest';
import { capRatio, FALLBACK_CAP_RATIO } from '../render/drawing-font.ts';

it('postup-ci-prepinace 4 / načítání testů: stav rozhraní z jiného souboru se nepřenese (a)', () => {
  const ctx = (a?: number) => ({ font: '', measureText: () => ({ actualBoundingBoxAscent: a }) });
  expect(capRatio(ctx(61))).toBeCloseTo(0.61);
  expect(capRatio(ctx(undefined), true)).toBe(FALLBACK_CAP_RATIO);
});
