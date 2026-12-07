// Nástroj Schodiště – stupně nového schodiště (fronta R1207-1, kontrola K1b): kostra zkušebního schodiště se
// počítá jednou pro týž model a stejné volby, ne 3–4× při každém pohybu myši.
import { describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { newStairSteps } from './stair-draw.ts';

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
