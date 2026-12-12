// Díly střešního okna podle skutečnosti a montáž (pokyn uživatele 2026-12-12, Rozhodl Code 49).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { ROOF_WINDOWS_SCENE } from '../samples/scenes-stresni-okna.ts';
import { ROOF_RECESS, ROOF_SEAT, roofWindowFrame } from './frame.ts';
import { COVER_HEIGHT } from './parts.ts';
import { roofWindowSolids } from './solids.ts';

const N = 'STAV-okna-dvere RC 49 / díly a montáž';

function scene() {
  const m = buildSample(ROOF_WINDOWS_SCENE, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9) });
  const win = () => Object.values(ed.model.slabOpenings).find((o) => o.roofPlace?.width === 1190)!;
  return { ed, win };
}

describe(N, () => {
  it(`${N}: standardní montáž – rám 49 mm pod horním lícem latí, horní líc rámu i krycí profily nad krytinou`, () => {
    const { ed, win } = scene();
    const f = roofWindowFrame(ed.model, win())!;
    const battens = f.offsets.at(-2)!;
    const tiles = f.offsets.at(-1)!;
    expect(f.w0).toBeCloseTo(battens - ROOF_SEAT, 6);
    expect(f.wTop).toBeGreaterThan(tiles);
    expect(f.wTop + COVER_HEIGHT - tiles).toBeGreaterThan(20);
  });

  it(`${N}: zapuštěná montáž (volba typu) posune rám o 40 mm níž`, () => {
    const { ed, win } = scene();
    const before = roofWindowFrame(ed.model, win())!.w0;
    const r = ed.execute('windowType.update', { typeId: win().fill?.typeId, roof: { mount: 'recessed' } });
    expect(r.ok).toBe(true);
    expect(before - roofWindowFrame(ed.model, win())!.w0).toBeCloseTo(ROOF_RECESS, 6);
    expect(ROOF_RECESS).toBe(40);
  });

  it(`${N}: všechny základní díly – rám, křídlo, sklo, krycí profily, lemování, obložení`, () => {
    const { ed, win } = scene();
    const roles = new Set(roofWindowSolids(ed.model, win()).map((p) => p.role));
    for (const r of ['frame', 'sash', 'glass', 'cover', 'sill', 'lining'])
      expect(roles.has(r as never)).toBe(true);
  });
});
