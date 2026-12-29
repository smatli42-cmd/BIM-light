// Zkušební stavby 8 (docs/revize/2026-12-29-zkusebni-stavby.md): pozdní změny v hotovém domě.
import { workingViewOf } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { longModel } from '../testing/long-model.ts';
import { Session } from './session.ts';
import { currentSet, openStorey, switchSet } from './sets.ts';

describe('zkušební stavby 8-1: sada platí pro pracovní okna všech podlaží', () => {
  it('podlaží, které při přepnutí nebylo otevřené, se otevře ve zvolené sadě, ne ve staré', () => {
    const s = new Session(longModel());
    const storeys = Object.keys(s.model.storeys);
    for (const id of storeys) openStorey(s, id);
    const first = storeys[0] as string;
    openStorey(s, first);
    const old = currentSet(s);
    const next = Object.keys(s.model.display.styles).find((id) => id !== old) as string;
    switchSet(s, next);
    for (const id of storeys) {
      openStorey(s, id);
      expect(s.view.styleId).toBe(next);
      expect(currentSet(s)).toBe(workingViewOf(s.model, id)?.styleId);
    }
  });
});
