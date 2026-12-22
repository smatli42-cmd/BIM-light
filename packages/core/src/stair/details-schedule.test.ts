// Detaily nástupu a výstupu a výpis schodišť a dílů (K5b, navrh-schodiste-2 část 5.1; základ 8, fronta 40-3).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { drawSection } from '../section/draw.ts';
import { allStairs, stairGeometryOf } from './geometry.ts';

const P = 'navrh-schodiste-2 5.1 / detail a výpis (K5b)';

function scene() {
  const m = buildSample(findSample('schodiste-vykres')!, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9000) });
  const run = (name: string, p: unknown) => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return r.created as string[];
  };
  return { ed, run, id: allStairs(m)[0]!.id };
}

describe(`${P}`, () => {
  it(`${P}: stair.details – dva řezy 1 : 20, jemně, oříznuté kolem nástupu a výstupu`, () => {
    const { ed, run, id } = scene();
    const [a, b] = run('stair.details', { stairId: id });
    const g = stairGeometryOf(ed.model, ed.model.stairs[id]!);
    if (typeof g === 'string') throw new Error(g);
    const start = ed.model.sections[a!]!;
    const end = ed.model.sections[b!]!;
    expect(start.name).toMatch(/detail nástupu$/);
    expect(end.name).toMatch(/detail výstupu$/);
    expect([start.scale, start.local.detail]).toEqual([20, 'fine']);
    expect(start.range!.bottom).toBeLessThan(g.bottom);
    expect(start.range!.top).toBeLessThan(g.top);
    expect(end.range!.top).toBeGreaterThan(g.top);
    const d = drawSection(ed.model, start.id);
    expect(d.primitives.some((p) => p.source.elementId === id)).toBe(true);
    expect(run('stair.details', { stairId: id, which: 'end' })).toHaveLength(1);
  });

  it(`${P} (fronta K5b-2): opakované stair.details vrátí stávající detaily, jiné měřítko nebo schodiště nad nový`, () => {
    const { ed, run, id } = scene();
    const first = run('stair.details', { stairId: id });
    const count = () => Object.keys(ed.model.sections).length;
    const n = count();
    expect(run('stair.details', { stairId: id })).toEqual(first);
    expect(count()).toBe(n);
    expect(run('stair.details', { stairId: id, which: 'end', scale: 10 })[0]).not.toBe(first[1]);
    expect(count()).toBe(n + 1);
    // Schodiště o podlaží výš na stejném místě má vlastní detail nástupu.
    const upper = Object.values(ed.model.storeys).find((x) => x.name === '2.NP')!.id;
    const [copy] = run('selection.copy', {
      stairIds: [id],
      vector: { x: 0, y: 0, z: 0 },
      storeyId: upper,
    });
    const above = run('stair.details', { stairId: copy, which: 'start' });
    expect(above[0]).not.toBe(first[0]);
    // Smazaný detail se založí znovu.
    run('section.delete', { sectionId: first[0] });
    expect(run('stair.details', { stairId: id, which: 'start' })[0]).not.toBe(first[0]);
  });

  it(`${P}: výpis schodišť a výpis dílů obecným výkazem (schedule.create)`, () => {
    const { ed, run, id } = scene();
    const [sid] = run('schedule.create', { source: 'stairs', name: 'Výpis schodišť' });
    const t = computeSchedule(ed.model, ed.model.schedules[sid!]!);
    const row = t.rows.find((r) => r.kind === 'item')!.cells;
    expect(row).toMatchObject({ risers: 18, flights: 2, landings: 1, width: 1000 });
    expect(String(row['label'])).toMatch(/^18 × /);
    const [pid] = run('schedule.create', { source: 'stair-parts', name: 'Výpis dílů schodiště' });
    const parts = computeSchedule(ed.model, ed.model.schedules[pid!]!).rows.filter((r) => r.kind === 'item');
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((r) => Number(r.cells['volume']) >= 0)).toBe(true);
    expect(parts.some((r) => Number(r.cells['volume']) > 0.1)).toBe(true);
    expect(ed.model.stairs[id]).toBeDefined();
  });
});
