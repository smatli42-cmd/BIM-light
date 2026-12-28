// Šikmina skříně (připomínka uživatele 2026-12-11): zaklopení šikmým dílcem, odsazení od střechy, ruční
// šikmina se zámkem (základ 16) – zamknutí vezme současnou šikminu ze střechy, odemknutí ji vrátí ke střeše.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetFrame } from './frame.ts';
import { cabinetParts } from './parts.ts';
import { cabinetCut, cabinetSolids } from './solids.ts';
import { slopeFromRoof } from './slope.ts';
import type { Cabinet } from './types.ts';

const N = 'nábytek – šikmina (připomínka 2026-12-11)';
const scene = () => buildSample(findSample('nabytek')!, sequentialIds());
type M = ReturnType<typeof scene>;
const byMark = (m: M, mark: string) => Object.values(m.cabinets).find((c) => c.mark === mark)!;
/** Scéna nabytek v editoru (příkazy s kontrolou parametrů). */
function sceneEditor() {
  const ed = new Editor(scene(), { registry: createCoreRegistry(), newId: sequentialIds() });
  return {
    get model() {
      return ed.model;
    },
    run(name: string, params: unknown) {
      const r = ed.execute(name, params);
      if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    },
  };
}
const topZ = (m: M, c: Cabinet) =>
  Math.max(...cabinetSolids(m, c).flatMap((s) => s.faces.flat().map((p) => p.z)));

describe(N, () => {
  it(`${N} 1: skříň pod střechou je zaklopená – šikmý dílec ve 3D i v seznamu dílců; u štítu ne`, () => {
    const m = scene();
    const a12 = byMark(m, 'A12');
    const cut = cabinetCut(m, a12);
    expect(cut.cover.length).toBeGreaterThan(0);
    expect(cabinetSolids(m, a12).some((s) => s.boardId === 'cover')).toBe(true);
    const row = cabinetParts(m, a12).find((r) => r.role === 'cover')!;
    expect(row.name).toBe('zaklopení');
    expect(row.length).toBeGreaterThan(500);
    expect(row.thickness).toBe(18);
    expect(cabinetCut(m, byMark(m, 'A14')).cover).toEqual([]);
  });

  it(`${N} 2: bez zaklopení šikmý dílec zmizí; odsazení od střechy skříň sníží`, () => {
    const f = sceneEditor();
    const id = byMark(f.model, 'A12').id;
    const before = topZ(f.model, f.model.cabinets[id]!);
    f.run('cabinet.setSlope', { cabinetId: id, cover: false });
    expect(cabinetCut(f.model, f.model.cabinets[id]!).cover).toEqual([]);
    f.run('cabinet.setSlope', { cabinetId: id, offset: 100 });
    expect(topZ(f.model, f.model.cabinets[id]!)).toBeLessThan(before - 50);
  });

  it(`${N} 3: zamknutí vezme šikminu ze střechy, ruční sklon ji změní, odemknutí vrátí střechu`, () => {
    const f = sceneEditor();
    const id = byMark(f.model, 'A12').id;
    const auto = topZ(f.model, f.model.cabinets[id]!);
    f.run('cabinet.setSlope', { cabinetId: id, lock: true });
    const locked = f.model.cabinets[id]!.slope!.manual!;
    expect(locked.angle).toBeGreaterThan(10);
    expect(Math.abs(topZ(f.model, f.model.cabinets[id]!) - auto)).toBeLessThan(30);
    f.run('cabinet.setSlope', { cabinetId: id, height: locked.height - 300 });
    expect(f.model.cabinets[id]!.slope!.manual!.angle).toBe(locked.angle);
    expect(topZ(f.model, f.model.cabinets[id]!)).toBeLessThan(auto - 100);
    f.run('cabinet.setSlope', { cabinetId: id, lock: false });
    expect(f.model.cabinets[id]!.slope!.manual).toBeNull();
    expect(topZ(f.model, f.model.cabinets[id]!)).toBeCloseTo(auto, 3);
  });

  it(`${N} 4: ruční šikmina bez střechy – nízká strana vzadu 45°, zaklopení přes hloubku korpusu`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 1000,
      height: 2000,
      depth: 600,
      doors: 2,
    });
    const cid = id as string;
    f.run('cabinet.setSlope', { cabinetId: cid, low: 'back', angle: 45, height: 1200 });
    const c = f.model.cabinets[cid]!;
    const z0 = cabinetFrame(f.model, c).z0;
    expect(topZ(f.model, c) - z0).toBeLessThan(2000);
    const row = cabinetParts(f.model, c).find((r) => r.role === 'cover')!;
    expect(row.length).toBe(1000);
    // Korpus hluboký 600 − 18 (dvířka) = 582; šikmina 45° od 1200 dosáhne 2000 po 800 → celá hloubka.
    expect(row.width).toBeCloseTo(582 * Math.SQRT2, -1);
  });

  it(`${N} 5 (kontrola rozdílu): šikmina těsně nad vrškem – korpus snížený o zaklopení má zaklopení, nic netrčí`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 1000,
      height: 2000,
      depth: 600,
    });
    const cid = id as string;
    // Šikmina 45° vzadu ve výšce 2010: nad vrškem, ale spodní líc zaklopení (−18·√2) je pod ním.
    f.run('cabinet.setSlope', { cabinetId: cid, low: 'back', angle: 45, height: 2010 });
    const c = f.model.cabinets[cid]!;
    expect(cabinetCut(f.model, c).cover.length).toBeGreaterThan(0);
    expect(topZ(f.model, c) - cabinetFrame(f.model, c).z0).toBeLessThanOrEqual(2000.5);
  });

  it('fronta R2812-2: bouraná střecha novou skříň nezkosí, stávající a bouranou ano', () => {
    const f = sceneEditor();
    const id = byMark(f.model, 'A12').id;
    const state = () => {
      const c = f.model.cabinets[id]!;
      return {
        cover: cabinetCut(f.model, c).cover.length > 0,
        slope: slopeFromRoof(f.model, c) !== null,
        top: topZ(f.model, c) - cabinetFrame(f.model, c).z0,
      };
    };
    const under = state();
    expect(under).toMatchObject({ cover: true, slope: true });
    const roofIds = Object.values(f.model.elements).flatMap((e) => (e.category === 'roof' ? [e.id] : []));
    f.run('roof.update', { roofIds, status: 'demolished' });
    const free = state();
    expect(free).toMatchObject({ cover: false, slope: false });
    expect(free.top).toBeGreaterThan(under.top);
    for (const status of ['existing', 'demolished']) {
      f.run('cabinet.update', { cabinetId: id, status });
      expect(state(), status).toEqual(under);
    }
    // Stávající skříň novou střechu nevidí.
    f.run('cabinet.update', { cabinetId: id, status: 'existing' });
    f.run('roof.update', { roofIds, status: 'new' });
    expect(state()).toEqual(free);
  });
});
