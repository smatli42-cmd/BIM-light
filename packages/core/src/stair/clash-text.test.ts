// Hláška kolize schodiště (N3): kde se to stalo – stupně, podesta, sloupek, schodnice – a plocha obrysu (revize 12-29).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { whereOf } from './clash-checks.ts';
import { area } from './clash-geom.ts';
import type { StairGeometry } from './geometry.ts';

/** Dvě ramena: první od stupně 1, druhé od stupně 9. */
const g = { skeleton: { flights: [{ firstStep: 1 }, { firstStep: 9 }] } } as unknown as StairGeometry;

describe('schodiště N3: místo kolize v hlášce', () => {
  it.each([
    [['run:1:tread:3'], 'stupeň 3'],
    [['run:1:tread:8', 'run:2:tread:2', 'run:1:tread:7'], 'stupně 7–10'],
    [['run:2:stringer:1'], 'schodnice ramene 2'],
    [['landing:1:plate'], 'podesta 1'],
    [['support:2:column'], 'sloupek 2'],
    [['landing:1', 'run:1:tread:8', 'support:1', 'landing:1'], 'stupeň 8, podesta 1, sloupek 1'],
    // Díly ramene bez čísla stupně: klín pod podestou, pata a hlava desky, nosník (nález zkušební stavby 8).
    [['run:1:tread:1', 'run:1:tread:5', 'run:1:landing'], 'stupně 1–5, napojení podesty ramene 1'],
    [['run:2:body:landing:1'], 'napojení podesty ramene 2'],
    [['run:1:body:foot:1', 'run:2:body:head:1'], 'pata ramene 1, horní konec ramene 2'],
    [['run:1:stringer:2:foot:1'], 'schodnice ramene 1'],
    [['run:2:member:1'], 'nosník ramene 2'],
    [['run:1:body:7:2'], 'stupeň 7'],
    [[], ''],
  ])('%j → %s', (keys, text) => {
    expect(whereOf(g, keys)).toBe(text);
  });

  it('plocha obrysu nezávisí na poloze v půdorysu ani na směru bodů', () => {
    const ring = [vec(5000, 7000), vec(5900, 7000), vec(5900, 7280), vec(5000, 7280)];
    expect(area(ring)).toBeCloseTo(900 * 280, 6);
    expect(area([...ring].reverse())).toBeCloseTo(900 * 280, 6);
  });
});
