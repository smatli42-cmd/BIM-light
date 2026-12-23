// Fronta 01-9: kontrola parametrů nezná zděděné vlastnosti objektu.
import { describe, expect, it } from 'vitest';
import { S, validate } from './schema.ts';

describe('základ 15 / fronta 01-9: kontrola parametrů', () => {
  it('základ 15 / fronta 01-9: constructor a __proto__ jsou neznámé parametry', () => {
    const s = S.object({ a: { type: 'number' } }, []);
    const v = JSON.parse('{"constructor": 1, "__proto__": {}, "toString": 2}') as unknown;
    expect(validate(s, v)).toEqual([
      // První neznámý parametr řekne i ty, které jdou (kontrola mostu 2026-12-23).
      'params.constructor: neznámý parametr (jde: a)',
      'params.__proto__: neznámý parametr',
      'params.toString: neznámý parametr',
    ]);
  });

  it('základ 15 / fronta 01-9: povinný parametr nenahradí zděděná vlastnost', () => {
    expect(validate(S.object({}, ['constructor']), {})).toEqual(['params.constructor: chybí']);
  });
});
