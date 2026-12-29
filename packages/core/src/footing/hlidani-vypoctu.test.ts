// Doplněno podle schválných chyb (revize 29. 12. 2026): délka zkoseného a stupňovitého pasu se počítá z objemu
// a průřezu. Chyba v průřezu zkreslí délku ve výkazu základů a nehlídal ji žádný test.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { foundation } from './foundation.ts';
import { footingPartQuantities } from './quantities.ts';

const N = 'navrh-zaklady zkosený tvar';

/** Pas po čáře dlouhý 5 m, spodek −900, vršek −300, jedna betonová část s tvarem `patch`. */
function strip(patch: Record<string, unknown>) {
  const f = fixture();
  const [typeId = ''] = f.run('footingType.create', { from: 'strip-400', name: 'Zkouška' });
  const part = f.model.footingTypes[typeId]?.parts[0];
  const parts = [{ ...part, width: { fixed: 800 }, height: 'rest', ...patch }];
  f.run('footingType.update', { typeId, endExtension: 0, parts });
  f.run('footing.create', {
    ...{ storeyId: f.storeyId, typeId, bottom: -900, top: { at: 'level', offset: -300 } },
    path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } },
  });
  const s = foundation(f.model)[0];
  if (!s) throw new Error('pas nevznikl');
  return footingPartQuantities(s)[0];
}

describe(`${N}: výkaz délky a objemu`, () => {
  for (const [name, patch, volume] of [
    ['obdélník 800', { profile: 'rect' }, 0.8 * 0.6 * 5],
    // Svislá část 300 mm šířky 800, nad ní lichoběžník 800 → 400.
    ['zkosený 800 → 400', { profile: 'taper', topWidth: { fixed: 400 }, taperHeight: 300 }, 0.42 * 5],
    // Horní šířka od stěny 300: 300 + 2 × 20 = 340 je méně než nejmenší 400, 300 + 2 × 100 = 500 je víc.
    [
      'zkosený, horní šířka od stěny pod nejmenší 400',
      { profile: 'taper', topWidth: { from: 'host', min: 400, left: 20, right: 20 }, taperHeight: 300 },
      0.42 * 5,
    ],
    [
      'zkosený, horní šířka od stěny nad nejmenší 400',
      { profile: 'taper', topWidth: { from: 'host', min: 400, left: 100, right: 100 }, taperHeight: 300 },
      (0.8 * 0.3 + ((0.8 + 0.5) / 2) * 0.3) * 5,
    ],
  ] as const)
    it(`${N}: ${name} – délka 5 m a objem podle ručního výpočtu`, () => {
      const q = strip(patch);
      expect(q?.volume).toBeCloseTo(volume, 4);
      expect(q?.length).toBeCloseTo(5, 4);
      expect(q?.height).toBe(600);
    });
});
