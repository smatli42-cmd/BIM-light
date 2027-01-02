// Kóta ke skrytému prvku se nekreslí, po odkrytí se vrátí (zkouška novinek 2. 1. 2027, rozhodl koordinátor; Revit).
import { describe, expect, it } from 'vitest';
import { refOwnerId } from '../dimension/types.ts';
import type { Id } from '../ids/index.ts';
import { itemOf } from '../rules/items.ts';
import { composeSheet } from '../sheet/compose.ts';
import { sectionDimView } from '../section-dim/draw-all.ts';
import { sideTargets } from '../section-dim/value.ts';
import { levelTargets } from '../level-dim/targets.ts';
import { drawSection } from '../section/draw.ts';
import { roofFixture } from '../testing/layer-dims-fixture.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { drawView } from './draw-view.ts';
import { sectionRefId } from './ref-shown.ts';

const N = 'zkouška novinek 2027-01-02 / kóta ke skrytému';
const has = (prims: readonly { readonly source?: unknown }[], id: Id) =>
  prims.some((p) => (p.source as { dimensionId?: Id } | undefined)?.dimensionId === id);

/** Ukázka a druhy, které jsou v ní okótované v půdorysu (P) a v řezu (R). */
const SCENES: [string, string[]][] = [
  ['krov-pasky', ['P beam', 'R beam']],
  ['schodiste-vykres', ['P stair', 'R stair']],
  ['koty-oken', ['P opening', 'R opening']],
  ['podhledy-kazety', ['P ceiling', 'R ceiling']],
  ['zaklady-vykres', ['P footing', 'R draft']],
  ['interier', ['P cabinet', 'R cabinet']],
  ['koupelna-osa', ['P wall', 'P item']],
  ['desky-d4', ['P slab', 'P slabOpening']],
];

describe(N, () => {
  function scene() {
    const f = roofFixture();
    const edge = (e: string) => ({ kind: 'edge', elementId: f.slab, edge: e });
    const storey = { kind: 'storey', storeyId: f.storeyId };
    const layer = { kind: 'layer', elementId: f.slab, boundary: 1 };
    const dims = [
      f.run('sectionDim.create', { sectionId: f.sec, a: storey, b: edge('bottom'), offset: 5000 }),
      f.run('sectionDim.create', { sectionId: f.sec, a: edge('top'), b: layer, offset: 6000 }),
      f.run('levelDim.create', { sectionId: f.sec, ref: edge('top'), at: 4000 }),
    ].map(([id = '']) => id);
    const [sheet = ''] = f.run('sheet.place', { source: { kind: 'section', id: f.sec } });
    const seen = () => dims.map((d) => has(drawSection(f.model, f.sec).primitives, d));
    const onSheet = () =>
      dims.map((d) => has(composeSheet(f.model, sheet)?.drawings[0]?.content?.primitives ?? [], d));
    return { f, dims, seen, onSheet };
  }
  const ALL = [true, true, true];
  const NONE = [false, false, false];

  it.each([
    ['prvek', 'view.hideElements', {}],
    ['kategorie v pohledu', 'view.hideCategoryOf', {}],
    ['dočasně', 'view.hideTemporary', {}],
  ])(
    `${N}: deska v řezu (%s) – hrany, vrstvy i výšková kóta zmizí, i na výkresu; Zpět je vrátí`,
    (_n, cmd) => {
      const { f, seen, onSheet } = scene();
      expect([seen(), onSheet()]).toEqual([ALL, ALL]);
      f.run(cmd, { viewId: f.sec, elementIds: [f.slab] });
      expect(seen()).toEqual(NONE);
      if (cmd !== 'view.hideTemporary') expect(onSheet()).toEqual(NONE);
      f.editor.undo();
      expect([seen(), onSheet()]).toEqual([ALL, ALL]);
    },
  );

  it(`${N}: skrytá kóta nejde chytit myší a skrytá deska se nenabízí ke kótování`, () => {
    const { f, dims } = scene();
    const s = () => f.model.sections[f.sec]!;
    const d = () => f.model.sectionDims[dims[0]!]!;
    const targets = () =>
      [...levelTargets(f.model, f.sec), ...sideTargets(f.model, s())].filter(
        (t) => 'elementId' in t.ref && t.ref.elementId === f.slab,
      ).length;
    expect(sectionDimView(f.model, s(), d())).not.toBeNull();
    expect(targets()).toBeGreaterThan(0);
    f.run('view.hideElements', { viewId: f.sec, elementIds: [f.slab] });
    expect(sectionDimView(f.model, s(), d())).toBeNull();
    expect(targets()).toBe(0);
    expect(d()).toBeDefined();
  });

  it(`${N}: výšková kóta desky v půdorysu; skrytou desku nová kóta nevezme, kóta terénu zůstane`, () => {
    const { f } = scene();
    const at = (more: object) => ({
      storeyId: f.storeyId,
      point: { x: 2000, y: 2000 },
      viewId: f.viewId,
      ...more,
    });
    const [level = ''] = f.run('planLevelDim.create', at({}));
    const [terrain = ''] = f.run('planLevelDim.create', at({ marker: 'circle', rt: -300 }));
    expect(f.model.planLevelDims[level]?.ref).toMatchObject({ elementId: f.slab });
    const seen = () => [level, terrain].map((d) => has(drawView(f.model, f.viewId).primitives, d));
    expect(seen()).toEqual([true, true]);
    f.run('view.hideCategoryOf', { viewId: f.viewId, elementIds: [f.slab] });
    expect(seen()).toEqual([false, true]);
    const [next = ''] = f.run('planLevelDim.create', at({}));
    expect(f.model.planLevelDims[next]?.ref).toEqual({ kind: 'storey', storeyId: f.storeyId });
    f.run('view.unhideCategories', { viewId: f.viewId });
    expect(seen()).toEqual([true, true]);
  });

  /** Ukázky, ve kterých je kótovaný každý druh prvku. */
  it.each(SCENES)(`${N}: půdorys a řez ukázky %s – každý kótovaný prvek`, (key, kinds) => {
    const { editor, run } = sceneEditor(key);
    const { model } = editor;
    const tried = new Set<string>();
    const check = (at: 'P' | 'R', viewId: Id, dimId: Id, owner: Id | null, draw: () => readonly object[]) => {
      const own = owner && itemOf(model, owner)?.kind;
      const kind = `${at} ${own}`;
      if (!own || tried.has(kind) || !has(draw() as never, dimId)) return;
      tried.add(kind);
      // 2D kresba kategorii nemá, skrývá se sama.
      run(own === 'draft' ? 'view.hideElements' : 'view.hideCategoryOf', { viewId, elementIds: [owner] });
      expect(has(draw() as never, dimId), `${kind} skrytý`).toBe(false);
      editor.undo();
      expect(has(draw() as never, dimId), `${kind} odkrytý`).toBe(true);
    };
    for (const v of Object.values(model.views))
      for (const d of Object.values(model.dimensions))
        if (d.kind === 'linear' && d.storeyId === v.storeyId)
          check('P', v.id, d.id, refOwnerId(d.refs[0]!), () => drawView(editor.model, v.id).primitives);
    for (const d of [...Object.values(model.levelDims), ...Object.values(model.sectionDims)])
      check(
        'R',
        d.sectionId,
        d.id,
        sectionRefId('ref' in d ? d.ref : d.a),
        () => drawSection(editor.model, d.sectionId).primitives,
      );
    expect([...tried]).toEqual(expect.arrayContaining(kinds));
  });
});
