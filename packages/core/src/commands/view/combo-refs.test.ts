// Odkaz pohledu na kombinaci vrstev při změně stylu, kopii nastavení a mazání (H1b, kontrola rozdílu
// 2026-12-13): pohled nikdy neodkazuje na zaniklou kombinaci a přepnutí stylu ho vrátí na výchozí kombinaci.
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../../integrity/check.ts';
import type { Model } from '../../model/types.ts';
import { fixture } from '../../testing/fixture.ts';
import { dropComboRefs } from './combo-refs.ts';

const P = 'navrh-hladiny-kategorie H1b / pokyn uživatele 2026-12-13';

function scene() {
  const f = fixture();
  const view = () => f.model.views[f.viewId]!;
  const styles = () => Object.values(f.model.display.styles);
  const issues = () =>
    checkIntegrity(f.model).filter((i) => /kombinac|layerCombination/i.test(JSON.stringify(i)));
  return { f, view, styles, issues };
}

describe(`${P}: odkaz pohledu na kombinaci vrstev`, () => {
  it(`${P}: smazaný styl smaže svou kombinaci a pohledy, které ji měly vybranou, se vrátí na výchozí`, () => {
    const { f, view, styles, issues } = scene();
    const [a, b] = styles().filter((s) => s.id !== view().styleId);
    f.run('view.setStyle', { viewId: f.viewId, styleId: b!.id });
    f.run('view.setLayerCombination', { viewId: f.viewId, combinationId: a!.layerCombinationId });
    f.run('style.delete', { styleId: a!.id, replaceWith: b!.id });
    expect(f.model.display.layerCombinations[a!.layerCombinationId]).toBeUndefined();
    expect(view().layerCombinationId ?? null).toBeNull();
    expect(issues()).toEqual([]);
  });

  it(`${P}: pohled smazaného stylu přejde na výchozí kombinaci náhradního stylu`, () => {
    const { f, view, styles } = scene();
    const keep = styles().find((s) => s.id !== view().styleId)!;
    const [id] = f.run('layerCombination.create', { name: 'Vlastní', viewId: f.viewId });
    expect(view().layerCombinationId).toBe(id);
    f.run('style.delete', { styleId: view().styleId, replaceWith: keep.id });
    expect([view().styleId, view().layerCombinationId ?? null]).toEqual([keep.id, null]);
  });

  it(`${P}: hromadná změna stylu (view.setMany) a Uložit jako styl vrátí pohled na výchozí kombinaci`, () => {
    const { f, view, styles } = scene();
    const other = styles().find((s) => s.id !== view().styleId)!;
    f.run('layerCombination.create', { name: 'Vlastní', viewId: f.viewId });
    f.run('view.setMany', { viewIds: [f.viewId], styleId: other.id });
    expect(view().layerCombinationId ?? null).toBeNull();
    f.run('layerCombination.create', { name: 'Vlastní 2', viewId: f.viewId });
    f.run('style.saveFromView', { viewId: f.viewId, name: 'Můj styl' });
    expect(view().layerCombinationId ?? null).toBeNull();
  });

  it(`${P}: Načíst nastavení okna přenese i kombinaci vrstev`, () => {
    const { f, view } = scene();
    const [copy] = f.run('view.save', { viewId: f.viewId, name: 'Kopie' });
    const [id] = f.run('layerCombination.create', { name: 'Vlastní', viewId: f.viewId });
    expect(f.model.views[copy!]!.layerCombinationId ?? null).toBeNull();
    f.run('view.loadSettings', { viewId: copy, fromViewId: f.viewId });
    expect(f.model.views[copy!]!.layerCombinationId).toBe(id);
  });

  it(`${P}: zaniklá kombinace – řezy, 3D a pohledy místnosti se vrátí na výchozí, ostatní beze změny`, () => {
    const v = (combo: string | null) => ({ styleId: 's', layerCombinationId: combo });
    const m = {
      views: { a: v('x'), b: v('y') },
      views3d: { c: v('x') },
      sections: { d: v('x') },
      roomElevations: { e: v('x') },
    } as unknown as Model;
    const out = dropComboRefs(m, new Set(['x']));
    const ids = (r: Record<string, { layerCombinationId: string | null }>) =>
      Object.values(r).map((x) => x.layerCombinationId);
    expect(
      [out.views, out.views3d, out.sections, out.roomElevations].flatMap((r) => ids(r as never)),
    ).toEqual([null, 'y', null, null, null]);
    expect(out.views['b']).toBe(m.views['b']);
  });
});
