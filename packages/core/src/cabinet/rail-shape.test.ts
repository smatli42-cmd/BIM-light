// Skutečný tvar šatní tyče (připomínka uživatele 2026-12-25; docs/STAV-nabytek-atyp.md „A2 – skutečný tvar
// šatní tyče“, akceptační list 1–6).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { metalMaterialId } from '../material/metal.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { zAt } from '../wall-roof/underside.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import { cabinetFittings } from './handles.ts';
import { cabinetEditorSection, drawCabinetEditorView, editorBoardRects } from './editor-view.ts';
import { cabinetFrame, toLocal, toPlan } from './frame.ts';
import { cabinetSolidPlans } from './part-clash.ts';
import { railPieces } from './rail-shape.ts';
import { cabinetRails } from './rails.ts';
import { cabinetSectionCut } from './section.ts';
import { cabinetCut, cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek-atyp / A2 skutečný tvar tyče';
type Rail = Record<string, unknown>;

/** Šatna 1 036 × 2 236 × 600 bez dvířek s tyčemi v jediné přihrádce. */
function wardrobe(rails: readonly Rail[] = [{ kind: 'fixed', floor: 1700 }]) {
  const f = fixture();
  const size = { width: 1036, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 0 };
  const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: vec(0, 0), ...size });
  const set = (list: readonly Rail[]) => f.run('cabinet.setRails', { cabinetId: id, path: [], rails: list });
  set(rails);
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const rod = () => railPieces(f.model, cabinetRails(c())[0]!).find((p) => p.part === 'rod')!;
  /** Plochy řezu tyčí ve svislém řezu editoru. */
  const cut = () => {
    const s = cabinetEditorSection(f.model, c(), 'section');
    const pieces = cabinetSectionCut(f.model, c(), effectiveFrame(f.model.sectionPresets, s), s);
    return pieces.filter((p) => p.materialId === metalMaterialId(f.model)).flatMap((p) => p.shapes);
  };
  return { f, id: id as string, c, set, rod, cut };
}
const area = (r: readonly Vec2[]) =>
  Math.abs(
    r.reduce((a, p, i) => {
      const q = r[(i + 1) % r.length] as Vec2;
      return a + p.x * q.y - q.x * p.y;
    }, 0) / 2,
  );
const span = (r: readonly Vec2[], k: 'x' | 'y') =>
  Math.max(...r.map((p) => p[k])) - Math.min(...r.map((p) => p[k]));
const OVAL = 15 * 15 + Math.PI * 7.5 ** 2;
const lines = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'line' ? [p] : []));

describe(P, () => {
  it(`${P} 1: výchozí tyč je ovál 15 × 30 se zaoblenými konci – řez i tělesa`, () => {
    const { f, c, rod, cut } = wardrobe();
    const ring = rod().section.outer;
    expect([span(ring, 'x'), span(ring, 'y')]).toEqual([expect.closeTo(15, 1), expect.closeTo(30, 1)]);
    expect(Math.abs(area(ring) - OVAL)).toBeLessThan(5);
    expect(cut()).toHaveLength(1);
    expect(Math.abs(area(cut()[0]!.outer) - OVAL)).toBeLessThan(5);
    // Těleso tyče (3D, IFC): stejný průřez po celé délce mezi držáky.
    const solids = cabinetSolids(f.model, c()).filter((x) => x.boardId === 'rail:r:t1');
    expect(solids).toHaveLength(3);
    expect(solids[0]!.faces.length).toBe(ring.length + 2);
  });

  it(`${P} 2: profil z knihovny má svůj obrys – kruh, dutý jekl, nesouměrné L`, () => {
    const { f, set, rod, cut } = wardrobe();
    const make = (form: string, dims: Record<string, number>) =>
      f.run('profile.create', { form, dims, name: form })[0] as string;
    set([{ id: 't1', kind: 'fixed', profileId: make('round', { d: 25 }) }]);
    expect(Math.abs(area(cut()[0]!.outer) - Math.PI * 12.5 ** 2)).toBeLessThan(8);

    set([{ id: 't1', kind: 'fixed', profileId: make('rhs', { b: 20, h: 40, t: 2 }) }]);
    const [jekl] = cut();
    expect(area(jekl!.outer)).toBeCloseTo(800, 0);
    expect(jekl!.holes.map((h) => Math.round(area(h)))).toEqual([16 * 36]);

    // L: svislé rameno u čela (x = 0 v editoru profilů), vodorovné dole.
    set([{ id: 't1', kind: 'fixed', profileId: make('l', { b: 20, h: 40, t: 4 }) }]);
    const ring = rod().section.outer;
    const [y0, z0] = [Math.min(...ring.map((p) => p.x)), Math.min(...ring.map((p) => p.y))];
    const corners = ring.map((p) => `${Math.round(p.x - y0)},${Math.round(p.y - z0)}`);
    expect(corners.sort()).toEqual(['0,0', '0,40', '20,0', '20,4', '4,4', '4,40']);
    expect(area(cut()[0]!.outer)).toBeCloseTo(20 * 4 + 36 * 4, 0);
  });

  it(`${P} 2: orientace – x profilu míří do hloubky skříně, i když je skříň v domě natočená`, () => {
    const { f, id, c, set } = wardrobe();
    const [l] = f.run('profile.create', { form: 'l', dims: { b: 20, h: 40, t: 4 }, name: 'L' });
    set([{ id: 't1', kind: 'fixed', profileId: l }]);
    f.run('cabinet.update', { cabinetId: id, angle: 90 });
    const fr = cabinetFrame(f.model, c());
    const k = cabinetRails(c())[0]!.box;
    const top = cabinetSolids(f.model, c())
      .filter((x) => x.key.startsWith('rail:r:t1/rod'))
      .flatMap((x) => x.faces.flat())
      .filter((p) => Math.abs(p.z - fr.z0 - k.z - k.dz) < 0.01)
      .map((p) => toLocal(fr, p).y - k.y);
    expect([Math.min(...top), Math.max(...top)]).toEqual([expect.closeTo(0), expect.closeTo(4)]);
  });

  it(`${P} 2: úprava profilu se hned projeví ve všech skříních, formát dat se nemění`, () => {
    const { f, c, set, rod } = wardrobe();
    const [p] = f.run('profile.create', { form: 'round', dims: { d: 25 }, name: 'Kruh' });
    set([{ id: 't1', kind: 'fixed', profileId: p }]);
    f.run('profile.update', { profileId: p, dims: { d: 40 } });
    expect(span(rod().section.outer, 'y')).toBeCloseTo(40);
    expect(cabinetRails(c())[0]!.box).toMatchObject({ dy: 40, dz: 40 });
  });

  it(`${P} 3: přední pohled ukáže obě hrany tyče a držáky na koncích`, () => {
    const { f, id } = wardrobe();
    const ps = lines(drawCabinetEditorView(f.model, id, 'front').primitives);
    const flat = (z: number) =>
      ps.filter((p) => p.points.every((q) => Math.abs(q.y - z) < 0.2) && span(p.points, 'x') > 900);
    expect(flat(1715).length).toBeGreaterThan(0);
    expect(flat(1685).length).toBeGreaterThan(0);
    // Držák přesahuje profil o 8 mm nahoru i dolů, na obou koncích.
    const upright = ps.filter((p) => Math.abs(span(p.points, 'y') - 30) < 0.5 && span(p.points, 'x') < 0.1);
    expect(upright.length).toBeGreaterThanOrEqual(2);
  });

  it(`${P} 3: půdorys kreslí tyč v její hloubce s držáky, pod stropem skříně jako zakrytý dílec`, () => {
    const { f, c } = wardrobe();
    const v = f.model.views[f.viewId]!;
    const fine = { ...v, local: { ...v.local, detail: 'fine' as const } };
    const m = { ...f.model, views: { ...f.model.views, [f.viewId]: fine } };
    const own = lines(drawView(m, f.viewId).primitives).filter(
      (p) => p.source.role === 'šatní tyč rail:r:t1',
    );
    expect(own).toHaveLength(3);
    const k = cabinetRails(c())[0]!.box;
    expect(own[0]!.points.map((p) => p.y).sort((a, b) => a - b)[0]).toBeCloseTo(k.y);
    expect(own.every((p) => p.stroke.lineType === 'dashed-fine')).toBe(true);
  });

  it(`${P} 4: řez tyčí má šrafu kovu na celém průřezu, když ji styl nábytku dává (funkce grafiky)`, () => {
    const { f, c, rod } = wardrobe();
    const sec = cabinetEditorSection(f.model, c(), 'section');
    const st = f.model.display.styles[f.style('Projekt')]!;
    const s = { ...sec, styleId: st.id, local: { detail: 'fine' as const } };
    const furniture = { ...st.categoryGraphics?.furniture, hatch: 'material' as const };
    const styled = { ...st, categoryGraphics: { ...st.categoryGraphics, furniture } };
    const display = { ...f.model.display, styles: { ...f.model.display.styles, [st.id]: styled } };
    const m = { ...f.model, display, sections: { [s.id]: s } };
    const steel = m.materials[metalMaterialId(m) as string]!;
    const own = drawSection(m, s.id).primitives.flatMap((p) =>
      p.kind === 'hatch' && p.hatch.id === steel.hatchId ? [p.polygon] : [],
    );
    expect(own).toHaveLength(1);
    expect(area(own[0]!)).toBeCloseTo(area(rod().section.outer), 0);
  });

  it(`${P} 5: výsuvná tyč = lišta pod deskou, vodicí tyč a čela výsuvu v dosavadním obalu`, () => {
    const { f, c } = wardrobe([{ kind: 'pullout' }]);
    const r = cabinetRails(c())[0]!;
    const parts = railPieces(f.model, r);
    expect(parts.map((p) => p.part)).toEqual(['track', 'rod', 'cap', 'cap']);
    const pts = parts.flatMap((p) => p.section.outer);
    expect([span(pts, 'x'), span(pts, 'y')]).toEqual([40, 50]);
    expect(Math.max(...parts.map((p) => p.to)) - Math.min(...parts.map((p) => p.from))).toBe(r.length);
    expect(parts[1]!.section.outer.length).toBeGreaterThan(12);
  });

  it(`${P} 6: výběr drží tyč bez držáků, výpis se nemění`, () => {
    const { f, c } = wardrobe();
    const r = editorBoardRects(f.model, c(), 'front').find((x) => x.boardId === 'rail:r:t1')!;
    expect([span(r.ring, 'x'), span(r.ring, 'y')]).toEqual([expect.closeTo(996, 1), expect.closeTo(30, 1)]);
    expect(cabinetFittings(c(), f.model).find((x) => x.kind === 'rail')).toMatchObject({
      name: 'Šatní tyč ovál 30 × 15, délka 996 mm (2 držáky)',
      count: 1,
    });
  });

  it(`${P} 6: pod šikminou se tyč i držáky seříznou, tyč celá nad ní není v tělesech ani v půdorysu`, () => {
    const newId = sequentialIds();
    const ed = new Editor(buildSample(findSample('nabytek')!, newId), {
      registry: createCoreRegistry(),
      newId,
    });
    const a12 = Object.values(ed.model.cabinets).find((x) => x.mark === 'A12')!;
    const at = { storeyId: a12.storeyId, point: a12.position, angle: a12.angle };
    const size = { width: 600, height: 2600, depth: 400, plinth: 0, shelves: 0, doors: 0 };
    const made = ed.execute('cabinet.create', { ...at, ...size });
    if (!made.ok) throw new Error(made.error.message);
    const cabinetId = made.created[0] as string;
    const c = () => ed.model.cabinets[cabinetId] as Cabinet;
    const f = cabinetFrame(ed.model, c());
    const faces = cabinetCut(ed.model, c()).faces;
    const roofZ = (x: number, y: number) =>
      Math.min(...faces.map((r) => zAt(r, toPlan(f, x, y))).filter(Number.isFinite)) - f.z0;
    const put = (z: number) => {
      const r = ed.execute('cabinet.setRails', {
        cabinetId,
        path: [],
        rails: [{ id: 't1', kind: 'fixed', z }],
      });
      if (!r.ok) throw new Error(r.error.message);
      const k = cabinetRails(c())[0]!.box;
      const rail = cabinetSolids(ed.model, c()).filter((s) => s.boardId === 'rail:r:t1');
      const view = Object.values(ed.model.views).find((v) => v.storeyId === c().storeyId)!;
      const plan = drawView(ed.model, view.id).primitives.filter(
        (p) => p.source.elementId === cabinetId && p.source.role?.startsWith('šatní tyč'),
      );
      return { k, rail, plan };
    };
    const low = put(300);
    expect(low.rail.some((s) => s.clipped)).toBe(false);
    const top = roofZ(low.k.x + low.k.dx / 2, low.k.y + low.k.dy / 2);
    const cut = put(Math.round(top));
    expect(cut.rail.length).toBeGreaterThan(0);
    expect(cut.rail.some((s) => s.clipped)).toBe(true);
    for (const p of cut.rail.flatMap((s) => s.faces.flat()))
      expect(p.z).toBeLessThanOrEqual(Math.min(...faces.map((r) => zAt(r, p))) + 1);
    const gone = put(2500);
    expect([gone.rail, gone.plan]).toEqual([[], []]);
  });

  it(`${P} 3: držák tyče těsně pod deskou nezasahuje do desky`, () => {
    const { f, c } = wardrobe([{ kind: 'fixed', z: 2203 }]);
    const [r] = cabinetRails(c());
    const zs = railPieces(f.model, r!).flatMap((p) => p.section.outer.map((q) => q.y));
    expect(Math.max(...zs)).toBeLessThanOrEqual(r!.room[1] + 1e-6);
  });

  it(`${P} 6: hlídání nárazu počítá s plným obalem tyče, i když je z trubky`, () => {
    const { f, c, set } = wardrobe();
    const [p] = f.run('profile.create', { form: 'tube', dims: { d: 30, t: 1 }, name: 'Trubka' });
    set([{ id: 't1', kind: 'fixed', profileId: p }]);
    const plans = cabinetSolids(f.model, c())
      .filter((x) => x.boardId === 'rail:r:t1')
      .flatMap(cabinetSolidPlans);
    expect(plans).toHaveLength(1);
    expect(area(plans[0]!.hull)).toBeCloseTo(996 * 30, 0);
    expect(plans[0]!.z1 - plans[0]!.z0).toBeCloseTo(30);
  });
});
