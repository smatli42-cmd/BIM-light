// Nástroj Schodiště – stupně nového schodiště (fronta R1207-1, kontrola K1b): kostra zkušebního schodiště se
// počítá jednou pro týž model a stejné volby, ne 3–4× při každém pohybu myši.
import { describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { stairDefaults } from '../../session/stair-defaults.ts';
import { newStairSteps, StairDrawing } from './stair-draw.ts';

describe('fronta R1207-1: stupně nástroje Schodiště v mezipaměti', () => {
  it('fronta R1207-1: opakovaný dotaz na týž model nevolá náhled znovu; po změně modelu ano', () => {
    const s = new Session();
    s.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const spy = vi.spyOn(s.editor, 'preview');
    const a = newStairSteps(s);
    expect(a?.risers).toBeGreaterThan(0);
    for (let i = 0; i < 5; i++) expect(newStairSteps(s)).toEqual(a);
    expect(spy).toHaveBeenCalledTimes(1);
    s.run('storey.update', { storeyId: s.storeyId, height: 3300 });
    newStairSteps(s);
    expect(spy).toHaveBeenCalledTimes(2);
  });
});

describe('zkušební stavby 4-5: venkovní schody k podestě', () => {
  it('zkušební stavby 4-5: konec ramene kliknutý na hranu desky leží na hraně, ne na celém stupni před ní', () => {
    const s = new Session();
    const typeId = Object.keys(s.model.slabTypes)[0]!;
    const rect = { a: { x: 0, y: 0 }, b: { x: 1200, y: 1500 } };
    s.run('slab.create', { storeyId: s.storeyId, typeId, rect });
    Object.assign(stairDefaults(s), { width: 1500, lineAt: 'center', height: 400 });
    const draw = new StairDrawing(s);
    draw.place({ x: 1800, y: 750 });
    draw.update({ x: 1200, y: 750 }, null);
    expect(draw.stop).toBe('hrana desky');
    expect(draw.line()[0]![1]!.x).toBeCloseTo(1200, 6);
  });
});
