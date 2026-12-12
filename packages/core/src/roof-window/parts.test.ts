// Díly střešního okna podle skutečnosti a montáž (pokyn uživatele 2026-12-12, Rozhodl Code 49).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { ROOF_WINDOWS_SCENE } from '../samples/scenes-stresni-okna.ts';
import { ROOF_RECESS, ROOF_SEAT, roofWindowFrame } from './frame.ts';
import { COVER_HEIGHT, DEFAULT_FLASHING_WIDTH } from './parts.ts';
import { roofWindowPrisms, roofWindowSolids } from './solids.ts';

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

  it(`${N} (připomínka uživatele 2026-12-12 „prvky nejsou uzavřené“): rám, křídlo, sklo, profily, lemování i obložení jsou uzavřená tělesa s plochami ven`, () => {
    const { ed, win } = scene();
    for (const p of roofWindowSolids(ed.model, win())) {
      const m = p.mesh;
      const pt = (i: number) => [m[i], m[i + 1], m[i + 2]] as [number, number, number];
      const key = (a: number[], b: number[]) => [...a, ...b].map((v) => v.toFixed(2)).join(',');
      const count = new Map<string, number>();
      const edges: [number[], number[]][] = [];
      let vol = 0;
      for (let i = 0; i + 8 < m.length; i += 9) {
        const [a, b, c] = [pt(i), pt(i + 3), pt(i + 6)];
        for (const [x, y] of [
          [a, b],
          [b, c],
          [c, a],
        ]) {
          edges.push([x as number[], y as number[]]);
          count.set(
            key(x as number[], y as number[]),
            (count.get(key(x as number[], y as number[])) ?? 0) + 1,
          );
        }
        vol +=
          (a[0] * (b[1] * c[2] - b[2] * c[1]) -
            a[1] * (b[0] * c[2] - b[2] * c[0]) +
            a[2] * (b[0] * c[1] - b[1] * c[0])) /
          6;
      }
      const open = edges.filter(([x, y]) => count.get(key(x, y)) !== 1 || count.get(key(y, x)) !== 1);
      expect({ role: p.role, open: open.length }).toEqual({ role: p.role, open: 0 });
      expect(vol).toBeGreaterThan(0);
    }
  });

  it(`${N} (připomínka uživatele 2026-12-12 „moc široký okraj, pod krytinou je schovaný – stačí 50 mm“): viditelné lemování nad krytinou 50 mm kolem rámu, šíře je volba typu`, () => {
    const { ed, win } = scene();
    const ext = () => {
      const r = roofWindowPrisms(ed.model, win())!;
      const pts = r.prisms.filter((p) => p.role === 'sill').flatMap((p) => p.outer);
      const xs = pts.map((q) => q.x);
      const zs = pts.map((q) => q.y);
      const [W, H] = [r.body.width, r.body.height];
      return [-Math.min(...xs), Math.max(...xs) - W, -Math.min(...zs), Math.max(...zs) - H];
    };
    expect(DEFAULT_FLASHING_WIDTH).toBe(50);
    for (const d of ext()) expect(d).toBeCloseTo(50, 6);
    expect(
      ed.execute('windowType.update', { typeId: win().fill?.typeId, roof: { flashingWidth: 80 } }).ok,
    ).toBe(true);
    for (const d of ext()) expect(d).toBeCloseTo(80, 6);
  });
});
