// Tabulka výkazu z mezipaměti (revize 65-1): po změně modelu nebo nastavení výkazu musí odpovídat novému
// stavu; bez změny se nepočítá znovu.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { computeSchedule } from './compute.ts';
import { scheduleTable } from './table.ts';

function setup() {
  const h = houseEditor();
  const defs = Object.values(h.editor.model.schedules);
  const walls = defs.find((d) => d.source === 'walls') ?? defs[0];
  if (!walls) throw new Error('Ukázkový dům nemá výkaz');
  return { ...h, id: walls.id, otherId: defs.find((d) => d.id !== walls.id)?.id };
}

describe('revize 65-1: tabulka výkazu', { timeout: 60_000 }, () => {
  it('revize 65-1 / c: stejný model a výkaz se počítají jednou', () => {
    const h = setup();
    const m = h.editor.model;
    const first = scheduleTable(m, h.id);
    expect(first).toEqual(computeSchedule(m, m.schedules[h.id]!));
    const before = workCounts();
    for (let i = 0; i < 20; i++) expect(scheduleTable(m, h.id)).toBe(first);
    expect(workSince(before).schedule).toBe(0);
    expect(scheduleTable(m, 'neexistuje')).toBeNull();
  });

  it('revize 65-1 / a: po příkazu, Zpět a Znovu odpovídá tabulka aktuálnímu modelu', () => {
    const h = setup();
    const m0 = h.editor.model;
    const t0 = scheduleTable(m0, h.id);
    const m1 = h.run('selection.delete', { wallIds: [h.wallId] });
    const t1 = scheduleTable(m1, h.id);
    expect(t1).toEqual(computeSchedule(m1, m1.schedules[h.id]!));
    expect(t1).not.toEqual(t0);
    h.editor.undo();
    expect(scheduleTable(h.editor.model, h.id)).toEqual(t0);
    h.editor.redo();
    expect(scheduleTable(h.editor.model, h.id)).toEqual(t1);
  });

  it('revize 65-1 / b, d: změna nastavení výkazu a jiný výkaz mají vlastní tabulku', () => {
    const h = setup();
    const m0 = h.editor.model;
    const t0 = scheduleTable(m0, h.id);
    const def = m0.schedules[h.id]!;
    const m1 = h.run('schedule.update', { scheduleId: h.id, fields: def.fields.slice(0, 1) });
    const t1 = scheduleTable(m1, h.id);
    expect(t1?.columns).toHaveLength(1);
    expect(t1).toEqual(computeSchedule(m1, m1.schedules[h.id]!));
    expect(scheduleTable(m0, h.id)).toBe(t0);
    if (h.otherId) expect(scheduleTable(m1, h.otherId)).not.toEqual(t1);
  });
});
