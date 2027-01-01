// Skrýt v sadě (zadání 2027-01-01, nález z praxe projektu podkroví): prvky skryté sadou ve všech jejích pohledech.
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { vec } from '../geometry/index.ts';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import { drawSection } from '../section/draw.ts';
import { applyStandards } from '../standards/apply.ts';
import { exportDisplayPackage } from '../style/package.ts';
import { templateModel } from '../template/strip.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from './draw-view.ts';
import { viewShows } from './hidden.ts';
import { hiddenBySet } from './set-hidden.ts';

const Z = 'zadání 2027-01-01 / skrýt v sadě';

function house() {
  const f = fixture();
  const a = f.line(vec(0, 0), vec(5000, 0));
  const b = f.line(vec(5000, 0), vec(5000, 4000));
  const [studie, projekt] = [f.style('Studie'), f.style('Projekt')];
  f.run('view.setStyle', { viewId: f.viewId, styleId: studie });
  const view = (styleId: string) =>
    f.run('view.create', { storeyId: f.storeyId, styleId, name: styleId })[0]!;
  const drawn = (viewId: string) => {
    const ids = new Set(drawView(f.model, viewId).primitives.map((p) => p.source.elementId));
    return [ids.has(a), ids.has(b)];
  };
  return { f, a, b, studie, projekt, view, drawn };
}

describe(Z, () => {
  it(`${Z} 1: skryté v pohledu se uloží do sady a platí ve všech jejích pohledech, i v novém; jeden krok Zpět`, () => {
    const { f, a, studie, projekt, view, drawn } = house();
    const [other, inProject] = [view(studie), view(projekt)];
    f.run('view.hideElements', { viewId: f.viewId, elementIds: [a] });
    expect(drawn(other)).toEqual([true, true]);
    f.run('style.hideFromView', { viewId: f.viewId });
    expect(f.model.views[f.viewId]!.hiddenElements).toBeUndefined();
    expect([f.viewId, other, view(studie), inProject].map((v) => drawn(v)[0])).toEqual([
      false,
      false,
      false,
      true,
    ]);
    f.editor.undo();
    f.editor.undo();
    expect(f.model.setHidden).toBeUndefined();
    expect(f.model.views[f.viewId]!.hiddenElements).toEqual([a]);
  });

  it(`${Z} 2: jiná sada prvek ukáže a návrat ho zase skryje; ruční skrytí platí ve všech sadách`, () => {
    const { f, a, b, studie, projekt, drawn } = house();
    f.run('style.hideElements', { styleId: studie, elementIds: [a] });
    f.run('view.hideElements', { viewId: f.viewId, elementIds: [b] });
    expect(drawn(f.viewId)).toEqual([false, false]);
    f.run('view.setStyle', { viewId: f.viewId, styleId: projekt });
    expect(drawn(f.viewId)).toEqual([true, false]);
    f.run('view.setStyle', { viewId: f.viewId, styleId: studie });
    expect(drawn(f.viewId)).toEqual([false, false]);
  });

  it(`${Z} 3: dotazy řeknou, co skrývá sada a co pohled, „proč“ jmenuje sadu; každé jde vrátit zvlášť`, () => {
    const { f, a, b, studie, drawn } = house();
    f.run('style.hideElements', { styleId: studie, elementIds: [a] });
    f.run('view.hideElements', { viewId: f.viewId, elementIds: [b] });
    expect(f.editor.query('view.hidden', { viewId: f.viewId })).toMatchObject({
      data: { elements: [{ id: b }], bySet: { name: 'Studie', elements: [{ id: a, kind: 'wall' }] } },
    });
    expect(JSON.stringify(f.editor.query('element.graphics', { viewId: f.viewId, elementId: a }))).toContain(
      'prvek skrývá sada Studie',
    );
    expect(f.editor.query('style.summary', { styleId: studie })).toMatchObject({
      data: { hiddenElements: 1 },
    });
    f.run('style.unhideElements', { styleId: studie, elementIds: [a] });
    expect(drawn(f.viewId)).toEqual([true, false]);
    expect(f.editor.execute('style.unhideElements', { styleId: studie }).ok).toBe(false);
  });

  it(`${Z} 1: platí i v řezu a ve 3D a hned po příkazu (kresba si nedrží starý stav)`, () => {
    const { f, a, studie } = house();
    const [sec] = f.run('section.create', { start: vec(2000, -1000), end: vec(2000, 5000), styleId: studie });
    const inSection = () => drawSection(f.model, sec!).primitives.some((p) => p.source.elementId === a);
    expect(inSection()).toBe(true);
    f.run('style.hideElements', { styleId: studie, elementIds: [a] });
    expect(inSection()).toBe(false);
    const v3 = { ...Object.values(f.model.views3d)[0]!, styleId: studie };
    expect(viewShows(f.model, v3, a)).toBe(false);
    f.run('style.unhideElements', { styleId: studie });
    expect(inSection()).toBe(true);
  });

  it(`${Z} 5: smazaný prvek se nepočítá a Zpět ho vrátí skrytý; rozdělená stěna zůstane skrytá celá, kopie je vidět`, () => {
    const { f, a, studie, drawn } = house();
    f.run('style.hideElements', { styleId: studie, elementIds: [a] });
    f.run('selection.delete', { wallIds: [a] });
    expect(hiddenBySet(f.model, studie)).toEqual([]);
    expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
    f.editor.undo();
    expect(drawn(f.viewId)[0]).toBe(false);
    const [half] = f.run('wall.split', { wallId: a, point: vec(2000, 0) });
    expect(hiddenBySet(f.model, studie)).toEqual([a, half]);
    const [copy] = f.run('selection.copy', { wallIds: [a], vector: vec(0, 9000) });
    expect(viewShows(f.model, f.model.views[f.viewId]!, copy!)).toBe(true);
  });

  it(`${Z} 5: kopie sady skrývá totéž; smazaná sada svůj seznam nenechá; nový projekt ani balíček odkazy na prvky nedostane`, () => {
    const { f, a, studie, projekt } = house();
    f.run('style.hideElements', { styleId: studie, elementIds: [a] });
    const [copy] = f.run('style.duplicate', { styleId: studie });
    expect(hiddenBySet(f.model, copy!)).toEqual([a]);
    f.run('style.delete', { styleId: copy!, replaceWith: projekt });
    expect(Object.keys(f.model.setHidden ?? {})).toEqual([studie]);
    expect(exportDisplayPackage(f.model.display)).not.toContain(a);
    expect(templateModel(f.model).setHidden).toBeUndefined();
    const source = { kind: 'project', id: 'x', name: 'X', model: f.model } as const;
    const target = fixture();
    target.run('style.setOptions', { styleId: target.style('Studie'), defaultScale: 75 });
    const taken = applyStandards(
      target.model,
      source,
      { parts: { styles: ['Studie'] } },
      sequentialIds(900),
    ).model;
    expect(taken.setHidden).toBeUndefined();
    // Převzetí do projektu, který vlastní seznam má: zůstane mu.
    const back = applyStandards(
      f.model,
      { ...source, model: target.model },
      { parts: { styles: ['Studie'] } },
      sequentialIds(950),
    );
    expect(back.model.setHidden).toEqual(f.model.setHidden);
  });

  it(`${Z} 5: rozpůlená čára 2D kresby skrytá sadou zůstane skrytá celá`, () => {
    const { f, studie } = house();
    const shape = { kind: 'line', a: vec(0, 8000), b: vec(4000, 8000) };
    const id = f.run('draft.create', { storeyId: f.storeyId, shape })[0]!;
    f.run('style.hideElements', { styleId: studie, elementIds: [id] });
    const parts = f.run('draft.break', { id, at: vec(2000, 8000) });
    expect(hiddenBySet(f.model, studie)).toEqual(expect.arrayContaining([...parts]));
  });

  it(`${Z} / základ 9: uloží se do souboru a otevře beze změny`, () => {
    const { f, a, studie } = house();
    f.run('style.hideElements', { styleId: studie, elementIds: [a] });
    const r = parseProject(serializeProject(f.model));
    expect(r.ok && r.model.setHidden).toEqual({ [studie]: [a] });
  });
});
