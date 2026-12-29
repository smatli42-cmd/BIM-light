import { describe, expect, it } from 'vitest';
import { memberLabels } from './member-labels.ts';

const P = 'revize 2026-12-29 / Řez kusem';

describe(P, () => {
  it(`${P}: dvě stejné skříňky se stejným označením jdou v nabídce rozeznat, jedinečné označení zůstane`, () => {
    const marks = new Map([
      ['a', 'A01.1'],
      ['b', 'A01.2'],
      ['c', 'A01.1'],
    ]);
    expect(memberLabels(marks)).toEqual([
      ['a', 'A01.1 (1. kus)'],
      ['b', 'A01.2'],
      ['c', 'A01.1 (2. kus)'],
    ]);
  });
});
