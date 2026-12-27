import { describe, expect, it } from 'vitest';
import { room, start } from '../ai/scenario-helpers.ts';
import { placedKey, sheetsBySource } from './placed.ts';

describe('navrh-obsah 2.8: číslo výkresu u pohledu', () => {
  const setup = () => {
    const c = start();
    room(c);
    const [viewId] = c.ai.call<string[]>('organizer.addView', {
      source: { kind: 'storey', id: c.storeyId },
    });
    const source = { kind: 'view' as const, id: viewId as string };
    return { c, source, on: () => sheetsBySource(c.ai.model()).get(placedKey(source)) ?? [] };
  };

  it('pohled na dvou výkresech ukáže obě čísla podle pořadí', () => {
    const { c, source, on } = setup();
    expect(on()).toEqual([]);
    const [folderId] = c.ai.call<string[]>('sheetFolder.create', { preset: 'architektura' });
    const [a] = c.ai.call<string[]>('sheet.place', { folderId, source });
    c.ai.call('sheet.place', { folderId, source });
    expect(on().map((x) => x.label)).toEqual(['D.1.1.01', 'D.1.1.02']);
    expect(on()[0]).toMatchObject({ id: a, folderId });
  });

  it('po smazání výkresu je pohled zase bez výkresu', () => {
    const { c, source, on } = setup();
    const [sheetId] = c.ai.call<string[]>('sheet.place', { source });
    expect(on()).toHaveLength(1);
    c.ai.call('sheet.delete', { sheetId });
    expect(on()).toEqual([]);
  });
});
