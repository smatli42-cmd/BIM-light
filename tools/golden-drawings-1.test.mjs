// Díl zlatých snímků (golden-drawings.mjs).
import { describe, it } from 'vitest';
import { checkGolden, goldenPart, SLOW } from './golden-drawings.mjs';

const PART = 1;

describe('návrh nastavení zobrazení 5 / hlídač 5: zlaté snímky kresby ukázek', () => {
  for (const s of goldenPart(PART))
    it(`zlaté snímky: ukázka „${s.key}“ se kreslí stejně jako uložený otisk`, () => checkGolden(s), SLOW);
});
