// Vývody u zařizovacího předmětu (docs/navrh-zarizovaci-predmety.md, Z3): které míry šablony patří do řádku Vývody a kdy se
// ukážou.
import { type ItemParams, type ParamSpec } from '@bim-light/core';

const OUTLET_KEYS = ['supply', 'portGap', 'waste', 'drain'];
/** Šablony s vývody ve výkresu koupelny. */
const WITH_OUTLETS = [
  ...['washbasin', 'washbasinTop', 'wc', 'wcWall', 'sink'],
  ...['shower', 'showerTray', 'tapWall', 'tapConcealed'],
  ...['washbasinDouble', 'washbasinInset', 'bidetWall', 'bidet'],
  ...['kitchenSink', 'slopSink', 'washer', 'dryer'],
];

const has = (list: readonly string[], x: string) => list.includes(x);

/** Míry do řádku Vývody; sprcha bez baterie žádné nemá. */
export const outletParams = (
  template: string,
  params: readonly ParamSpec[],
  values: ItemParams,
): readonly ParamSpec[] =>
  has(WITH_OUTLETS, template) && values['tap'] !== 'Bez' ? params.filter((x) => has(OUTLET_KEYS, x.key)) : [];

/** Ostatní míry: bez vývodů, výška tlačítka jen u WC s tlačítkem. */
export function bodyParams(
  template: string,
  params: readonly ParamSpec[],
  values: ItemParams,
): readonly ParamSpec[] {
  if (!has(WITH_OUTLETS, template)) return params;
  const hidden = (k: string) => has(OUTLET_KEYS, k) || (k === 'plate' && values['flush'] === 0);
  return params.filter((x) => !hidden(x.key));
}

/** Míry před vložením z Nábytek › Předmět: řádek Vývody tam není, proto s osou odpadu jako ve vydání 1. */
export function newParams(
  template: string,
  params: readonly ParamSpec[],
  values: ItemParams,
): readonly ParamSpec[] {
  const body = bodyParams(template, params, values);
  return params.filter((x) => x.key === 'drain' || body.includes(x));
}

const WORD: Readonly<Record<string, string>> = {
  ...{ supply: 'voda', portGap: 'rozteč', waste: 'odpad', drain: 'odpad' },
};

/** Souhrn řádku: „voda 580, rozteč 100, odpad 530“. */
export const outletNote = (params: readonly ParamSpec[], values: ItemParams): string =>
  [...params]
    .sort((a, b) => OUTLET_KEYS.indexOf(a.key) - OUTLET_KEYS.indexOf(b.key))
    .map((x) => `${WORD[x.key]} ${Math.round(Number(values[x.key]))}`)
    .join(', ');
