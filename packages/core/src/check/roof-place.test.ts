// Zkušební stavby 2026-12-29, nález 3-4: po snížení sklonu valbové střechy přejela střešní okna hřeben a vikýř zůstal
// ve starém tvaru. Program nic neřekl a Kontrola hlásila „podlaží v pořádku“.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { checkRoofPlaces } from './roof-place.ts';

function attic() {
  const newId = sequentialIds();
  const e = new Editor(createEmptyProject(newId), { registry: createCoreRegistry(), newId });
  const storeyId = Object.keys(e.model.storeys)[0] as string;
  const run = (name: string, p: Record<string, unknown>) => {
    const r = e.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r;
  };
  const typeId = Object.values(e.model.roofTypes)[0]?.id;
  const rect = { a: { x: 0, y: 0 }, b: { x: 12000, y: 9000 } };
  const roof = run('roof.create', { storeyId, typeId, rect, shape: 'hip', slope: 40, refOffset: 1000 });
  const roofId = roof.created[0] as string;
  const front = { eaveDistance: 600, width: 4000, frontHeight: 1500, roofTo: 'slope', slope: 10 };
  run('dormer.create', { roofId, edge: 0, along: 6000, ...front });
  run('roofWindow.place', {
    roofId,
    point: { x: 4500, y: 7000 },
    sill: 2400,
    template: 'stresni-kyvne-78x118',
  });
  const slope = (deg: number) => run('roof.update', { roofIds: [roofId], slope: deg }).notes ?? [];
  return { e, storeyId, slope, kinds: () => checkRoofPlaces(e.model, storeyId).map((i) => i.kind) };
}

describe('zkušební stavby 3-4: vikýř a střešní okno po změně sklonu střechy', () => {
  it('nový sklon, do kterého se nevejdou, ohlásí hned hláška i Kontrola', () => {
    const { slope, kinds, e, storeyId } = attic();
    expect(kinds()).toEqual([]);
    const notes = slope(20);
    expect(notes.join('\n')).toMatch(/Střešní okno .* přesahuje přes hřeben/);
    expect(notes.join('\n')).toMatch(/Vikýř V1 zůstal v původním tvaru\. Vikýř nevychází do roviny/);
    expect(kinds()).toEqual(['roofWindowPlane', 'dormerPlace']);
    const found = e.query('model.check', { storeyId });
    expect(JSON.stringify(found)).toContain('dormerPlace');
    expect(checkRoofPlaces(e.model, storeyId)[1]?.at.y).toBeGreaterThan(600);
  });

  it('sklon, do kterého se vejdou, nehlásí nic a co už se nevešlo, se neopakuje', () => {
    const { slope, kinds } = attic();
    expect(slope(45)).toEqual([]);
    expect(slope(20)).toHaveLength(2);
    expect(slope(19)).toEqual([]);
    expect(slope(40)).toEqual([]);
    expect(kinds()).toEqual([]);
  });
});
