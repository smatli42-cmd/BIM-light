// Stěny, desky, střechy a trámy řízené položkami kresby (navrh-nastaveni-zobrazeni, NZ4; akceptační list
// docs/STAV-zobrazeni.md): každá položka jde zapnout i vypnout, Studie s vrstvami a šrafou, jen jádro v řezu,
// místně v jednom pohledu, podrobnost kategorie, „proč“.
import { describe, expect, it } from 'vitest';
import { Editor } from '../commands/editor.ts';
import { createCoreRegistry } from '../commands/all.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { CEILING_ROOF_SCENE } from '../samples/scenes-strop-strecha.ts';
import { DISPLAY_STRUCTURE_SCENE } from '../samples/scenes-nz4-konstrukce.ts';
import { polygonsArea } from '../covering/polygon.ts';
import { sectionContent } from '../section/content.ts';
import { drawSection } from '../section/draw.ts';
import { sectionShapes } from '../section/pick.ts';
import { sectionSnapEdges } from '../section/snap.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { DRAW_ITEMS } from '../style/items/catalog.ts';
import { viewItemSpec } from '../style/items/view-items.ts';
import { drawView } from '../view/draw-view.ts';
import { layerScopeItems, mergeMaterialItems, viewLayerScope, viewMergesMaterials } from './view-scope.ts';

const N = 'navrh-nastaveni-zobrazeni / NZ4';
const base = buildSample(DISPLAY_STRUCTURE_SCENE, sequentialIds());

function setup() {
  const ed = new Editor(base, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const run = (name: string, params: Record<string, unknown>) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  };
  const plan = Object.values(base.views).find((v) => !v.saved)!.id;
  const study = Object.values(base.views).find((v) => v.name === 'Studie s vrstvami')!.id;
  const [full, core] = Object.values(base.sections)
    .filter((s) => s.kind === 'section')
    .map((s) => s.id) as [string, string];
  const style = (name: string) => Object.values(ed.model.display.styles).find((s) => s.name === name)!.id;
  return { ed, run, plan, study, full, core, style };
}

const draw = (m: Model, id: string): readonly Primitive[] =>
  (m.sections[id] ? drawSection(m, id) : drawView(m, id)).primitives;
const of = (m: Model, ps: readonly Primitive[], category: string) =>
  ps.filter((p) => m.elements[p.source.elementId ?? '']?.category === category);
const roles = (ps: readonly Primitive[]) => new Set(ps.map((p) => p.source.role));
const materials = (ps: readonly Primitive[]) => ps.filter((p) => p.kind === 'hatch').length;

const NZ4 = DRAW_ITEMS.filter(
  (i) =>
    /^(wall|slab|roof)\.(cut|layers|core|seam|hatch|composition|view)$/.test(i.key) ||
    /^beam\.(cut|hatch|hatchCross|cross|steelFill|below|belowSloped|view)$/.test(i.key),
);

describe(`${N}: položky řezaných konstrukcí`, () => {
  it(`${N}: stěna, deska a střecha mají stejnou sadu ze šablony, trám jen to, co má jeden materiál`, () => {
    expect(NZ4).toHaveLength(3 * 7 + 8);
  });

  /** Dělicí čára desky a střechy potřebuje strop ze stejného materiálu napojený na střechu (vlastní scéna). */
  const JOINED = ['slab.seam', 'roof.seam'];

  it.each(JOINED)(`${N}: %s kreslí čáru mezi stropem a střechou ze stejného materiálu`, (key) => {
    const m = buildSample(CEILING_ROOF_SCENE, sequentialIds());
    const id = Object.values(m.sections).find((s) => s.kind === 'section')!.id;
    const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    expect(roles(draw(ed.model, id))).not.toContain('dělicí čára');
    ed.execute('display.setItems', { viewId: id, items: { [key]: { visible: true } } });
    expect(roles(draw(ed.model, id))).toContain('dělicí čára');
  });

  const rest = NZ4.filter((i) => !JOINED.includes(i.key));
  it.each(rest.map((i) => [i.key, i] as const))(`${N}: %s jde v pohledu zapnout i vypnout`, (key, item) => {
    const changed = item.views
      .filter((v) => v !== 'elevation')
      .some((kind) => {
        const { ed, run, plan, full } = setup();
        const viewId = kind === 'plan' ? plan : full;
        run('display.setItems', { viewId, items: { [key]: { visible: false } } });
        const off = draw(ed.model, viewId);
        run('display.setItems', { viewId, items: { [key]: { visible: true } } });
        return JSON.stringify(draw(ed.model, viewId)) !== JSON.stringify(off);
      });
    expect(changed).toBe(true);
  });
});

describe(`${N}: hranice vrstev a šrafa ve Studii`, () => {
  it(`${N}: Studie stěny bez vrstev a šraf; styl se zapnutými položkami je má, vypnutím zase zmizí`, () => {
    const { ed, run, study, style } = setup();
    const walls = () => of(ed.model, draw(ed.model, study), 'wall');
    expect(roles(walls())).toContain('hranice vrstvy');
    expect(materials(walls())).toBeGreaterThan(0);
    run('display.setItems', {
      styleId: style('Ukázka – Studie s vrstvami'),
      items: { 'wall.layers': null, 'wall.hatch': null },
    });
    expect(roles(walls())).not.toContain('hranice vrstvy');
    expect(materials(walls())).toBe(0);
    run('view.setStyle', { viewId: study, styleId: style('Studie') });
    expect(roles(walls())).toEqual(new Set(['výplň', 'obrys']));
  });

  it(`${N}: „proč“ šrafy říká styl; pravidlo grafiky (vyšší patro) šrafu dál vypne`, () => {
    const { ed, run, study, plan } = setup();
    const view = () => ed.model.views[study]!;
    const wall = Object.values(ed.model.elements).find((e) => e.category === 'wall')!;
    const g = () =>
      resolveGraphics(ed.model.display, view(), elementFacts(ed.model, ed.model.elements[wall.id]!));
    expect(g().effect.hatch).toBe('material');
    expect(g().why.hatch.level).toBe(2);
    run('element.setGraphicOverride', { elementIds: [wall.id], effect: { hatch: 'none' } });
    expect(g().effect.hatch).toBe('none');
    expect(plan).not.toBe(study);
  });
});

describe(`${N}: konstrukční zobrazení a průchozí materiál jsou data stylu a pohledu`, () => {
  it(`${N}: řez jen s jádrem – vrstvy povrchů a izolací stěn, desek i střechy zmizí, druhý řez a půdorys ne`, () => {
    const { ed, full, core, plan } = setup();
    for (const cat of ['wall', 'slab', 'roof']) {
      const count = (id: string) =>
        of(ed.model, draw(ed.model, id), cat).filter((p) => p.kind === 'hatch').length;
      expect(count(core), cat).toBeGreaterThan(0);
      expect(count(core), cat).toBeLessThan(count(full));
    }
    expect(roles(of(ed.model, draw(ed.model, plan), 'wall'))).toContain('hranice vrstvy');
  });

  it(`${N}: vrstva, kterou řez nekreslí, nejde vybrat, nepřichytí se a není v obsahu řezu`, () => {
    const { ed, full, core } = setup();
    const layers = (id: string) => {
      const s = ed.model.sections[id]!;
      const materials = new Set(
        sectionSnapEdges(ed.model, s).flatMap((e) => (e.label.startsWith('Omítka') ? [e.label] : [])),
      );
      const shapes = sectionShapes(ed.model, s).filter((x) => x.depth === -1 && x.category !== 'beam');
      const area = shapes.reduce((sum, x) => sum + polygonsArea(x.shapes), 0);
      return {
        plaster: materials.size,
        area,
        rows: sectionContent(ed.model, s).cut.flatMap((r) => r.pieces).length,
      };
    };
    const [a, b] = [layers(full), layers(core)];
    expect(a.plaster).toBeGreaterThan(0);
    expect(b.plaster).toBe(0);
    expect(b.area).toBeGreaterThan(0);
    expect(b.area).toBeLessThan(a.area);
    expect(b.rows).toBeLessThan(a.rows);
  });

  it(`${N}: rychlý přepínač = místní úprava pohledu, jde do Zpět, hodnota stylu se neukládá`, () => {
    const { ed, run, plan, full } = setup();
    const before = draw(ed.model, plan);
    const other = draw(ed.model, full);
    const view = () => ed.model.views[plan]!;
    const scope = (s: 'all' | 'core' | 'bearing-core') =>
      run('display.setItems', { viewId: plan, items: layerScopeItems(ed.model.display, view(), s) });
    scope('core');
    expect(viewLayerScope(ed.model.display, view())).toBe('core');
    expect(roles(of(ed.model, draw(ed.model, plan), 'wall'))).not.toContain('hranice vrstvy');
    expect(draw(ed.model, full)).toEqual(other);
    ed.undo();
    expect(draw(ed.model, plan)).toEqual(before);
    scope('core');
    scope('all');
    expect(view().local.items ?? {}).toEqual({});
    run('display.setItems', { viewId: plan, items: { 'slab.composition': { options: { scope: 'core' } } } });
    expect(viewLayerScope(ed.model.display, view())).toBeNull();
  });

  it(`${N}: průchozí materiál vypnutý – dělicí čára mezi stěnami ze stejného zdiva v půdorysu`, () => {
    const { ed, run, plan } = setup();
    const view = () => ed.model.views[plan]!;
    const seam = () => roles(draw(ed.model, plan)).has('dělicí čára');
    expect([viewMergesMaterials(ed.model.display, view()), seam()]).toEqual([true, false]);
    const items = mergeMaterialItems(ed.model.display, view(), false);
    run('display.setItems', { viewId: plan, items });
    expect([viewMergesMaterials(ed.model.display, view()), seam()]).toEqual([false, true]);
  });

  it(`${N}: jen jádro nosných v řezu vynechá nenosnou příčku i podlahu, nosné stěny a strop zůstanou`, () => {
    const { ed, run, full } = setup();
    const ids = () => new Set(draw(ed.model, full).map((p) => p.source.elementId));
    const id = (pick: (e: { category: string; typeId?: string }) => boolean) =>
      Object.values(ed.model.elements).find((e) => pick(e as never))!.id;
    const type = (name: string) => Object.values(ed.model.wallTypes).find((t) => t.name === name)!.id;
    const slab = (name: string) => Object.values(ed.model.slabTypes).find((t) => t.name === name)!.id;
    const part = id((e) => e.typeId === type('Příčka 100'));
    const rc = id((e) => e.typeId === slab('ŽB strop 250'));
    expect(ids().has(part)).toBe(true);
    run('display.setItems', {
      viewId: full,
      items: layerScopeItems(ed.model.display, ed.model.sections[full]!, 'bearing-core'),
    });
    expect(ids().has(part)).toBe(false);
    expect(ids().has(rc)).toBe(true);
  });

  it(`${N}: skrytá skladba nenakreslí řezanou plochu stěny, ostatní druhy zůstanou`, () => {
    const { ed, run, plan } = setup();
    run('display.setItems', { viewId: plan, items: { 'wall.composition': { visible: false } } });
    const ps = draw(ed.model, plan);
    expect(roles(of(ed.model, ps, 'wall')).has('obrys')).toBe(false);
    expect(of(ed.model, ps, 'beam').length).toBeGreaterThan(0);
  });
});

describe(`${N}: podrobnost kategorie`, () => {
  it(`${N}: stěny hrubě v sadě Nábytek = předloha hrubá, výslovně zapnutá položka vyhraje`, () => {
    const { ed, run, plan, style } = setup();
    run('view.setStyle', { viewId: plan, styleId: style('Nábytek') });
    const shown = () => viewItemSpec(ed.model.display, ed.model.views[plan]!, 'wall.layers').visible.value;
    expect(ed.model.display.styles[style('Nábytek')]!.categoryDetail?.wall).toBe('coarse');
    expect(shown()).toBe(false);
    run('display.setItems', { viewId: plan, items: { 'wall.layers': { visible: true } } });
    expect(shown()).toBe(true);
    expect(roles(of(ed.model, draw(ed.model, plan), 'wall'))).toContain('hranice vrstvy');
  });
});
