// Díl testu z roof-3d-sample.test.ts: ukázky se střechou mají vrstvu Střechy ve 3D zapnutou.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { allRoofs } from '../roof/queries.ts';
import { samplePart } from '../testing/sample-part.ts';
import { layerState } from '../view/effective.ts';
import { buildSample, findSample, SAMPLES } from './index.ts';

const PART = 1;
const ROOF_PARTS = 2;
const HIDDEN_ON_PURPOSE = new Set(['krov-skryti']);

const build = (key: string) => {
  const s = findSample(key);
  if (!s) throw new Error(`Chybí ukázka ${key}`);
  return buildSample(s, sequentialIds());
};

describe('hlášení uživatele 2026-11-28: střechy ve 3D a pozednice na koruně zdi v ukázkách', () => {
  it.each(samplePart(SAMPLES, PART, ROOF_PARTS).map((s) => s.key))(
    '%s: se střechou má ve všech 3D pohledech zapnutou vrstvu Střechy (kromě krov-skryti)',
    (key) => {
      const m = build(key);
      if (!allRoofs(m).length) return;
      const layer = Object.values(m.display.layers).find((l) => l.name === 'Střechy');
      if (!layer) throw new Error(`${key}: chybí vrstva Střechy`);
      const visible = Object.values(m.views3d).every((v) => layerState(m.display, v, layer.id).visible);
      expect(visible).toBe(!HIDDEN_ON_PURPOSE.has(key));
    },
    // Ukázkové domy se při souběžných bězích staví přes 20 s (stejně jako samples-draw-<k>.test.ts).
    60_000,
  );
});
