// Legenda elektro s přístroji v nábytku (navrh-jednotny-predmet J4; akceptační list docs/STAV-predmet.md).
import { describe, expect, it } from 'vitest';
import { tableAccessories } from '../cabinet/item-fittings.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import type { LegendRow } from './legend-rows.ts';

const N = 'navrh-jednotny-predmet J4';

/** Stůl S01 1 600 × 800 × 750 s blokem zásuvek v desce; dvě zásuvky na stěně místnosti. */
function scene() {
  const f = fixture();
  const [left] = room(f);
  const table = f.run('cabinet.createTable', {
    storeyId: f.storeyId,
    point: { x: 1000, y: 1000 },
    ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
  })[0]!;
  const block = f.run('item.place', {
    template: 'powerBlock',
    storeyId: f.storeyId,
    point: { x: 1800, y: 1000 + 650 + 65 },
  })[0]!;
  for (const y of [800, 2000])
    f.run('electro.create', { typeId: 'et-socket', wallId: left, point: { x: 0, y } });
  return { f, table, block };
}

const legend = (f: Fixture, p: object = {}) => {
  const r = f.editor.query('electro.legend', { storeyId: f.storeyId, ...p });
  if (!r.ok) throw new Error('electro.legend');
  return r.data as LegendRow[];
};
const socket = (rows: LegendRow[]) => rows.find((r) => r.typeId === 'et-socket');

describe(`${N} – legenda elektro`, () => {
  it(`${N} 1: blok zásuvek v desce stolu je v legendě (Ks, výška 750) i ve výpisu kování`, () => {
    const { f, table, block } = scene();
    const t = f.model.itemTypes[f.model.items[block]!.typeId]!;
    expect(t.electroTypeId).toBe('et-socket');
    expect(f.model.cabinets[table]!.mark).not.toBe('');
    const rows = legend(f, { location: 'nábytek' });
    expect(socket(rows)).toMatchObject({ count: 1, heights: '750', inFurniture: 1 });
    expect(tableAccessories(f.model, table).map((x) => x.id)).toContain(block);
  });

  it(`${N} 2: dvě zásuvky na stěně + blok = Ks 3, výšky „300 / 750“, elektro prvek pro blok nevzniká`, () => {
    const { f } = scene();
    expect(Object.keys(f.model.electroElements)).toHaveLength(2);
    expect(socket(legend(f))).toMatchObject({ description: 'El. zásuvka', count: 3, heights: '300 / 750' });
    const used = f.editor.query('electroType.list', {});
    expect(
      used.ok && (used.data as { id: string; used: number }[]).find((x) => x.id === 'et-socket')?.used,
    ).toBe(3);
  });

  it(`${N} 9: Umístění „stěna, nábytek (S01)“; bez nábytku zbudou jen zásuvky na stěně`, () => {
    const { f, table } = scene();
    const mark = f.model.cabinets[table]!.mark;
    expect(socket(legend(f))).toMatchObject({ location: `stěna, nábytek (${mark})`, inFurniture: 1 });
    expect(socket(legend(f, { withoutFurniture: true }))).toMatchObject({ count: 2, location: 'stěna' });
  });

  it(`${N} 3 / 9: výkaz electro-legend – jeden řádek na symbol se sloupci Skupina, Popis, Výška, Umístění, Ks`, () => {
    const { f } = scene();
    const [id] = f.run('schedule.create', { source: 'electro-legend', name: 'Legenda elektro' });
    const table = computeSchedule(f.model, f.model.schedules[id!]!);
    expect(table.columns.map((c) => c.label)).toEqual(['Skupina', 'Popis', 'Výška', 'Umístění', 'Ks']);
    const rows = table.rows.filter((r) => r.kind === 'item' && r.cells['description'] === 'El. zásuvka');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.cells['count']).toBe(3);
  });

  it(`${N} 5: funkce kování blok z legendy vyřadí (zůstane v kování), Zpět ho vrátí`, () => {
    const { f, table, block } = scene();
    const typeId = f.model.items[block]!.typeId;
    f.run('itemType.update', { typeId, function: 'hardware' });
    expect(f.model.itemTypes[typeId]!.electroTypeId).toBeUndefined();
    expect(socket(legend(f))).toMatchObject({ count: 2 });
    expect(tableAccessories(f.model, table).map((x) => x.id)).toContain(block);
    f.editor.undo();
    expect(socket(legend(f))).toMatchObject({ count: 3 });
  });

  it(`${N} 5: tiskárna na stole není v legendě ani ve výpisu kování`, () => {
    const { f, table } = scene();
    const pr = f.run('item.place', {
      template: 'printer',
      storeyId: f.storeyId,
      point: { x: 1300, y: 1500 },
    })[0]!;
    expect(legend(f).flatMap((r) => r.typeId)).not.toContain(pr);
    expect(legend(f).reduce((s, r) => s + r.count, 0)).toBe(3);
    expect(tableAccessories(f.model, table).map((x) => x.id)).not.toContain(pr);
  });

  it(`${N} 1: přístroj postavený na stole má v legendě výšku desky, ne svůj vršek`, () => {
    const { f, block } = scene();
    const { mount } = f.model.items[block]!;
    const on = { storeyId: f.storeyId, mount: { ...mount, u: 300 } };
    const [id = ''] = f.run('item.place', { template: 'printer', ...on });
    f.run('itemType.update', {
      typeId: f.model.items[id]!.typeId,
      function: 'electrical',
      electroTypeId: 'et-socket-data',
    });
    expect(legend(f).find((r) => r.typeId === 'et-socket-data')).toMatchObject({ count: 1, heights: '750' });
  });

  it(`${N} 7: elektro typ jen u el. přístroje a jen existující; použitý typ nejde smazat; celistvost`, () => {
    const { f, block } = scene();
    const typeId = f.model.items[block]!.typeId;
    expect(f.editor.execute('itemType.update', { typeId, electroTypeId: 'et-xxx' }).ok).toBe(false);
    const chair = f.run('itemType.create', { template: 'chair' })[0]!;
    expect(f.editor.execute('itemType.update', { typeId: chair, electroTypeId: 'et-socket' }).ok).toBe(false);
    f.run('electro.delete', { elementIds: Object.keys(f.model.electroElements) });
    expect(f.editor.execute('electroType.delete', { typeId: 'et-socket' }).ok).toBe(false);
    expect(checkIntegrity(f.model).filter((i) => i.field === 'electroTypeId')).toEqual([]);
  });
});
