// Zkušební stavby 8 (docs/revize/2026-12-29-zkusebni-stavby.md): pozdní změny v hotovém domě.
import { workingViewOf } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { longModel } from '../testing/long-model.ts';
import { checkModel, integrityText } from './check-issues.ts';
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

describe('zkušební stavby 8-3: kontrola celého modelu nemlčí o varováních na podlaží', () => {
  it('skříň ve zdi: místo „Model je v pořádku“ řekne, na kterém podlaží varování je', () => {
    const s = new Session();
    expect(integrityText(checkModel(s))).toBe('Model je v pořádku.');
    const { storeyId } = s;
    const p = (x: number, y: number) => ({ x, y });
    const typeId = Object.keys(s.model.wallTypes)[0] as string;
    s.run('wall.create', {
      storeyId,
      typeId,
      path: { kind: 'line', start: p(-2000, 400), end: p(3000, 400) },
    });
    s.run('cabinet.create', { storeyId, point: p(0, 0), width: 1000, height: 800, depth: 600 });
    const name = s.model.storeys[storeyId]?.name;
    expect(integrityText(checkModel(s))).toContain(`Varování jsou na podlaží ${name} (1)`);
  });
});
