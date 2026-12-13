// Výřez libovolného tvaru a úprava výřezu (STAV-nabytek E4e náhled 3, připomínka uživatele 2026-12-13 / 1, 2).
import { describe, expect, it } from 'vitest';
import { cabinetSolids } from '../cabinet/solids.ts';
import { convexVolume as solidVolume } from '../beam/vec3.ts';
import { CABINET_PARTS_SOURCE } from '../schedule/source-cabinets.ts';
import { DEFAULT_FILTER, type ScheduleDef } from '../schedule/types.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { worktopSolids } from '../worktop/solids.ts';
import { drawView } from '../view/draw-view.ts';

const N = 'STAV-nabytek E4e náhled 3';
const BASE = { width: 600, height: 870, depth: 560, plinth: 100 };

function kitchen(): { f: Fixture; cab: string; wt: string } {
  const f = fixture();
  const [cab] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
  const wt = f.run('worktop.create', { cabinetIds: [cab] })[0]!;
  return { f, cab: cab!, wt };
}
const volume = (f: Fixture, wt: string) =>
  worktopSolids(f.model, f.model.worktops[wt]!).reduce((s, x) => s + solidVolume(x.faces), 0);
const tri = (x: number, y: number) => [
  { x, y },
  { x: x + 300, y },
  { x: x + 150, y: y + 200 },
];
function polyline(f: Fixture, pts: { x: number; y: number }[]): string {
  return f.run('draft.create', {
    storeyId: f.storeyId,
    shape: { kind: 'polyline', path: { points: pts, bulges: pts.map(() => 0), closed: true } },
  })[0]!;
}

describe(`${N}: výřez libovolného tvaru`, () => {
  it(`${N} 2: tvar z 2D kresby nad deskou – výřez v desce, objem o plochu tvaru menší`, () => {
    const { f, wt } = kitchen();
    const v0 = volume(f, wt);
    const shape = polyline(f, tri(150, 150));
    const [id] = f.run('cutout.addShape', { worktopId: wt, shapeId: shape });
    const c = f.model.worktops[wt]!.cutouts!.find((x) => x.id === id)!;
    expect(c).toMatchObject({ shape: 'polygon', width: 300, depth: 200 });
    expect(v0 - volume(f, wt)).toBeCloseTo(30000 * 38, -3);
  });

  it(`${N} 2: body (AI) do vodorovného dílce; svislý dílec tvar z půdorysu odmítne`, () => {
    const { f, cab } = kitchen();
    const c0 = f.model.cabinets[cab]!;
    const bottom = c0.boards.find((b) => b.gen === 'bottom')!;
    const back = c0.boards.find((b) => b.role === 'back')!;
    f.run('cutout.addShape', { cabinetId: cab, boardId: bottom.id, points: tri(100, 100) });
    const solids = cabinetSolids(f.model, f.model.cabinets[cab]!).filter((x) => x.boardId === bottom.id);
    const vol = solids.reduce((s, x) => s + solidVolume(x.faces), 0);
    expect(bottom.length * bottom.width * bottom.thickness - vol).toBeCloseTo(30000 * bottom.thickness, -3);
    const shape = polyline(f, tri(150, 150));
    const r = f.editor.execute('cutout.addShape', { cabinetId: cab, boardId: back.id, shapeId: shape });
    expect(r.ok ? '' : r.error.message).toMatch(/jen do vodorovného dílce/);
    const def = { source: 'cabinet-parts', fields: [], filter: DEFAULT_FILTER } as unknown as ScheduleDef;
    const legend = CABINET_PARTS_SOURCE.rows(f.model, def).map((r) => String(r['legend']));
    expect(legend.some((l) => l.includes('výřez tvaru 300 × 200'))).toBe(true);
  });

  it(`${N} 2: otevřený tvar a tvar mimo desku příkaz odmítne`, () => {
    const { f, wt } = kitchen();
    const line = f.run('draft.create', {
      storeyId: f.storeyId,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 300, y: 0 } },
    })[0]!;
    expect(f.editor.execute('cutout.addShape', { worktopId: wt, shapeId: line }).ok).toBe(false);
    const far = polyline(f, tri(5000, 5000));
    const r = f.editor.execute('cutout.addShape', { worktopId: wt, shapeId: far });
    expect(r.ok ? '' : r.error.message).toMatch(/mimo pracovní desku/);
  });
});

describe(`${N}: úprava výřezu`, () => {
  it(`${N} 1: cutout.update – rozměr, zaoblení, kruh; tvar jen posun; výřez předmětu ne`, () => {
    const { f, wt } = kitchen();
    const [v] = f.run('cutout.add', { worktopId: wt, x: 300, y: 290, width: 400, depth: 300 });
    f.run('cutout.update', { worktopId: wt, cutoutId: v, width: 450, radius: 20, x: 310 });
    expect(f.model.worktops[wt]!.cutouts![0]).toMatchObject({ x: 310, width: 450, depth: 300, radius: 20 });
    f.run('cutout.update', { worktopId: wt, cutoutId: v, shape: 'circle', width: 60 });
    expect(f.model.worktops[wt]!.cutouts![0]).toMatchObject({
      shape: 'circle',
      width: 60,
      depth: 60,
      radius: 0,
    });
    const [p] = f.run('cutout.addShape', { worktopId: wt, points: tri(100, 100) });
    const bad = f.editor.execute('cutout.update', { worktopId: wt, cutoutId: p, width: 500 });
    expect(bad.ok ? '' : bad.error.message).toMatch(/mění v 2D kresbě/);
    f.run('cutout.update', { worktopId: wt, cutoutId: p, x: 260 });
    expect(f.model.worktops[wt]!.cutouts!.find((x) => x.id === p)!.x).toBe(260);
    f.run('item.place', { template: 'sink', storeyId: f.storeyId, point: { x: 300, y: 540 } });
    const own = f.model.worktops[wt]!.cutouts!.find((x) => x.source)!;
    expect(f.editor.execute('cutout.update', { worktopId: wt, cutoutId: own.id, x: 200 }).ok).toBe(false);
  });

  it(`${N} 2: tvar bez bodů (poškozený soubor) se vynechá – 3D a půdorys nespadnou`, () => {
    const { f, wt } = kitchen();
    const v0 = volume(f, wt);
    const w = f.model.worktops[wt]!;
    const bad = {
      id: 'v1',
      shape: 'polygon',
      x: 300,
      y: 290,
      width: 100,
      depth: 100,
      radius: 0,
      angle: 0,
    } as const;
    const m = { ...f.model, worktops: { [wt]: { ...w, cutouts: [bad] } } };
    const vol = worktopSolids(m, m.worktops[wt]!).reduce((sum, x) => sum + solidVolume(x.faces), 0);
    expect(vol).toBeCloseTo(v0, 0);
    expect(() => drawView(m, f.viewId)).not.toThrow();
  });
});
