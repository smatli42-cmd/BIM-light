// Výkres atypu N2a (STAV-nabytek 82, navrh-nabytek-na-miru 3a): pohledy atypu jedním příkazem, značky
// v půdorysu, legenda jen této skříně, silueta, řetězové kóty jako volba pohledu (výchozí vypnuto).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { effectiveFrame } from '../section/frame.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetAutoDims } from './section-dims.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek 82 (N2a)';

function setup() {
  const f = fixture();
  f.line(vec(-1000, 900), vec(2000, 900));
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 300),
    ...{ width: 820, height: 1500, depth: 280, plinth: 80, doors: 2 },
  });
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(1500, 300),
    width: 600,
    height: 800,
    depth: 500,
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  return { f, id: id as string, c };
}

describe('výkres atypu – pohledy', () => {
  it(`${P} 1: založí půdorys s výřezem 1 : 25 ve složce Atypy, pohled A, řez B, legendu a siluetu`, () => {
    const { f, id, c } = setup();
    f.run('cabinet.update', { cabinetId: id, mark: 'A14' });
    const created = f.run('cabinet.createDrawingViews', { cabinetId: id });
    const r = c().drawing!;
    const plan = f.model.views[r.planViewId!]!;
    expect([plan.name, plan.scale, plan.folder, plan.saved]).toEqual(['A14 – půdorys', 25, 'Atypy', true]);
    expect(plan.crop!.min.x).toBeLessThan(0);
    expect(plan.crop!.max.x).toBeGreaterThan(820);
    expect(plan.crop!.max.x).toBeLessThan(1500);
    const a = f.model.sections[r.frontId!]!;
    const b = f.model.sections[r.sectionId!]!;
    expect([a.kind, a.mark, a.name, a.scale]).toEqual(['section', 'A', 'A14 – pohled A', 25]);
    expect([b.kind, b.mark, b.name]).toEqual(['section', 'B', 'A14 – řez B']);
    const drafts = Object.values(f.model.drafts ?? {}).filter(
      (d) => d.owner.kind === 'section' && d.owner.sectionId === a.id,
    );
    expect(drafts).toHaveLength(1);
    const ys = drafts[0]!.shape.kind === 'polyline' ? drafts[0]!.shape.path.points.map((p) => p.y) : [];
    expect(Math.max(...ys) - Math.min(...ys)).toBe(1750);
    expect(created).toHaveLength(5);
  });

  it(`${P} 1: opakované volání nic nezdvojí; smazaný řez B doplní`, () => {
    const { f, id, c } = setup();
    f.run('cabinet.createDrawingViews', { cabinetId: id });
    const n = () => Object.keys(f.model.sections).length;
    const before = n();
    expect(f.run('cabinet.createDrawingViews', { cabinetId: id })).toHaveLength(0);
    expect(n()).toBe(before);
    f.run('section.delete', { sectionId: c().drawing!.sectionId });
    expect(f.run('cabinet.createDrawingViews', { cabinetId: id })).toHaveLength(1);
    expect(n()).toBe(before);
  });

  it(`${P} 2: druhá skříň dostane jiná písmena značek (žádné dvě značky B)`, () => {
    const { f, id } = setup();
    const other = Object.keys(f.model.cabinets ?? {}).find((k) => k !== id)!;
    f.run('cabinet.createDrawingViews', { cabinetId: id });
    f.run('cabinet.createDrawingViews', { cabinetId: other });
    const marks = Object.values(f.model.sections).map((s) => s.mark);
    expect(new Set(marks).size).toBe(marks.length);
  });

  it(`${P} 2: půdorys atypu kreslí značky pohledu A a řezu B`, () => {
    const { f, id, c } = setup();
    f.run('cabinet.createDrawingViews', { cabinetId: id });
    const r = c().drawing!;
    const ids = new Set(drawView(f.model, r.planViewId!).primitives.map((p) => p.source.elementId));
    expect([ids.has(r.frontId!), ids.has(r.sectionId!)]).toEqual([true, true]);
  });

  it(`${P} 1: pohled A a řez B kreslí skříň i okolí (stěnu za skříní), A i siluetu`, () => {
    const { f, id, c } = setup();
    f.run('cabinet.createDrawingViews', { cabinetId: id });
    const r = c().drawing!;
    const wall = Object.values(f.model.elements).find((e) => e.ifcClass === 'IfcWall')!.id;
    for (const sid of [r.frontId!, r.sectionId!]) {
      const ids = new Set(drawSection(f.model, sid).primitives.map((p) => p.source.elementId));
      expect([ids.has(id), ids.has(wall)]).toEqual([true, true]);
    }
    const front = drawSection(f.model, r.frontId!).primitives;
    expect(front.some((p) => p.source.role === 'kresba 2D')).toBe(true);
  });

  it(`${P} 1: legenda atypu = jen dílce této skříně`, () => {
    const { f, id, c } = setup();
    f.run('cabinet.createDrawingViews', { cabinetId: id });
    const def = f.model.schedules[c().drawing!.legendId!]!;
    const marks = new Set(
      computeSchedule(f.model, def)
        .rows.filter((r) => r.kind === 'item')
        .map((r) => r.cells['mark']),
    );
    expect([...marks]).toEqual([c().mark]);
  });
});

describe('výkres atypu – rovina pohledu A', () => {
  it('pruzkum pult recepce 5: zeď 650 před čelem – rovina pohledu A před lícem zdi, ne ve zdi', () => {
    const f = fixture();
    f.line(vec(-1000, -500), vec(2000, -500));
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 300),
      width: 800,
      height: 900,
      depth: 500,
    });
    f.run('cabinet.createDrawingViews', { cabinetId: id });
    const a = f.model.sections[(f.model.cabinets?.[id as string] as Cabinet).drawing!.frontId!]!;
    const y = a.points[0]!.y;
    expect(a.points[1]!.y).toBe(y);
    expect(y).toBeGreaterThan(-350);
    expect(y).toBeLessThan(300);
    expect(a.depth).toBeGreaterThan(300 - y + 500);
  });

  it('pruzkum pult recepce 5: bez zdi před čelem zůstává rovina 900 před čelem', () => {
    const { f, id, c } = setup();
    f.run('cabinet.createDrawingViews', { cabinetId: id });
    const a = f.model.sections[c().drawing!.frontId!]!;
    expect(a.points[0]!.y).toBe(300 - 900);
  });
});

describe('výkres atypu – řetězové kóty (volba pohledu)', () => {
  const dims = (f: ReturnType<typeof setup>['f'], c: Cabinet, sid: string) => {
    const s = f.model.sections[sid]!;
    return cabinetAutoDims(f.model, c, effectiveFrame(f.model.sectionPresets, s), s.scale, s.cabinetChains);
  };

  it(`${P} 3: výchozí jen hlavní kóty; se zapnutou volbou řetěz po dílcích a čela s „1/2“`, () => {
    const { f, id, c } = setup();
    f.run('cabinet.createDrawingViews', { cabinetId: id });
    const sid = c().drawing!.frontId!;
    expect(dims(f, c(), sid).map((d) => d.key.split('/')[0])).toEqual(['čelo:celková-š', 'čelo:celková-v']);
    f.run('cabinet.setViewChains', { sectionId: sid, chains: true });
    const all = dims(f, c(), sid);
    const keys = new Set(all.map((d) => d.key.split('/')[0]));
    expect(keys).toEqual(
      new Set([
        'čelo:dílce-š',
        'čelo:dílce-v',
        'čelo:čela-š',
        'čelo:čela-v',
        'čelo:celková-š',
        'čelo:celková-v',
      ]),
    );
    // Dva stejné křídla vedle sebe = „1/2“ na obou.
    expect(all.filter((d) => d.key.startsWith('čelo:čela-š') && d.text === '1/2')).toHaveLength(2);
    // Boky 18 mm v řetězu dílců.
    const widths = all.filter((d) => d.key.startsWith('čelo:dílce-š')).map((d) => Math.round(d.b.x - d.a.x));
    expect(widths[0]).toBe(18);
    expect(widths.at(-1)).toBe(18);
    f.run('cabinet.setViewChains', { sectionId: sid, chains: false });
    expect(f.model.sections[sid]!.cabinetChains).toBeUndefined();
  });
});
