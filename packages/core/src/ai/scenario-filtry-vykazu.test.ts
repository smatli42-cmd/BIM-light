// AI scénář filtry výkazů (docs/STAV-vykazy-filtry.md 6): „udělej výkaz jen stěn nad 200 mm v přízemí“ a „ve výpisu nech
// jen dveře s odolností“ – jen JSON voláními nástrojů.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Table {
  nameNote?: string;
  conditions?: string;
  notes?: string[];
  rows: { kind: string; cells: Record<string, unknown> }[];
}
const T = 'STAV-vykazy-filtry 6';

describe('AI scénář: filtry výkazů', () => {
  it(`${T}: hodnoty zjistí dotazem, podmínky zadá názvem pole, přidá další a zase je zruší`, () => {
    const c = start();
    const walls = room(c);
    const [scheduleId] = c.ai.call<string[]>('schedule.create', {
      ...{ source: 'walls', name: 'Nosné stěny' },
      filter: { conditions: [{ field: 'Tloušťka', op: 'greater', value: 200 }] },
    });
    const table = () => c.ai.call<Table>('schedule.table', { scheduleId });
    const count = () => table().rows.find((r) => r.kind === 'total')?.cells['count'];
    expect(count()).toBe(walls.length);
    expect(table()).toMatchObject({ nameNote: 'filtrováno', conditions: 'Tloušťka je větší než 200 mm' });

    const storeys = c.ai.call<{ values: string[] }>('schedule.values', { scheduleId, field: 'Podlaží' });
    const both = [
      { field: 'Tloušťka', op: 'greater', value: 200 },
      { field: 'Podlaží', op: 'is', value: must(storeys.values[0]) },
    ];
    c.ai.call('schedule.update', { scheduleId, filter: { conditions: both } });
    expect(count()).toBe(walls.length);
    c.ai.call('schedule.update', {
      scheduleId,
      filter: { conditions: [{ field: 'Tloušťka', op: 'less', value: 200 }] },
    });
    expect(table().notes).toEqual(['Filtru nic nevyhovuje: Tloušťka je menší než 200 mm.']);
    c.ai.call('schedule.update', { scheduleId, filter: { conditions: [] } });
    expect(count()).toBe(walls.length);
    expect(table().nameNote).toBeUndefined();
    // Neznámé pole řekne, co je podobné.
    const bad = c.ai.raw('schedule.update', {
      scheduleId,
      filter: { conditions: [{ field: 'Tloustky', op: 'empty' }] },
    });
    expect(JSON.stringify(bad)).toContain('Tloušťka');
  });
});
