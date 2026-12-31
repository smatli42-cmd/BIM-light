// Přepínač křížový (řazení 7) v knihovně, v legendě a v projektu založeném dřív (návrhy 30. 12., A17).
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { electroTypeList } from '../queries/electro.ts';
import { fixture, room } from '../testing/fixture.ts';
import { offeredElectroTypes, withElectroType } from './later-types.ts';
import type { LegendRow } from './legend-rows.ts';

const T = 'návrhy 12-30 / A17';
const TYPE = 'et-switch7';

/** Projekt založený před přidáním typu: v jeho kopii knihovny č. 7 není. */
function older(m: Model): Model {
  const { [TYPE]: _new, ...electroTypes } = m.electroTypes;
  return { ...m, electroTypes };
}

function corridor() {
  const f = fixture();
  const [left = ''] = room(f);
  f.editor.load(older(f.model));
  const put = (typeId: Id, y: number) =>
    f.run('electro.create', { typeId, wallId: left, point: { x: 0, y } });
  const legend = () => {
    const r = f.editor.query('electro.legend', { storeyId: f.storeyId });
    if (!r.ok) throw new Error('electro.legend');
    return (r.data as LegendRow[]).map((x) => [x.typeId, x.count]);
  };
  return { f, left, put, legend };
}

describe(T, () => {
  it(`${T} 2: dva č. 6 a jeden č. 7 v chodbě mají v legendě dva řádky, počty 2 a 1`, () => {
    const c = corridor();
    c.put('et-switch6', 800);
    c.put('et-switch6', 1400);
    const before = c.legend();
    expect(before).toEqual([['et-switch6', 2]]);
    c.put(TYPE, 2000);
    expect(c.legend()).toEqual([...before, [TYPE, 1]]);
  });

  it(`${T}: starší projekt typ nabídne hned za č. 6 a zapíše ho až s prvním použitím, jedním krokem Zpět`, () => {
    const { f, put } = corridor();
    const ids = offeredElectroTypes(f.model).map((t) => t.id);
    expect(ids[ids.indexOf(TYPE) - 1]).toBe('et-switch6');
    expect(electroTypeList.run(f.model, {}).find((t) => t.id === TYPE)?.used).toBe(0);
    expect(f.model.electroTypes[TYPE]).toBeUndefined();
    put(TYPE, 800);
    expect(f.model.electroTypes[TYPE]?.name).toBe('Přepínač č. 7');
    expect(offeredElectroTypes(f.model).map((t) => t.id)).toEqual(ids);
    f.editor.undo();
    expect(f.model.electroTypes[TYPE]).toBeUndefined();
  });

  it(`${T}: vložený č. 6 jde změnit na č. 7 a typ jde zkopírovat do vlastního`, () => {
    const { f, put } = corridor();
    const [id = ''] = put('et-switch6', 800);
    f.run('electro.update', { elementId: id, typeId: TYPE });
    expect(f.model.electroElements[id]?.typeId).toBe(TYPE);
    f.editor.undo();
    const [copy = ''] = f.run('electroType.duplicate', { typeId: TYPE, name: 'Křížový venkovní' });
    expect(f.model.electroTypes[copy]?.symbol).toEqual({ kind: 'glyphs', glyphs: ['switch7'] });
  });

  it(`${T}: el. přístroj v nábytku dostane č. 7 i ve starším projektu`, () => {
    const { f } = corridor();
    f.run('item.place', {
      template: 'powerBlock',
      storeyId: f.storeyId,
      point: { x: 1800, y: 1700 },
      mount: { kind: 'free' },
    });
    const [type] = Object.values(f.model.itemTypes);
    f.run('itemType.update', { typeId: type?.id, electroTypeId: TYPE });
    expect(f.model.electroTypes[TYPE]).toBeDefined();
    expect(f.model.itemTypes[type?.id ?? '']?.electroTypeId).toBe(TYPE);
  });

  it(`${T}: smazaný starší typ knihovny se sám nevrací`, () => {
    const { f } = corridor();
    f.run('electroType.delete', { typeId: 'et-dimmer' });
    expect(offeredElectroTypes(f.model).some((t) => t.id === 'et-dimmer')).toBe(false);
    expect(withElectroType(f.model, 'et-dimmer')).toBe(f.model);
  });
});
