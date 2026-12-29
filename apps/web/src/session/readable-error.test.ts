// Hláška odmítnutého pole je pro člověka, ne pro AI (kontrola panelu 2026-12-29).
import { createCoreRegistry, S } from '@bim-light/core';
import { expect, it } from 'vitest';
import { readableError } from './readable-error.ts';

const params = S.object(
  {
    width: S.number('šířka ramene (mm)', { minimum: 600 }),
    zones: { type: 'array', items: S.object({ top: S.number('horní hrana, mm') }, []) },
    name: { type: 'string', description: 'název typu' },
  },
  [],
);

it('základ 15 / kontrola panelu: meze parametru se řeknou popiskem místo technické cesty', () => {
  const say = (m: string) => readableError(m, params);
  expect(say('params.width: nejméně 600')).toBe('Šířka ramene: musí být nejméně 600');
  expect(say('params.zones[1].top: víc než 0.5')).toBe('Horní hrana: musí být víc než 0,5');
  const nested =
    'params.zones: neodpovídá žádné z povolených podob (nejblíž: params.zones[0].top: neodpovídá žádné z ' +
    'povolených podob (nejblíž: params.zones[0].top: nejméně 0))';
  expect(say(nested)).toBe('Horní hrana: musí být nejméně 0');
  expect(say('params.width: má být integer, je number')).toBe('Šířka ramene: musí být celé číslo');
  expect(say('params.width: neodpovídá žádné z povolených podob')).toBe(
    'Šířka ramene: tuto hodnotu nejde použít',
  );
  expect(say('name: typ potřebuje název')).toBe('Typ potřebuje název');
});

it('základ 15 / kontrola panelu: co přeložit nejde, zůstane beze změny', () => {
  for (const m of [
    'Otvor by přesáhl výšku stěny',
    'params.x: neznámý parametr',
    'params.width: má být number, je string',
  ])
    expect(readableError(m, params)).toBe(m);
});

it('základ 15 / kontrola panelu: vpusť s DN 0 řekne, co je špatně', () => {
  const drain = createCoreRegistry().get('drain.update')?.params;
  expect(readableError('params.diameter: víc než 0', drain)).toBe('DN: musí být víc než 0');
});

it('základ 15 / kontrola editorů: jednotka v závorce hlášku neusekne', () => {
  const p = S.object({ lambda: S.number('tepelná vodivost λ [W/(m·K)]') }, []);
  expect(readableError('params.lambda: nejméně 0.001', p)).toMatch(
    /^Tepelná vodivost λ: musí být nejméně 0[.,]001$/,
  );
});
