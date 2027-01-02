// Popisek skrytého prvku se nekreslí, po odkrytí se vrátí; společný popisek zůstane, dokud je vidět aspoň jeden prvek
// (noční dávka 2. 1. 2027, rozhodl koordinátor).
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { roofFixture } from '../testing/layer-dims-fixture.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { drawView } from './draw-view.ts';

const N = 'rozhodnutí 2027-01-02 / popisek skrytého prvku';
/** Popis skladby nese v kresbě `dimensionId`, ostatní popisky `elementId`. */
const has = (prims: readonly { readonly source: { elementId?: string; dimensionId?: string } }[], id: Id) =>
  prims.some((p) => p.source.elementId === id || p.source.dimensionId === id);

describe(N, () => {
  it.each(['view.hideElements', 'view.hideCategoryOf', 'view.hideTemporary'])(
    `${N}: popis skladby desky v řezu (%s), popis stěny zůstane`,
    (cmd) => {
      const f = roofFixture();
      const tag = (elementId: Id, x: number, y: number) =>
        f.run('compositionTag.create', {
          ...{ sectionId: f.sec, elementId, at: { x, y } },
          points: [{ x: x + 200, y: 3000 }],
        })[0]!;
      const tags = [tag(f.slab, 6000, -50), tag(f.wallId, 2200, 500)];
      const seen = () => tags.map((t) => has(drawSection(f.model, f.sec).primitives, t));
      expect(seen()).toEqual([true, true]);
      f.run(cmd, { viewId: f.sec, elementIds: [f.slab] });
      expect(seen()).toEqual([false, true]);
      f.editor.undo();
      expect(seen()).toEqual([true, true]);
    },
  );

  it(`${N}: značka typu stěny v půdorysu`, () => {
    const f = roofFixture();
    f.run('wallTag.create', { wallIds: [f.wallId], viewId: f.viewId });
    const tag = Object.values(f.model.wallTags).find((t) => t.wallId === f.wallId)!.id;
    const seen = () => has(drawView(f.model, f.viewId).primitives, tag);
    expect(seen()).toBe(true);
    for (const cmd of ['view.hideElements', 'view.hideCategoryOf', 'view.hideTemporary']) {
      f.run(cmd, { viewId: f.viewId, elementIds: [f.wallId] });
      expect(seen(), cmd).toBe(false);
      f.editor.undo();
      expect(seen(), cmd).toBe(true);
    }
  });

  it(`${N}: popiska skříně zmizí s celou kategorií nábytku, volná popiska zůstane`, () => {
    const f = roofFixture();
    const [cabinet = ''] = f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: { x: 3000, y: 3000 }, width: 600, height: 720, depth: 560, doors: 1 },
    });
    const [label = ''] = f.run('label.add', { elementIds: [cabinet] });
    const shape = {
      kind: 'label',
      tip: { x: 0, y: 0 },
      elbow: { x: 500, y: 500 },
      text: 'volná',
      height: 2.5,
    };
    const [free = ''] = f.run('draft.create', { storeyId: f.storeyId, shape });
    const seen = () => [label, free].map((id) => has(drawView(f.model, f.viewId).primitives, id));
    expect(seen()).toEqual([true, true]);
    f.run('view.hideCategoryOf', { viewId: f.viewId, elementIds: [cabinet] });
    expect(seen()).toEqual([false, true]);
    f.run('view.unhideCategories', { viewId: f.viewId });
    expect(seen()).toEqual([true, true]);
  });

  it(`${N}: popisek skupiny stejných základů zůstane, dokud je vidět aspoň jeden`, () => {
    const { editor, run } = sceneEditor('zaklady-vykres');
    const view = Object.values(editor.model.views).find((v) => v.kind === 'foundation')!;
    const label = Object.values(editor.model.drafts).find(
      (d) => d.shape.kind === 'label' && d.shape.link?.spot === 'footing',
    )!;
    const own = label.shape.kind === 'label' ? label.shape.link!.elementId : '';
    const rest = Object.keys(editor.model.footings).filter((id) => id !== own);
    const seen = () => has(drawView(editor.model, view.id).primitives, label.id);
    expect(seen()).toBe(true);
    run('view.hideElements', { viewId: view.id, elementIds: [own] });
    expect(seen()).toBe(true);
    run('view.hideElements', { viewId: view.id, elementIds: rest });
    expect(seen()).toBe(false);
    editor.undo();
    expect(seen()).toBe(true);
  });
});
