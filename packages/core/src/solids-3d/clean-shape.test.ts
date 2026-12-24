// Dům natočený o obecný úhel měl ve 3D čáry navíc (docs/revize/2026-12-24-data-ai.md RD-104): po odečtení
// stropu od stěny zbyla tříska o šířce setin mm, která se kreslila jako obrys.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { cleanRing } from '../covering/clean-ring.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems } from '../rules/items.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { cleanShape } from './clean-shape.ts';
import { SolidScene } from './scene-solids.ts';
import { shapeArea } from './slice.ts';

function turned(m: Model, angleDeg: number): Model {
  const sel: Record<string, string[]> = {};
  for (const it of allItems(m)) {
    const key = CROSS_RULES[it.kind]?.selectionKey;
    if (key) (sel[key] ??= []).push(it.id);
  }
  const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const r = e.execute('selection.transform', { ...sel, rotate: { center: vec(0, 0), angleDeg } });
  if (!r.ok) throw new Error(r.error.message);
  return e.model;
}

describe('revize 2026-12-24 RD-104: třísky po výpočtu ve 3D', () => {
  it.each(['deska-sleduje-steny', 'zaklady', 'schodiste-atyp'])(
    'RD-104: %s natočený o 30° má stejné výškové pásy těles jako rovný',
    (key) => {
      const m = buildSample(
        SAMPLES.find((s) => s.key === key)!,
        sequentialIds(),
      );
      const bands = (x: Model) =>
        new SolidScene()
          .solids(x, Object.values(x.views)[0]!)
          .flatMap((s) =>
            s.slabs.map((b) => `${s.elementId} ${s.materialId} ${b.z0}–${b.z1}: ${b.shape.length}`),
          )
          .sort();
      expect(bands(turned(m, 30))).toEqual(bands(m));
    },
  );

  it('RD-104: tříska a osten zmizí, tenká fólie a čistý obrys zůstanou beze změny', () => {
    const square = [vec(0, 0), vec(1000, 0), vec(1000, 1000), vec(0, 1000)];
    expect(cleanRing(square)).toBe(square);
    const foil = [vec(0, 0), vec(4000, 0), vec(4000, 0.2), vec(0, 0.2)];
    expect(cleanRing(foil)).toBe(foil);
    expect(cleanRing([vec(0, 0), vec(4000, 0), vec(4000, 0.05), vec(0, 0.05)])).toBeNull();
    const spiked = [vec(0, 0), vec(1000, 0), vec(1000, 1700), vec(1000.01, 1000), vec(0, 1000)];
    expect(cleanRing(spiked)).toHaveLength(4);
  });

  it('RD-104: z půdorysu pásu zmizí jen tříska', () => {
    const ring = (x0: number, x1: number): [number, number][] => [
      [x0, 0],
      [x1, 0],
      [x1, 1000],
      [x0, 1000],
      [x0, 0],
    ];
    const shape = cleanShape([[ring(0, 1000)], [ring(2000, 2000.05)]]);
    expect(shape).toEqual([[ring(0, 1000)]]);
    expect(shapeArea(shape)).toBe(1_000_000);
  });
});
