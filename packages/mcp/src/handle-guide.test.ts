// Pokyny pro AI – vlastní madlo (docs/STAV-p2b.md KOV, pokyn uživatele 2026-12-19).
import { describe, expect, it } from 'vitest';
import { HANDLE_GUIDE, INSTRUCTIONS } from './instructions.ts';

const P = 'STAV-p2b / KOV';

describe(`${P}: pokyny pro AI`, () => {
  it(`${P} 7: odstavec Vlastní madlo – uložení front, postup a dávka`, () => {
    expect(INSTRUCTIONS).toContain(HANDLE_GUIDE);
    expect(HANDLE_GUIDE).toMatch(/mounts \["front"\].*"hardware"/s);
    expect(HANDLE_GUIDE).toMatch(
      /ai_batch begin.*itemTemplate\.create.*cabinet\.setSpace.*handle.*template.*cabinet\.setHandle.*commit/s,
    );
  });
});
