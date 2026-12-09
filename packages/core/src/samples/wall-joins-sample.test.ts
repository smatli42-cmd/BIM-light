// Hlídač (hlášení uživatele 2026-12-09, příčka se neposunula se stěnou): ukázka nesmí mít volný konec stěny,
// který leží na jiné stěně – bez uloženého napojení (základ 24) za ní stěna nejde.
import { describe, expect, it } from 'vitest';
import { endPoint } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { connectionAt, inwardDir, isFreeEnd } from '../wall/auto-connect.ts';
import { allWalls } from '../wall/queries.ts';
import { buildSample, SAMPLES } from './index.ts';

/** Starší scény s nenapojeným koncem (fronta DS2-3); nové sem nepřidávat. */
const KNOWN = ['desky-kresleni', 'mistnost-odkaz', 'vikyr'];

const unjoined = (key: string) => {
  const m = buildSample(
    SAMPLES.find((s) => s.key === key)!,
    sequentialIds(),
  );
  return allWalls(m).flatMap((w) =>
    (['start', 'end'] as const).filter((end) => {
      if (w.outline || !isFreeEnd(m, w.id, end)) return false;
      const p = endPoint(w.path, end);
      return !!connectionAt(m, w.storeyId, p, [w.id], inwardDir(w.path, end), w.status);
    }),
  );
};

describe('základ 24 / ukázky mají stěny napojené', () => {
  it('základ 24: žádná ukázka kromě známých nemá konec stěny na jiné stěně bez napojení', () => {
    const bad = SAMPLES.map((s) => s.key).filter((key) => !KNOWN.includes(key) && unjoined(key).length);
    expect(bad).toEqual([]);
  }, 120000);
});
