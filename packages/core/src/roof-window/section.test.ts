import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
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

  it(`${N}: pohled na jižní rovinu zvenku – značky otevírání u oken v rovině, výlez vzadu ne`, () => {
    const { m } = scene();
    const styleId = Object.values(m.display.styles).find((x) => x.name === 'Projekt')?.id;
    const ids0 = new Set(Object.keys(m.sections));
    const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9) });
    const r = ed.execute('section.create', {
      start: { x: -1000, y: -3000 },
      end: { x: 11000, y: -3000 },
      styleId,
    });
    expect(r.ok).toBe(true);
    const id = Object.keys(ed.model.sections).find((k) => !ids0.has(k)) as string;
    const prims = drawSection(ed.model, id).primitives.filter((p) => p.source.role === 'otvírání');
    const ids = new Set(prims.map((p) => p.source.elementId));
    const south = Object.values(m.slabOpenings).filter((o) => o.roofPlace?.edge === 0);
    expect(south.length).toBe(3);
    for (const o of south) expect(ids.has(o.id)).toBe(true);
    expect(ids.size).toBe(3);
  });

  it(`${N}: výkres řezu kreslí okno (primitiva s id okna)`, () => {
    const { m, s, win } = scene();
    const prims = drawSection(m, s.id).primitives.filter((p) => p.source.elementId === win.id);
    expect(prims.length).toBeGreaterThan(0);
  });
});
