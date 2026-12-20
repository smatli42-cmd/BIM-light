// selection.delete přijímá stejné klíče výběru jako přesun, kopie a výběr rámečkem (`SELECTION_KEYS`,
// revize 06-4): dřív měl vlastní ruční výčet bez elektro prvků a výškových kót půdorysu.
import { describe, expect, it } from 'vitest';
import { rulesFor, ELEMENT_KINDS } from '../../rules/cross-rules.ts';
import { storeyItems } from '../../rules/items.ts';
import { ALL_CATEGORIES, boxSelect } from '../../selection/box.ts';
import { kindsScene } from '../../testing/kinds-scene.ts';
import { SELECTION_KEYS } from '../../transform/types.ts';
import { selectionDelete } from './delete.ts';

const ALL = { x0: -5000, y0: -5000, x1: 20000, y1: 20000 };

describe('revize 06-4: selection.delete bere klíče výběru z registru', () => {
  it('revize 06-4: parametry příkazu mají každý klíč SELECTION_KEYS (a starší levelDimIds)', () => {
    const props = Object.keys((selectionDelete.params as { properties: object }).properties);
    expect(props.sort()).toEqual([...SELECTION_KEYS, 'levelDimIds'].sort());
  });

  it('revize 06-4: výsledek výběru rámečkem jde smazat celý jedním příkazem – zmizí všechny vybrané druhy', () => {
    const f = kindsScene();
    const picked = boxSelect(f.model, f.model.views[f.viewId]!, ALL, false, ALL_CATEGORIES);
    expect(picked.electroIds).toHaveLength(1);
    expect(picked.planLevelDimIds).toHaveLength(1);
    f.run('selection.delete', picked);
    const left = storeyItems(f.model, f.storeyId).filter((it) => rulesFor(it.kind).selectionKey);
    expect(left.map((it) => it.kind)).toEqual([]);
    expect(Object.keys(f.model.sections)).toEqual([]);
    for (const kind of ELEMENT_KINDS)
      if (rulesFor(kind).selectionKey) {
        // Kresba definice bloku (značka Z1) zůstává – je v knihovně, ne v podlaží.
        const rest = Object.values(
          f.model[rulesFor(kind).part] as Record<string, { owner?: { kind?: string } }>,
        );
        expect(
          rest.filter((x) => x.owner?.kind !== 'block'),
          kind,
        ).toEqual([]);
      }
    f.editor.undo();
    expect(Object.keys(f.model.electroElements)).toHaveLength(1);
    expect(Object.keys(f.model.stairs)).toHaveLength(1);
  });

  it('revize 06-4: neznámé id hlásí druh prvku; prázdný výběr se odmítne', () => {
    const f = kindsScene();
    const fail = (p: object) => {
      const r = f.editor.execute('selection.delete', p);
      return r.ok ? '' : `${r.error.code}: ${r.error.message}`;
    };
    expect(fail({ electroIds: ['nic'] })).toMatch(/not-found: Elektro prvek nic neexistuje/);
    expect(fail({ planLevelDimIds: ['nic'] })).toMatch(/not-found: Výšková kóta nic neexistuje/);
    expect(fail({ stairIds: ['nic'] })).toMatch(/not-found: Schodiště nic neexistuje/);
    expect(fail({})).toMatch(/invalid: Nic není vybráno/);
  });
});
