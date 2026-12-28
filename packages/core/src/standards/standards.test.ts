// Převzít nastavení z projektu nebo šablony (návrh šablon a pohledů část 5.1, etapa SP4): části a položky,
// závislosti, tři režimy pro stejná jména, pohledy podle podlaží, typy s počtem prvků, jeden krok Zpět.
import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../model/types.ts';
import {
  displayId,
  ELEMENT_PARTS,
  errors,
  preview,
  previewItem,
  project,
  projectFile,
  roomWalls,
  templateFile,
} from './testing.ts';

const P = 'navrh-sablony-pohledy / část 5.1';

describe(`${P}: převzít nastavení`, () => {
  it(`${P}: styl ze šablony vezme s sebou kombinaci vrstev a přepisů; prvky projektu se nezapisují`, () => {
    const src = project(1);
    src.run('style.create', { name: 'Pro statika', preset: 'project' });
    const t = project(2);
    roomWalls(t);
    const before = t.model;
    const pre = preview(t, { source: templateFile(src), parts: { styles: ['Pro statika'] } });
    expect(previewItem(pre, 'styles', 'Pro statika')).toMatchObject({ action: 'add', state: 'new' });
    expect(previewItem(pre, 'layerCombinations', 'Pro statika')).toMatchObject({
      action: 'add',
      dependency: true,
    });
    // Vrstvy se párují podle názvu – projekt má stejné, nepřibudou.
    expect(pre.parts.find((p) => p.key === 'layers')?.items.every((i) => i.action === 'same')).toBe(true);
    t.run('project.applyStandards', { source: templateFile(src), parts: { styles: ['Pro statika'] } });
    const style = t.model.display.styles[displayId(t.model, 'styles', 'Pro statika')];
    expect(t.model.display.layerCombinations[style?.layerCombinationId ?? '']?.name).toBe('Pro statika');
    expect(Object.keys(t.model.display.layers)).toEqual(Object.keys(before.display.layers));
    for (const part of ELEMENT_PARTS) expect(t.model[part], part).toBe(before[part]);
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: stejný název, jiný obsah – přepsat zachová id, jen nové ponechá projekt, ponechat obě přidá „(2)“`, () => {
    const src = project(1);
    src.run('style.setHatchScale', { styleId: displayId(src.model, 'styles', 'Projekt'), hatchScale: 2 });
    const source = templateFile(src);
    const scale = (m: ReturnType<typeof project>['model'], name: string) =>
      m.display.styles[displayId(m, 'styles', name)]?.hatchScale;

    const a = project(2);
    const idBefore = displayId(a.model, 'styles', 'Projekt');
    a.run('project.applyStandards', { source, parts: { styles: ['Projekt'] } });
    expect(displayId(a.model, 'styles', 'Projekt')).toBe(idBefore);
    expect(scale(a.model, 'Projekt')).toBe(2);
    // Pohledy stylu dál vedou na existující styl (id se nezměnilo).
    for (const v of Object.values(a.model.views)) expect(a.model.display.styles[v.styleId]).toBeDefined();

    const b = project(2);
    const r = b.editor.execute('project.applyStandards', {
      source,
      parts: { styles: ['Projekt'] },
      mode: 'new-only',
    });
    expect(r.ok ? '' : r.error.message).toMatch(/Není co převzít/);
    expect(scale(b.model, 'Projekt')).toBe(1);

    const c = project(2);
    const pre = preview(c, { source, parts: { styles: ['Projekt'] }, mode: 'keep-both' });
    expect(previewItem(pre, 'styles', 'Projekt')).toMatchObject({ action: 'rename', as: 'Projekt (2)' });
    c.run('project.applyStandards', { source, parts: { styles: ['Projekt'] }, mode: 'keep-both' });
    expect(scale(c.model, 'Projekt')).toBe(1);
    expect(scale(c.model, 'Projekt (2)')).toBe(2);
    // Podruhé se kopie „(2)“ použije, třetí nevznikne.
    const again = c.editor.execute('project.applyStandards', {
      source,
      parts: { styles: ['Projekt'] },
      mode: 'keep-both',
    });
    expect(again.ok).toBe(false);
    expect(Object.values(c.model.display.styles).filter((s) => s.name.startsWith('Projekt'))).toHaveLength(2);
    for (const p of [a, b, c]) expect(errors(p.model)).toEqual([]);
  });

  it(`${P}: shodný obsah se nepřepisuje ani neduplikuje (projekt se stejným nastavením, jiná id)`, () => {
    const src = project(1);
    const t = project(2);
    const pre = preview(t, { source: templateFile(src) });
    const actions = new Set(pre.parts.flatMap((p) => p.items.map((i) => i.action)));
    expect([...actions]).toEqual(['same']);
    expect(pre.counts).toMatchObject({ add: 0, overwrite: 0, rename: 0 });
  });

  it(`${P}: typ – výchozí „jen nové“; přepsání hlásí počet prvků a je jeden krok Zpět`, () => {
    const src = project(1);
    src.run('wallType.setMark', { typeId: src.byName('wallTypes', 'Zdivo 300'), mark: 'Z9' });
    src.run('wallType.duplicate', { typeId: src.byName('wallTypes', 'Zdivo 300'), name: 'Zdivo 300 nové' });
    const source = templateFile(src);
    const t = project(2);
    roomWalls(t);
    const typeId = t.byName('wallTypes', 'Zdivo 300');
    const pre = preview(t, { source, parts: { wallTypes: true } });
    expect(previewItem(pre, 'wallTypes', 'Zdivo 300')).toMatchObject({
      action: 'skip',
      state: 'differs',
      elements: 4,
    });
    expect(previewItem(pre, 'wallTypes', 'Zdivo 300 nové').action).toBe('add');
    t.run('project.applyStandards', { source, parts: { wallTypes: true } });
    expect(t.model.wallTypes[typeId]?.mark).not.toBe('Z9');
    expect(t.byName('wallTypes', 'Zdivo 300 nové')).toBeTruthy();

    const before = t.model;
    const over = preview(t, { source, parts: { wallTypes: ['Zdivo 300'] }, mode: 'overwrite' });
    expect(over).toMatchObject({ elementsChanged: 4, counts: { overwrite: 1 } });
    t.run('project.applyStandards', { source, parts: { wallTypes: ['Zdivo 300'] }, mode: 'overwrite' });
    expect(t.model.wallTypes[typeId]?.mark).toBe('Z9');
    expect(t.model.elements).toBe(before.elements);
    expect(errors(t.model)).toEqual([]);
    t.editor.undo();
    expect(t.model).toBe(before);
  });

  it(`${P}: uložené pohledy se párují s podlažím podle názvu; pohled k podlaží, které projekt nemá, se přeskočí`, () => {
    const src = project(1);
    const [upper] = src.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const view = (storeyId: string) =>
      Object.values(src.model.views).find((v) => v.storeyId === storeyId && !v.saved)?.id;
    src.run('view.save', { viewId: view(src.storeyId), name: 'Stropy 1.NP' });
    src.run('view.save', { viewId: view(upper as string), name: 'Stropy 2.NP' });
    const t = project(2);
    const pre = preview(t, { source: templateFile(src), parts: { views: true } });
    expect(previewItem(pre, 'views', 'Stropy 1.NP').action).toBe('add');
    expect(pre.skipped).toEqual([
      { part: 'views', name: 'Stropy 2.NP', reason: 'podlaží „2.NP“ v projektu není' },
    ]);
    t.run('project.applyStandards', { source: templateFile(src), parts: { views: true } });
    const made = Object.values(t.model.views).filter((v) => v.saved);
    expect(made.map((v) => v.name)).toEqual(['Stropy 1.NP']);
    expect(made[0]?.storeyId).toBe(t.storeyId);
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: pravidlo pohledu s podmínkou na materiál vezme materiál a přeloží jeho id`, () => {
    const src = project(1);
    const [matId] = src.run('material.duplicate', { materialId: src.byName('materials', 'Železobeton') });
    src.run('material.update', { materialId: matId, name: 'Beton pohledový' });
    const [ruleId] = src.run('rule.create', {
      name: 'Pohledový beton modře',
      conditions: [{ property: 'materialId', op: 'eq', value: matId }],
      effect: { lineColor: '#1565c0' },
    });
    const [viewId] = src.run('view.save', { viewId: Object.keys(src.model.views)[0], name: 'Betony' });
    src.run('view.setRules', { viewId, ruleIds: [ruleId] });
    // Cíl má jinou řadu id a materiál stejného názvu s jiným obsahem (jen nové = použije se cílový).
    const t = project(2);
    const [own] = t.run('material.duplicate', { materialId: t.byName('materials', 'Cihly plné') });
    t.run('material.update', { materialId: own, name: 'Beton pohledový' });
    t.run('project.applyStandards', { source: projectFile(src), parts: { views: ['Betony'] } });
    const rule = t.model.display.rules[displayId(t.model, 'rules', 'Pohledový beton modře')];
    expect(rule?.conditions[0]?.value).toBe(own);
    const v = Object.values(t.model.views).find((x) => x.name === 'Betony');
    expect(v?.local.ruleIds).toEqual([rule?.id]);
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: obecná nastavení (tabulka per) se převezmou celá; vybraná položka je jeden řádek zprávy`, () => {
    const src = project(1);
    src.run('display.setPenWidth', { pen: 3, scale: 50, mm: 0.42 });
    const t = project(2);
    const pre = preview(t, { source: templateFile(src), parts: { globals: ['penTable'] } });
    expect(previewItem(pre, 'globals', 'Tabulka per')).toMatchObject({
      action: 'overwrite',
      state: 'differs',
    });
    expect(previewItem(pre, 'globals', 'Významy čar')).toMatchObject({ action: null, state: 'same' });
    t.run('project.applyStandards', { source: templateFile(src), parts: { globals: ['penTable'] } });
    expect(t.model.display.penTable).toEqual(src.model.display.penTable);
  });

  it(`${P}: nečitelný zdroj, zdroj z novější verze a neznámá položka se odmítnou beze změny`, () => {
    const src = project(1);
    const t = project(2);
    const before = t.model;
    const run = (params: Record<string, unknown>) => {
      const r = t.editor.execute('project.applyStandards', params);
      return r.ok ? '' : r.error.message;
    };
    expect(run({ source: { format: 'jiny' } })).toMatch(/šablona .* nebo projekt/);
    const file = templateFile(src) as Record<string, unknown>;
    const newer = { ...file, project: { ...(file['project'] as object), schemaVersion: SCHEMA_VERSION + 1 } };
    expect(run({ source: newer })).toMatch(/novější/);
    expect(run({ source: file, parts: { styles: ['Neexistuje'] } })).toMatch(/nemá .* položku „Neexistuje“/);
    expect(run({ source: file, parts: { nesmysl: true } })).toMatch(/neznámý parametr/);
    expect(t.model).toBe(before);
  });
});

describe(`${P}: jedinečnost názvu pohledu (nález SP4-2)`, () => {
  const twoStoreys = (n: number) => {
    const p = project(n);
    const [upper] = p.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const save = (storeyId: string, name: string) => {
      const view = Object.values(p.model.views).find((v) => v.storeyId === storeyId && !v.saved);
      return p.run('view.save', { viewId: view?.id, name })[0] as string;
    };
    return { p, upper: upper as string, save };
  };

  it(`${P}: stejný název pohledu na jiném podlaží není kolize, na témže podlaží ano`, () => {
    const src = twoStoreys(1);
    const viewId = src.save(src.upper, 'Detail');
    src.p.run('view.setDetail', { viewId, detail: 'coarse' });
    const t = twoStoreys(2);
    t.save(t.p.storeyId, 'Detail');
    const names = () =>
      Object.values(t.p.model.views)
        .filter((v) => v.saved)
        .map((v) => [v.storeyId === t.upper ? '2.NP' : '1.NP', v.name])
        .sort();
    const params = { source: templateFile(src.p), parts: { views: true } };
    expect(previewItem(preview(t.p, params), 'views', 'Detail').action).toBe('add');
    t.p.run('project.applyStandards', params);
    expect(names()).toEqual([
      ['1.NP', 'Detail'],
      ['2.NP', 'Detail'],
    ]);
    expect(errors(t.p.model)).toEqual([]);
    // Na témže podlaží s jiným obsahem: kopie „Detail (2)“ (výchozí režim kolize).
    const same = twoStoreys(3);
    const own = same.save(same.p.storeyId, 'Detail');
    same.p.run('view.setDetail', { viewId: own, detail: 'fine' });
    const again = { source: templateFile(same.p), parts: { views: true }, mode: 'keep-both' };
    t.p.run('project.applyStandards', again);
    expect(names()).toContainEqual(['1.NP', 'Detail (2)']);
  });
});
