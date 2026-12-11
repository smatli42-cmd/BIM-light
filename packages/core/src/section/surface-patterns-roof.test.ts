import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { ELECTRO_STYLE } from '../electro/display.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { POVRCHOVE_SRAFY_SCENE } from '../samples/scenes-povrchove-srafy.ts';
import { drawSection } from './draw.ts';

type Line = Extract<Primitive, { kind: 'line' }>;
const model = buildSample(POVRCHOVE_SRAFY_SCENE, sequentialIds());
const roofId = Object.values(model.elements).find((e) => e.category === 'roof')?.id;
const roofLines = (mark: string) => {
  const s = Object.values(model.sections).find((x) => x.kind === 'elevation' && x.mark === mark);
  return drawSection(model, s?.id ?? '').primitives.filter(
    (p): p is Line =>
      p.kind === 'line' && p.source.role === 'povrchová šrafa' && p.source.elementId === roofId,
  );
};

describe('navrh-povrchove-srafy 6 (P2): krytina na rovině střechy v pohledu', () => {
  it('pohled na okap: řady tašek 330 mm po spádu 35° jsou ve výkresu po 330 · sin 35°, rovnoběžně s okapem', () => {
    const lines = roofLines('1');
    const rows = lines.filter((l) => Math.abs((l.points[0]?.y ?? 0) - (l.points[1]?.y ?? 1)) < 1e-6);
    const ys = [...new Set(rows.map((l) => Math.round((l.points[0]?.y ?? 0) * 10) / 10))].sort(
      (a, b) => a - b,
    );
    expect(ys.length).toBeGreaterThan(5);
    const step = 330 * Math.sin((35 * Math.PI) / 180);
    expect(ys.slice(1).every((y, i) => Math.abs(y - (ys[i] as number) - step) < 0.2)).toBe(true);
  });

  it('štítový pohled: rovina střechy je z boku a vzor nemá; Elektro má položku krytiny vypnutou', () => {
    expect(roofLines('1').length).toBeGreaterThan(0);
    expect(roofLines('2')).toEqual([]);
    expect(ELECTRO_STYLE.items?.['roof.surfacePattern']?.visible).toBe(false);
  });
});
