// AI scénář – uložené věci nese projekt (pokyn uživatele 2026-12-28): atyp a předloha podhledu se uloží do projektu,
// najdou se dotazem a založí se z nich další kus a další podhled jen podle id.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'pokyn uživatele 2026-12-28 / uložené věci nese projekt';

interface Listed {
  entries: { id: string; name: string; category: string; version: number }[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: atyp uložit, najít, vložit podle itemId, přejmenovat a smazat`, () => {
    const { ai, storeyId } = start();
    const size = { width: 600, height: 870, depth: 600 };
    const [id] = ai.call<string[]>('cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size });
    ai.call('atypLibrary.save', { id, name: 'Skříňka pod dřez', category: 'Kuchyň spodní' });
    const item = must(ai.call<Listed>('atypLibrary.list').entries[0]);
    expect(item).toMatchObject({ name: 'Skříňka pod dřez', category: 'Kuchyň spodní', version: 1 });
    const placed = ai.call<string[]>('atypLibrary.place', {
      itemId: item.id,
      storeyId,
      point: { x: 3000, y: 0 },
    });
    expect(placed).toHaveLength(1);
    ai.call('atypLibrary.edit', { op: 'rename', id: item.id, name: 'Dřezová' });
    expect(ai.call<Listed>('atypLibrary.list').entries.map((e) => e.name)).toEqual(['Dřezová']);
    ai.call('atypLibrary.edit', { op: 'delete', id: item.id });
    expect(ai.call<Listed>('atypLibrary.list').entries).toEqual([]);
  });

  it(`${P}: podhled uložit jako předlohu a z ní založit další`, () => {
    const { ai, storeyId } = start();
    const square = (x: number) => [
      { x, y: 0 },
      { x: x + 4000, y: 0 },
      { x: x + 4000, y: 3000 },
      { x, y: 3000 },
    ];
    const [ceilingId] = ai.call<string[]>('ceiling.create', {
      ...{ storeyId, points: square(0), clearHeight: 2600, preset: 'band' },
    });
    ai.call('ceilingPreset.save', { ceilingId, name: 'Pás s LED' });
    const [row] = ai.call<{ presetId: string; name: string }[]>('ceilingPreset.list');
    expect(row).toMatchObject({ name: 'Pás s LED' });
    const [next] = ai.call<string[]>('ceiling.create', {
      ...{ storeyId, points: square(6000), clearHeight: 2600, presetId: must(row).presetId },
    });
    const levels = (of: unknown) =>
      must(ai.call<{ id: string; levels: unknown[] }[]>('ceiling.list').find((c) => c.id === of)).levels
        .length;
    expect(levels(next)).toBe(levels(ceilingId));
    ai.call('ceilingPreset.delete', { presetId: must(row).presetId });
    expect(ai.call('ceilingPreset.list')).toEqual([]);
  });
});
