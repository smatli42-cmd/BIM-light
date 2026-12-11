import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { ROOF_WINDOWS_SCENE } from '../samples/scenes-stresni-okna.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import { ringsOf } from '../section/pieces.ts';
import { sectionRoofWindows } from '../section/roof-windows.ts';
import type { Section } from '../section/types.ts';

const N = 'navrh-stresni-okna 3.3 / řez';

function scene() {
  const m = buildSample(ROOF_WINDOWS_SCENE, sequentialIds());
  const s = Object.values(m.sections).find((x) => x.name === 'Řez střešním oknem') as Section;
  const win = Object.values(m.slabOpenings).find((o) => o.roofPlace?.width === 1190);
  if (!s || !win) throw new Error('scéna');
  return { m, s, win };
}

describe(N, () => {
  it(`${N}: řez oknem 114/118 v rovině 45° – rám ve sklonu (rozsah u i z = 1180·sin 45° + 90·cos 45°)`, () => {
    const { m, s, win } = scene();
    const { cut } = sectionRoofWindows(m, s, effectiveFrame(m.sectionPresets, s));
    const mine = cut.find((c) => c.elementId === win.id);
    const pts = (mine?.pieces ?? []).flatMap((p) => ringsOf(p.shapes)).flat();
    expect(pts.length).toBeGreaterThan(0);
    const span = (k: 'x' | 'y') => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]));
    const expected = 1180 * Math.SQRT1_2 + 90 * Math.SQRT1_2;
    expect(span('x')).toBeCloseTo(expected, 0);
    expect(span('y')).toBeCloseTo(expected, 0);
  });

  it(`${N}: výkres řezu kreslí okno (primitiva s id okna)`, () => {
    const { m, s, win } = scene();
    const prims = drawSection(m, s.id).primitives.filter((p) => p.source.elementId === win.id);
    expect(prims.length).toBeGreaterThan(0);
  });
});
