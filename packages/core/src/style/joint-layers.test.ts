import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { showsTileJoints3d } from '../covering/draw-joints.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import { PROJECT_MIGRATIONS } from '../persistence/migrations.ts';
import { buildSample } from '../samples/build.ts';
import { SRAFY_VRSTVY_SCENE } from '../samples/scenes-srafy.ts';
import { drawSection } from '../section/draw.ts';
import { showsSurfacePatterns3d } from '../surface-pattern/element-3d.ts';
import { drawView } from '../view/draw-view.ts';
import { treeLayerId } from './presets/layer-tree.ts';

// Připomínka uživatele 13. 12. k náhledu H1c („šrafy jsou pořád stejné a nevím, jak to nastavit“): vrstva dělá
// vždy to, co ukazuje – Normální = spárořez se kreslí, Skrytá = ne, v půdorysu, řezu i 3D a v každém stylu.
// Styl dává jen výchozí stav vrstvy ve své kombinaci (Studie: Spárořez Skrytá), žádný skrytý vypínač.
const P = 'navrh-hladiny-kategorie H1c / připomínka uživatele 13. 12. „Normální = vidím“';
const JOINTS = treeLayerId('hatches.finish');
const joints = (ps: readonly Primitive[]) => ps.filter((p) => p.source.role === 'spárořez').length;

function editor() {
  const newId = sequentialIds();
  const ed = new Editor(buildSample(SRAFY_VRSTVY_SCENE, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: Record<string, unknown>) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(JSON.stringify(r));
    return r;
  };
  const style = (name: string) => Object.values(ed.model.display.styles).find((s) => s.name === name)!.id;
  const planId = Object.values(ed.model.views)[0]!.id;
  const cutId = Object.values(ed.model.sections).find((s) => s.name === 'Řez interiérem')!.id;
  const [view3dId] = run('view3d.create', { name: 'Zkouška', styleId: style('Studie') }).created ?? [];
  return { ed, run, style, planId, cutId, view3dId: view3dId! };
}

describe(`${P}`, () => {
  for (const styleName of ['Studie', 'Projekt'])
    it(`${P}: styl ${styleName} – půdorys, řez i 3D: Spárořez Normální kreslí, Skrytá ne`, () => {
      const e = editor();
      const styleId = e.style(styleName);
      e.run('view.setStyle', { viewId: e.planId, styleId });
      e.run('section.update', { sectionId: e.cutId, styleId });
      e.run('view3d.setStyle', { viewId: e.view3dId, styleId });
      const count = () => ({
        plan: joints(drawView(e.ed.model, e.planId).primitives) > 0,
        section: joints(drawSection(e.ed.model, e.cutId).primitives) > 0,
        view3d: showsTileJoints3d(e.ed.model, e.ed.model.views3d[e.view3dId]!),
      });
      e.run('view.setLayerState', { viewId: e.planId, layerId: JOINTS, mode: 'normal' });
      e.run('section.setLayerState', { sectionId: e.cutId, layerId: JOINTS, mode: 'normal' });
      e.run('view3d.setLayerState', { viewId: e.view3dId, layerId: JOINTS, mode: 'normal' });
      expect(count()).toEqual({ plan: true, section: true, view3d: true });
      e.run('view.setLayerState', { viewId: e.planId, layerId: JOINTS, mode: 'hidden' });
      e.run('section.setLayerState', { sectionId: e.cutId, layerId: JOINTS, mode: 'hidden' });
      e.run('view3d.setLayerState', { viewId: e.view3dId, layerId: JOINTS, mode: 'hidden' });
      expect(count()).toEqual({ plan: false, section: false, view3d: false });
    });

  it(`${P}: výchozí vzhled beze změny – Studie má Spárořez skrytý ve své kombinaci, Projekt vidět; tlačítko Spáry jen mění stav vrstvy`, () => {
    const e = editor();
    const d = e.ed.model.display;
    const combo = (name: string) => d.layerCombinations[d.styles[e.style(name)]!.layerCombinationId]!;
    expect(combo('Studie').states[JOINTS]?.visible).toBe(false);
    expect(combo('Projekt').states[JOINTS]?.visible ?? true).toBe(true);
    expect(Object.values(d.styles).some((s) => 'tileJoints' in s)).toBe(false);
    const v = () => e.ed.model.views3d[e.view3dId]!;
    expect(showsTileJoints3d(e.ed.model, v())).toBe(false);
    e.run('view3d.setTileJoints', { viewId: e.view3dId, visible: true });
    expect(v().local.layerStates?.[JOINTS]?.visible).toBe(true);
    expect(showsTileJoints3d(e.ed.model, v())).toBe(true);
    e.run('style.setTileJoints', { styleId: e.style('Studie'), visible: true });
    e.run('view3d.setTileJoints', { viewId: e.view3dId, visible: null });
    expect(showsTileJoints3d(e.ed.model, v())).toBe(true);
  });

  it(`${P}: krok 103 → 104 převede staré vypínače – styl tileJoints false a 3D tileJoints / surfacePatterns false = vrstva Skrytá`, () => {
    const e = editor();
    const d = e.ed.model.display;
    const projekt = d.styles[e.style('Projekt')]!;
    const projektCombo = d.layerCombinations[projekt.layerCombinationId]!;
    const { [JOINTS]: _j, ...states } = projektCombo.states;
    const v = e.ed.model.views3d[e.view3dId]!;
    const old = {
      display: {
        ...d,
        styles: { ...d.styles, [projekt.id]: { ...projekt, tileJoints: false } },
        layerCombinations: { ...d.layerCombinations, [projektCombo.id]: { ...projektCombo, states } },
      },
      views3d: { [v.id]: { ...v, styleId: projekt.id, tileJoints: false, surfacePatterns: false } },
    };
    const out = PROJECT_MIGRATIONS[103]!(old as never) as unknown as typeof e.ed.model;
    expect(out.display.layerCombinations[projektCombo.id]!.states[JOINTS]?.visible).toBe(false);
    const nv = out.views3d[v.id]!;
    expect('tileJoints' in nv || 'surfacePatterns' in nv).toBe(false);
    const m = { ...e.ed.model, display: out.display, views3d: out.views3d };
    expect(showsTileJoints3d(m, nv)).toBe(false);
    expect(showsSurfacePatterns3d(m, nv)).toBe(false);
  });
});
