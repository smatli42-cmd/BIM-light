// Skořepina a dutina přechodu (docs/STAV-tvary-3d.md K): těleso je duté zespodu nebo zezadu, stěna má všude zadanou
// tloušťku i kolem prohlubně, dutina je v řezu vidět.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  cutMesh,
  isClosedMesh,
  meshVolume,
  setSolidKernel,
  solidKernel,
  type TriMesh,
} from '../mesh/index.ts';
import { insideTest } from '../mesh/inside.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import type { CustomTemplateDef, LoftShape, PartDef, PartShape } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';
import { withoutSpikes } from './loft-shell.ts';

const K = 'STAV-tvary-3d K';
beforeAll(loadTestKernel);

const RECT = { roundRect: [400, 300, 40] };
const block: LoftShape = {
  ...{ kind: 'loft', axis: 'z' },
  sections: [
    { at: 0, contour: RECT },
    { at: 200, contour: RECT },
  ],
};
/** Mísa zužující se dolů s prohlubní – tvar umyvadla. */
const bowl: LoftShape = {
  ...{ kind: 'loft', axis: 'z', rimFillet: 5 },
  sections: [
    { at: 0, contour: { roundRect: [300, 220, 40] }, shift: [0, -40] },
    { at: 200, contour: { roundRect: [500, 400, 60] }, shift: [0, 0] },
  ],
  hollow: {
    bottomFillet: 30,
    sections: [
      { at: 200, contour: { roundRect: [440, 260, 50] }, shift: [0, 30] },
      { at: 80, contour: { roundRect: [240, 120, 40] }, shift: [0, -10] },
    ],
  },
};
const def = (shape: PartShape, more: Partial<PartDef> = {}): CustomTemplateDef => ({
  ...{ name: 'Zkouška', markPrefix: 'Z', params: [], roles: [{ key: 'body', label: 'Keramika' }] },
  parts: [{ id: 'a', name: 'A', role: 'body', shape, x: 300, y: 300, z: 0, ...more }],
});
function meshOf(d: CustomTemplateDef): TriMesh {
  const e = evaluateTemplate(d);
  expect(e.issues).toEqual([]);
  const m = e.solids[0]!.mesh!;
  expect(isClosedMesh(m)).toBe(true);
  return m;
}
const errors = (d: CustomTemplateDef) =>
  evaluateTemplate(d)
    .issues.map((i) => `${i.path}: ${i.message}`)
    .join('; ');
/** Počet obrysů (i otvorů) ve vodorovném řezu. */
const rings = (m: TriMesh, z: number) =>
  cutMesh(m, { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => z - p.z }).reduce(
    (n, q) => n + 1 + q.holes.length,
    0,
  );
/** Tloušťky hmoty, kterou projde vodorovná přímka y = 300 v daných výškách. */
function walls(m: TriMesh, zs: readonly number[]): number[] {
  const inside = insideTest(m);
  return zs.flatMap((z) => {
    const out: number[] = [];
    let run = 0;
    for (let x = -10; x < 700; x += 0.25) {
      if (inside(x, 300.37, z)) run += 0.25;
      else if (run) {
        out.push(run);
        run = 0;
      }
    }
    return out;
  });
}

describe(K, () => {
  it(`${K} 6: úklid zpětných úseků obrysu vždy skončí – i se shodnými body na hrotu a návratem delším než příjezd`, () => {
    const p = (x: number, y: number) => ({ x, y });
    const ring = [p(5, 0), p(10, 0), p(10, 0), p(0, 0), p(-5, 9), p(3, 9)];
    const out = withoutSpikes(ring);
    expect(out).toHaveLength(ring.length);
    expect(Math.max(...out.map((q) => q.x))).toBeLessThanOrEqual(5);
    expect(withoutSpikes([p(0, 0), p(10, 0), p(10, 5), p(0, 5)])).toEqual([
      p(0, 0),
      p(10, 0),
      p(10, 5),
      p(0, 5),
    ]);
  });

  it(`${K} 5: síť dutiny se nedostane ven ani bez knihovny a při chybě jiného dílu`, () => {
    const part = def({ ...block, shell: { wall: 10, open: 'base' } });
    const bad = { ...part.parts[0]!, id: 'b', x: 'nic' };
    const failed = evaluateTemplate({ ...part, parts: [...part.parts, bad] });
    expect(failed.issues).toHaveLength(1);
    const own = solidKernel();
    setSolidKernel(null);
    const waiting = evaluateTemplate(part);
    setSolidKernel(own);
    expect(waiting.notes).toHaveLength(1);
    for (const e of [failed, waiting]) expect(e.solids.some((s) => s.cavity)).toBe(false);
  });

  it(`${K} 1: kvádr otevřený zespodu – stěny a strop mají zadanou tloušťku`, () => {
    const area = (w: number, h: number, r: number) => w * h - (4 - Math.PI) * r * r;
    const m = meshOf(def({ ...block, shell: { wall: 10, open: 'base' } }));
    const expected = area(400, 300, 40) * 200 - area(380, 280, 30) * 190;
    expect(Math.abs(meshVolume(m) / expected - 1)).toBeLessThan(0.005);
    expect(rings(m, 1)).toBe(2);
    expect(rings(m, 195)).toBe(1);
    expect(walls(m, [50, 120]).every((w) => Math.abs(w - 10) <= 0.5)).toBe(true);
  });

  it(`${K} 2: otevřený zezadu – záda chybí, ostatní strany drží`, () => {
    const m = meshOf(def({ ...block, shell: { wall: 10, open: 'back' } }));
    const inside = insideTest(m);
    // Osa zad ve středu výšky je prázdná až k předku (y = 150…450).
    expect(inside(300.2, 151, 100)).toBe(false);
    expect(inside(300.2, 439, 100)).toBe(false);
    expect(inside(300.2, 445, 100)).toBe(true);
    expect(inside(300.2, 300, 5)).toBe(true);
    expect(inside(300.2, 300, 195)).toBe(true);
  });

  it(`${K} 3: mísa s prohlubní – šikmé stěny mají kolmou tloušťku, prohlubeň zůstane neporušená`, () => {
    const solid = meshOf(def(bowl));
    const m = meshOf(def({ ...bowl, shell: { wall: 8, open: 'base' } }));
    expect(meshVolume(m)).toBeLessThan(0.6 * meshVolume(solid));
    // Vnější stěna má sklon 63,4°, vodorovně tedy 8 / sin 63,4° = 8,9; stěna mísy 50,2° → 10,4.
    const [first] = walls(m, [100]);
    expect(first).toBeGreaterThan(8.5);
    expect(first).toBeLessThan(9.6);
    const inside = insideTest(m);
    expect(inside(300.2, 290, 76)).toBe(true);
    expect(inside(300.2, 290, 70)).toBe(false);
    expect(inside(300.2, 290, 84)).toBe(false);
  });

  it(`${K} 4: zrcadlená skořepina a odečtený otvor v jednom výpočtu`, () => {
    const d = def({ ...block, shell: { wall: 10, open: 'base' } }, { mirror: 'x', x: 210, y: 160 });
    const hole: PartDef = {
      ...{ id: 'o', name: 'Otvor', role: 'odečíst', shape: { kind: 'cylinder', axis: 'z' } },
      ...{ x: 180, y: 140, z: 150, dx: 40, dy: 40, dz: 100 },
    };
    const e = evaluateTemplate({ ...d, parts: [...d.parts, hole] });
    expect(e.issues).toEqual([]);
    expect(e.notes).toBeUndefined();
    const m = e.solids[0]!.mesh!;
    expect(rings(m, 195)).toBe(2);
    expect(e.solids.every((s) => !s.cavity)).toBe(true);
  });

  it(`${K} 6: hladké tělo WC s rovnými zády otevřené zezadu – dutá až ke dnu, řídce dělená rovná stěna`, () => {
    // Hladký přechod přejede ostrý roh zad „D“ o zlomek mm – obrys se před odsazením uklidí.
    const d = (w: number, h: number, straight: number) => ({ dShape: [w, h, straight, 1.9] });
    const wc: LoftShape = {
      ...{ kind: 'loft', axis: 'z', smooth: true, rimFillet: 4 },
      sections: [
        { at: 0, contour: d(320, 280, 20) },
        { at: 8, contour: d(328, 320, 30) },
        { at: 30, contour: d(332, 360, 45) },
        { at: 130, contour: d(344, 440, 130) },
        { at: 280, contour: d(356, 505, 290) },
        { at: 360, contour: d(362, 520, 330) },
      ],
    };
    const solid = meshOf(def(wc));
    const m = meshOf(def({ ...wc, shell: { wall: 10, open: 'back' } }));
    expect(meshVolume(m)).toBeLessThan(0.2 * meshVolume(solid));
    const inside = insideTest(m);
    for (const z of [20, 60, 180, 300]) expect(inside(300.2, 400, z), `výška ${z}`).toBe(false);
    expect(inside(300.2, 400, 5)).toBe(true);
    expect(m.triangles.length / 3).toBeLessThan(12_000);
    // Zezadu je otvor čistý od boku k boku: v rovině zad do něj nezasahuje klín keramiky.
    const back = Math.min(...m.points.map((p) => p.y));
    const rear = m.points.filter((p) => p.y < back + 0.05 && p.z > 25 && p.z < 340);
    const half = (p: { readonly x: number }) => Math.abs(p.x - 300);
    const side = (z: number) => Math.max(...rear.filter((p) => Math.abs(p.z - z) < 15).map(half));
    expect(Math.max(...rear.map((p) => side(p.z) - half(p)))).toBeLessThan(13);
  });

  it(`${K} 5: chyby s cestou – tloušťka, otevřená strana, skořepina se nevejde`, () => {
    const at = (shell: object) => errors(def({ ...block, shell } as unknown as PartShape));
    expect(at({ wall: 0, open: 'base' })).toMatch(/parts\[0\]\.shape\.shell\.wall: .*kladná/);
    expect(at({ wall: 5, open: 'top' })).toMatch(/shape\.shell\.open: otevřená strana je base/);
    const sideways = { ...block, axis: 'y', shell: { wall: 5, open: 'back' } } as LoftShape;
    expect(errors(def(sideways))).toMatch(/shape\.shell\.open: záda jdou otevřít jen u osy z/);
    expect(at({ wall: 190, open: 'base' })).toMatch(/shape\.shell: /);
    const params = [{ key: 'stěna', label: 'Stěna', unit: 'mm' as const, default: 8, min: 5, max: 12 }];
    const flex = { ...def({ ...bowl, shell: { wall: 'stěna', open: 'base' } }), params };
    expect(flexTemplate(flex).ok).toBe(true);
  });
});
