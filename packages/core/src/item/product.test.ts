// Výrobek typu předmětu (docs/navrh-zarizovaci-predmety.md 7, Z6): výrobce, kód a popis patří typu, prázdné se neukládá.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { mockupBath } from '../fixture/test-bath.ts';
import type { Id } from '../ids/index.ts';
import { productOf } from './product.ts';

const T = 'navrh-zarizovaci-predmety 7';

function bath() {
  const c = mockupBath();
  const type = (id: Id) => must(c.ai.model().itemTypes[must(c.ai.model().items[id]).typeId]);
  const update = (id: Id, p: object) => c.ai.call('itemType.update', { typeId: type(id).id, ...p });
  return { ...c, type, update };
}

describe(`${T}: výrobek typu`, () => {
  it(`${T}: nový typ ho nemá, vyplněný se uloží k typu a prázdný zase zmizí`, () => {
    const c = bath();
    expect(c.type(c.wc).product).toBeUndefined();
    c.update(c.wc, { maker: ' Laufen ', code: 'H820' });
    expect(c.type(c.wc).product).toEqual({ maker: 'Laufen', code: 'H820' });
    c.update(c.wc, { maker: '', code: '' });
    expect('product' in c.type(c.wc)).toBe(false);
  });

  it(`${T}: jiná úprava typu výrobek nechá, duplikát si ho vezme`, () => {
    const c = bath();
    c.update(c.wc, { maker: 'Laufen', description: 'WC bez okraje' });
    c.update(c.wc, { name: 'WC hosté' });
    expect(productOf(c.type(c.wc))).toEqual({ maker: 'Laufen', code: '', description: 'WC bez okraje' });
    const [copy] = c.ai.call<Id[]>('itemType.duplicate', { typeId: c.type(c.wc).id, itemIds: [c.wc] });
    expect([c.type(c.wc).id, c.type(c.wc).product?.maker]).toEqual([copy, 'Laufen']);
  });

  it(`${T}: pračka má výrobce a kód ve svých údajích spotřebiče, popis zvlášť`, () => {
    const c = bath();
    const washer = c.place('washer', 'right', 300);
    c.update(washer, { maker: 'Bosch', code: 'WAN', description: 'Pračka 8 kg' });
    const t = c.type(washer);
    expect([t.appliance?.maker, t.appliance?.code, t.product]).toEqual([
      'Bosch',
      'WAN',
      { description: 'Pračka 8 kg' },
    ]);
    expect(productOf(t)).toEqual({ maker: 'Bosch', code: 'WAN', description: 'Pračka 8 kg' });
  });
});
