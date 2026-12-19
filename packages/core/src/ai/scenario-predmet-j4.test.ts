// AI scénář – jednotný předmět, etapa J4 „funkce jako data“ (akceptační list docs/STAV-predmet.md):
// jen JSON voláními zjistí tabulku funkcí (item.functions), položí blok zásuvek do stolu a zásuvky na stěnu,
// přečte legendu (electro.legend – Ks, výšky, Umístění), odfiltruje přístroje v nábytku (dotaz i položka
// kresby stylu Elektro), přepne funkci typu na kování (blok z legendy zmizí) a vrátí ji.
import { describe, expect, it } from 'vitest';
import { SIDE_SOCKET } from '../samples/item-template-defs.ts';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-jednotny-predmet J4';

interface Fn {
  function: string;
  ifc: string | null;
  schedule: string;
  electro: boolean;
}
interface Row {
  typeId: string;
  count: number;
  heights: string;
  location: string;
  inFurniture: number;
}

describe(`AI scénář: ${P} / funkce jako data a legenda elektro`, () => {
  it(`${P} 7 / tabulka funkcí, blok zásuvek v legendě, filtr nábytku, změna funkce a návrat`, () => {
    const c = start();
    const [left] = room(c);
    const fns = c.ai.call<Fn[]>('item.functions', {});
    expect(must(fns.find((f) => f.function === 'electrical'))).toMatchObject({
      ifc: 'IfcOutlet',
      electro: true,
    });

    c.ai.call('cabinet.createTable', {
      storeyId: c.storeyId,
      point: { x: 1000, y: 1000 },
      ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
    });
    const [block] = c.ai.call<string[]>('item.place', {
      template: 'powerBlock',
      storeyId: c.storeyId,
      point: { x: 1800, y: 1715 },
    });
    for (const y of [800, 2000])
      c.ai.call('electro.create', { typeId: 'et-socket', wallId: left, point: { x: 0, y } });

    const legend = (p: object = {}) =>
      must(
        c.ai
          .call<Row[]>('electro.legend', { storeyId: c.storeyId, ...p })
          .find((r) => r.typeId === 'et-socket'),
      );
    expect(legend()).toMatchObject({ count: 3, heights: '300 / 750', inFurniture: 1 });
    expect(legend().location).toMatch(/^stěna, nábytek/);
    expect(legend({ withoutFurniture: true })).toMatchObject({ count: 2, location: 'stěna' });

    // Filtr kresby: přístroje v nábytku ve stylu Elektro skrýt (položka kresby, jako podkategorie v Revitu).
    const styleId = 'style-electro';
    c.ai.call('display.setItems', { styleId, items: { 'electro.inFurniture': { visible: false } } });
    const rows = c.ai.call<{ items: { key: string; visible: boolean }[] }>('display.items', {
      styleId,
    });
    expect(must(rows.items.find((r) => r.key === 'electro.inFurniture')).visible).toBe(false);

    const typeId = c.ai
      .call<{ items: { id: string; typeId: string }[] }>('item.list', {})
      .items.find((r) => r.id === block)?.typeId;
    c.ai.call('itemType.update', { typeId: must(typeId), function: 'hardware' });
    expect(legend()).toMatchObject({ count: 2, inFurniture: 0 });
    c.ai.call('itemType.update', {
      typeId: must(typeId),
      function: 'electrical',
      electroTypeId: 'et-socket',
    });
    expect(legend()).toMatchObject({ count: 3 });
  });

  it(`${P} Rozhodl Code 10 / úprava vlastní šablony na kování zahodí elektro typ jejích typů`, () => {
    const c = start();
    const def = { ...SIDE_SOCKET, mounts: ['free'] };
    const [tid] = c.ai.call<string[]>('itemTemplate.create', { definition: def });
    c.ai.call('item.place', {
      template: tid,
      storeyId: c.storeyId,
      point: { x: 0, y: 0 },
      mount: { kind: 'free' },
    });
    type T = { id: string; function: string; electroTypeId?: string };
    const types = () => c.ai.call<{ types: T[] }>('item.list', {}).types;
    const typeId = must(types()[0]).id;
    c.ai.call('itemType.update', { typeId, electroTypeId: 'et-socket' });
    expect(must(types()[0]).electroTypeId).toBe('et-socket');
    c.ai.call('itemTemplate.update', { id: tid, definition: { ...def, function: 'hardware' } });
    expect(must(types()[0])).toMatchObject({ function: 'hardware' });
    expect(must(types()[0]).electroTypeId).toBeUndefined();
  });
});
