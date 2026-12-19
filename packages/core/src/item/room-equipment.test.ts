// Radiátor a tiskárna v knihovně předmětů (mezery recepce 3, bod 5): AI je při stavbě pultu nenašla.
import { expect, it } from 'vitest';
import { findCommands } from '../ai-session/command-tools.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { itemTemplates } from '../queries/items.ts';
import { fixture } from '../testing/fixture.ts';
import { typeIfcClass } from './functions.ts';
import type { Item } from './types.ts';

const P = 'STAV-nabytek-atyp / mezery recepce 3, bod 5';

it(`${P}: radiátor je IfcSpaceHeater 150 mm nad podlahou, tiskárna IfcCommunicationsAppliance`, () => {
  const f = fixture();
  const [rad] = f.run('item.place', { template: 'radiator', storeyId: f.storeyId, point: { x: 0, y: 0 } });
  const [pr] = f.run('item.place', { template: 'printer', storeyId: f.storeyId, point: { x: 2000, y: 0 } });
  const item = (id: unknown) => f.model.items[id as string] as Item;
  const ifc = (id: unknown) => typeIfcClass(f.model.itemTypes[item(id).typeId]);
  expect([ifc(rad), item(rad).elevation]).toEqual(['IfcSpaceHeater', 150]);
  expect([ifc(pr), item(pr).elevation]).toEqual(['IfcCommunicationsAppliance', 0]);
  const list = itemTemplates.run(f.model, {}) as { id: string; ifc: string }[];
  expect(list.find((t) => t.id === 'radiator')?.ifc).toBe('IfcSpaceHeater.RADIATOR');
  expect(list.find((t) => t.id === 'printer')?.ifc).toBe('IfcCommunicationsAppliance.PRINTER');
});

it(`${P}: „radiátor“ a „tiskárna“ najdou item.place`, () => {
  const registry = createCoreRegistry();
  for (const query of ['radiátor', 'tiskárna', 'topení pod stolem']) {
    const r = findCommands(registry, { query }) as { results: { name: string }[] };
    expect(
      r.results.slice(0, 3).map((x) => x.name),
      query,
    ).toContain('item.place');
  }
});
