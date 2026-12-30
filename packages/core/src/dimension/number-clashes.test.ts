// Ustupování čísel nesmí zhoršit hotový výkres (nález 1-8): počítá se při kreslení, platí tedy i pro kóty, které
// uživatel v projektu už má. Dvě čísla, která se bez ustupování nekryjí, se nesmějí krýt ani s ním – v žádné ukázce,
// v žádném běžném měřítku a ani mezi různými řadami.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { numberClashes } from '../testing/number-clashes.ts';
import { drawDimension } from './draw.ts';
import { dimensionLookIn } from './look.ts';
import { dimensionFacts } from '../view/draw-view.ts';
import type { View } from '../view/types.ts';

/** Kóty podlaží pohledu; `spread: false` = čísla na místě, kde by stála bez ustupování. */
function clashes(m: Model, view: View, scale: number, spread: boolean): string[] {
  const dims = Object.values(m.dimensions).filter((d) => d.storeyId === view.storeyId);
  const model = spread
    ? m
    : { ...m, dimensions: Object.fromEntries(dims.map((d) => [d.id, { ...d, alignGroupId: null }])) };
  const primitives = Object.values(model.dimensions)
    .filter((d) => d.storeyId === view.storeyId)
    .flatMap((d) => drawDimension(model, d, scale, dimensionLookIn(m.display, view, dimensionFacts(d))));
  return numberClashes({ primitives }, scale);
}

describe('zkušební stavby 1-8: ustupování čísel nezhorší hotový výkres', () => {
  it('v žádné ukázce se nově nekryjí dvě čísla, která se bez ustupování nekryla', () => {
    const worse: string[] = [];
    let [before, after] = [0, 0];
    for (const s of SAMPLES) {
      const m = buildSample(s, sequentialIds());
      if (!Object.keys(m.dimensions).length) continue;
      for (const v of Object.values(m.views))
        for (const scale of new Set([v.scale, 50, 100, 200])) {
          const was = clashes(m, v, scale, false);
          const now = clashes(m, v, scale, true);
          before += was.length;
          after += now.length;
          worse.push(
            ...now.filter((c) => !was.includes(c)).map((c) => `${s.key} | ${v.name} | 1:${scale} | ${c}`),
          );
        }
    }
    expect(worse).toEqual([]);
    expect(after).toBeLessThan(before / 2);
  }, 180_000);
});
