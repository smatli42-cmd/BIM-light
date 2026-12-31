// Hláška odmítnutého pole je pro člověka, ne pro AI (kontrola panelu 2026-12-29).
import { createCoreRegistry, S } from '@bim-light/core';
import { expect, it } from 'vitest';
import { readableError, readableNote } from './readable-error.ts';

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
  // Mez od pěti míst má mezeru po tisících (návrhy 12-30 / A18).
  expect(say('params.width: nejvýš 10 000')).toBe('Šířka ramene: musí být nejvýš 10 000');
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

it('základ 15 / kontrola editorů: cesta k údaji a rada pro AI se člověku neukážou', () => {
  const p = S.object({ corners: { type: 'array' }, mount: { type: 'object' } }, []);
  expect(readableError('corners[0].radius: poloměr 0 až 2000 mm, je -5', p)).toBe(
    'Poloměr 0 až 2000 mm, je -5',
  );
  expect(
    readableError('params[0].min: dolní mez 300 je větší než horní 0; params[0].default: výchozí 7', p),
  ).toBe('Dolní mez 300 je větší než horní 0; Výchozí 7');
  expect(readableError('mount: uložení jen free – další přidá itemTemplate.setInfo › mounts', p)).toBe(
    'Uložení jen free.',
  );
  expect(readableNote('Šířka je vlastní – zpět podle mezery mount { kind: "between", fit: "width" }')).toBe(
    'Šířka je vlastní.',
  );
  expect(readableNote('Výška 5 – 7 mm')).toBe('Výška 5 – 7 mm');
});

it('základ 15 / kontrola editorů: mez počtu a rozteče kování má jméno, ne „Hodnota“', () => {
  const fit = createCoreRegistry().get('cabinet.updateFitting')?.params;
  const say = (k: string) =>
    readableError(`params.${k}: neodpovídá žádné z povolených podob (nejblíž: params.${k}: nejméně 1)`, fit);
  expect(say('count')).toBe('Počet: musí být nejméně 1');
  expect(say('spacing')).toBe('Rozteč háčků: musí být nejméně 1');
});
