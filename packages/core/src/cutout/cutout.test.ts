// Výřezy E4e (docs/STAV-nabytek.md, E4e akceptační list náhledu 2; navrh-editor-skrine 7.2 bod 4, základ 19).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { CABINET_PARTS_SOURCE } from '../schedule/source-cabinets.ts';
import { DEFAULT_FILTER, type ScheduleDef } from '../schedule/types.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { worktopSolids } from '../worktop/solids.ts';
import { cabinetEdges, cabinetSolids } from '../cabinet/solids.ts';
import { barSize, editorDragAt } from '../cabinet/editor-drag.ts';
import { viewMap } from '../cabinet/user-dims.ts';
import { boardBox } from '../cabinet/frame.ts';
import { convexVolume as solidVolume } from '../beam/vec3.ts';

const N = 'STAV-nabytek E4e výřezy';
const BASE = { width: 600, height: 870, depth: 560, plinth: 100 };

function kitchen(): { f: Fixture; cabs: string[]; wt: string } {
  const f = fixture();
  const cabs = [0, 600, 1200].map(
    (x) => f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y: 0 }, ...BASE })[0]!,
  );
  const wt = f.run('worktop.create', { cabinetIds: cabs })[0]!;
  return { f, cabs, wt };
}
const volume = (f: Fixture, wt: string) =>
  worktopSolids(f.model, f.model.worktops[wt]!).reduce((s, x) => s + solidVolume(x.faces), 0);
const legend = (f: Fixture) => {
  const def = { source: 'cabinet-parts', fields: [], filter: DEFAULT_FILTER } as unknown as ScheduleDef;
  return CABINET_PARTS_SOURCE.rows(f.model, def).map((r) => String(r['legend']));
};
const sink = (f: Fixture, x: number, y = 540) =>
  f.run('item.place', { template: 'sink', storeyId: f.storeyId, point: { x, y } })[0]!;

describe(`${N}: ruční výřez v pracovní desce`, () => {
  it(`${N} 1: cutout.add – obrys v půdorysu, otvor ve 3D, poznámka v legendě`, () => {
    const { f, wt } = kitchen();
    const v0 = volume(f, wt);
    f.run('cutout.add', { worktopId: wt, x: 900, y: 290, width: 560, depth: 490, radius: 10 });
    const prims = drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === wt);
    expect(prims.some((p) => p.source.role === 'výřez desky')).toBe(true);
    expect(v0 - volume(f, wt)).toBeCloseTo((560 * 490 - (4 - Math.PI) * 100) * 38, -4);
    expect(legend(f).some((l) => l.includes('výřez 560 × 490, R10'))).toBe(true);
  });

  it(`${N} 1: výřez mimo desku a moc velké zaoblení příkaz odmítne`, () => {
    const { f, wt } = kitchen();
    const out = f.editor.execute('cutout.add', { worktopId: wt, x: 900, y: 2000, width: 100, depth: 100 });
    expect(out.ok ? '' : out.error.message).toMatch(/mimo pracovní desku/);
    const r = f.editor.execute('cutout.add', {
      worktopId: wt,
      x: 900,
      y: 290,
      width: 100,
      depth: 80,
      radius: 50,
    });
    expect(r.ok ? '' : r.error.message).toMatch(/zaoblení/);
  });
});

describe(`${N}: výřez svázaný s předmětem`, () => {
  it(`${N} 2: dřez na desce udělá výřez z typu, sedne na horní líc; posun ho posune, smazání odebere`, () => {
    const { f, wt } = kitchen();
    const it = sink(f, 900);
    const cut = () => f.model.worktops[wt]!.cutouts ?? [];
    expect(cut()).toHaveLength(1);
    expect(cut()[0]).toMatchObject({ source: it, x: 900, y: 290, width: 560, depth: 460 });
    expect(f.model.items[it]!.elevation).toBeCloseTo(908 - 180, 6);
    f.run('selection.move', { itemIds: [it], vector: { x: 400, y: 0 } });
    expect(cut()[0]!.x).toBeCloseTo(1300, 6);
    const rm = f.editor.execute('cutout.remove', { worktopId: wt, cutoutId: cut()[0]!.id });
    expect(rm.ok ? '' : rm.error.message).toMatch(/patří předmětu/);
    f.run('selection.delete', { itemIds: [it] });
    expect(cut()).toHaveLength(0);
  });

  it(`${N} 2: itemType.setCutout změní výřez všech kusů typu; null výřez odebere`, () => {
    const { f, wt } = kitchen();
    const it = sink(f, 900);
    const typeId = f.model.items[it]!.typeId;
    const spec = { shape: 'rect', width: 500, depth: 400, radius: 0, offset: 250, below: 150 };
    f.run('itemType.setCutout', { typeId, cutout: spec });
    expect(f.model.worktops[wt]!.cutouts?.[0]).toMatchObject({ width: 500, depth: 400 });
    f.run('itemType.setCutout', { typeId, cutout: null });
    expect(f.model.worktops[wt]!.cutouts).toBeUndefined();
  });

  it(`${N} 2: větší dřez u kusu dá větší výřez; zbouraný dřez výřez nedělá`, () => {
    const { f, wt } = kitchen();
    const it = sink(f, 900);
    f.run('item.update', { itemId: it, params: { width: 800 } });
    expect(f.model.worktops[wt]!.cutouts?.[0]?.width).toBe(760);
    f.run('item.update', { itemId: it, status: 'demolished' });
    expect(f.model.worktops[wt]!.cutouts).toBeUndefined();
  });

  it(`${N} 2: dřez na skříňce pod dřez bez desky – mezi lištami výřez nevznikne (ne ve dně)`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
    f.run('cabinet.fromTemplate', { cabinetId: c, template: 'kitchen-sink' });
    sink(f, 300);
    expect(f.model.cabinets[c!]!.boards.filter((b) => b.cutouts?.some((x) => x.source))).toHaveLength(0);
  });

  it(`${N} 2: posun mimo desku výřez odebere; ruční výřez zůstane`, () => {
    const { f, wt } = kitchen();
    f.run('cutout.add', { worktopId: wt, shape: 'circle', x: 1500, y: 400, width: 50 });
    const it = sink(f, 900);
    f.run('selection.move', { itemIds: [it], vector: { x: 0, y: 3000 } });
    expect(f.model.worktops[wt]!.cutouts?.map((c) => c.shape)).toEqual(['circle']);
  });

  it(`${N} 2: umyvadlo na skříňce bez pracovní desky – výřez ve stropu skříňky`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
    sink(f, 300);
    const top = f.model.cabinets[c!]!.boards.find((b) => b.gen === 'top')!;
    expect(top.cutouts?.[0]).toMatchObject({ x: 300 - top.x, width: 560 });
  });

  it(`${N} 2: kontrola celistvosti hlásí výřez předmětu, který neexistuje`, () => {
    const { f, wt } = kitchen();
    sink(f, 900);
    const w = f.model.worktops[wt]!;
    const bad = { ...w, cutouts: w.cutouts!.map((c) => ({ ...c, source: 'nic' })) };
    const issues = checkIntegrity({ ...f.model, worktops: { [wt]: bad } });
    expect(issues.map((i) => i.field)).toContain('cutouts[0].source');
  });
});

describe(`${N}: skříňka pod dřez`, () => {
  it(`${N} 3: šablona kitchen-sink – lišty místo stropu, výřez pro sifon v zádech, zásuvka 300`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
    f.run('cabinet.fromTemplate', { cabinetId: c, template: 'kitchen-sink' });
    const cab = f.model.cabinets[c!]!;
    expect(cab.boards.filter((b) => b.gen?.startsWith('top')).map((b) => b.gen)).toEqual([
      'top-rail-f',
      'top-rail-b',
    ]);
    const back = cab.boards.find((b) => b.role === 'back')!;
    expect(back.cutouts?.[0]).toMatchObject({ width: 300, depth: 350, radius: 20 });
    const sides = cab.boards.filter((b) => b.name.includes('bočnice levá'));
    expect(sides.map((b) => b.length)).toEqual([300]);
    expect(legend(f).some((l) => l.includes('výřez 300 × 350, R20'))).toBe(true);
    // Přestavba přihrádek výřez v zádech drží.
    f.run('cabinet.setSpace', { cabinetId: c, path: [1], shelves: 1 });
    expect(f.model.cabinets[c!]!.boards.find((b) => b.role === 'back')!.cutouts).toHaveLength(1);
    // Jiná šablona výřez pro sifon nepřevezme.
    f.run('cabinet.fromTemplate', { cabinetId: c, template: 'kitchen-base' });
    expect(f.model.cabinets[c!]!.boards.find((b) => b.role === 'back')!.cutouts).toBeUndefined();
  });

  it(`${N} 3: cabinet.siphonCutout do police; hlubší zásuvka, než se vejde, příkaz odmítne`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
    f.run('cabinet.fromTemplate', { cabinetId: c, template: 'kitchen-base' });
    const shelf = f.model.cabinets[c!]!.boards.find((b) => b.role === 'shelfAdjustable')!;
    f.run('cabinet.siphonCutout', { cabinetId: c, boardId: shelf.id });
    const got = f.model.cabinets[c!]!.boards.find((b) => b.id === shelf.id)!.cutouts![0]!;
    expect(got.y).toBeCloseTo(shelf.width - 175, 6);
    const deep = f.editor.execute('cabinet.setSpace', { cabinetId: c, path: [0], drawerDepth: 650 });
    expect(deep.ok ? '' : deep.error.message).toMatch(/zásuvka hloubky 650 mm se nevejde/);
  });
});

describe(`${N}: pevná police pod dřezem`, () => {
  it(`${N} 4: tah pevné police na čele editoru – police sjede o 100 mm, zásuvka se zmenší`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
    f.run('cabinet.fromTemplate', { cabinetId: c, template: 'kitchen-sink' });
    const cab = () => f.model.cabinets[c!]!;
    const shelf = () => boardBox(cab().boards.find((b) => b.role === 'shelfFixed')!);
    const front = () => boardBox(cab().boards.find((b) => b.role === 'drawerFront')!);
    const [z0, h0] = [shelf().z, front().dz];
    const map = viewMap(f.model, cab(), 'front');
    const t = editorDragAt(f.model, cab(), map.to({ x: 300, y: z0 + 5 }), 3);
    expect(t).toMatchObject({ kind: 'bar', dir: 'rows' });
    if (t?.kind !== 'bar') return;
    const size = barSize(cab(), t, z0 + shelf().dz / 2 - 100, false, 3)!;
    f.run('cabinet.setSpaceSize', { cabinetId: c, path: [...t.path, t.index], size });
    expect(shelf().z).toBeCloseTo(z0 - 100, 0);
    expect(front().dz).toBeCloseTo(h0 - 100, 0);
  });
});

describe(`${N}: hrany 3D`, () => {
  // Šikmé úsečky delší než oblouk zaoblení = švy konvexních kusů (chyba: úhlopříčky na zádech se sifonem).
  const seams = (e: number[]) => {
    const out: number[] = [];
    for (let i = 0; i < e.length; i += 6) {
      const d = [e[i + 3]! - e[i]!, e[i + 4]! - e[i + 1]!, e[i + 5]! - e[i + 2]!].map(Math.abs);
      if (d.filter((x) => x > 0.5).length > 1 && Math.hypot(...d) > 50) out.push(i / 6);
    }
    return out;
  };
  it(`${N} 3: dílec s výřezem kreslí jen obrys a výřez, ne švy kusů`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
    f.run('cabinet.fromTemplate', { cabinetId: c, template: 'kitchen-sink' });
    const cab = f.model.cabinets[c!]!;
    const solids = cabinetSolids(f.model, cab);
    expect(
      solids.filter((x) => x.boardId === cab.boards.find((b) => b.role === 'back')!.id).length,
    ).toBeGreaterThan(1);
    expect(seams(cabinetEdges(solids))).toEqual([]);
  });
});
