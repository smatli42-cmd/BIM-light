// Vývody u zařizovacího předmětu (docs/navrh-zarizovaci-predmety.md, Z3): které míry šablony patří do řádku Vývody a kdy se
// ukážou. Bez přepínače vypadají panely jako před etapou Z3.
import { type ItemParams, type ParamSpec } from '@bim-light/core';
import { flag } from '../flags.ts';

/** Míry přidané etapou Z3; míra `drain` (osa odpadu) je starší. */
const NEW_KEYS = ['supply', 'portGap', 'waste', 'plate'];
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
  flag('zarizovaci-predmety') && has(WITH_OUTLETS, template) && values['tap'] !== 'Bez'
    ? params.filter((x) => has(OUTLET_KEYS, x.key))
    : [];

/** Ostatní míry: bez vývodů, výška tlačítka jen u WC s tlačítkem. */
export function bodyParams(
  template: string,
  params: readonly ParamSpec[],
  values: ItemParams,
): readonly ParamSpec[] {
  if (!has(WITH_OUTLETS, template)) return params;
  const on = flag('zarizovaci-predmety');
  const hidden = (k: string) =>
    on ? has(OUTLET_KEYS, k) || (k === 'plate' && values['flush'] === 0) : has(NEW_KEYS, k);
  return params.filter((x) => !hidden(x.key));
}

/** Míry dílu v sestavě (řádek Vývody tam není): bez přepínače jen ty z doby před Z3. */
export const partParams = (
  template: string,
  params: readonly ParamSpec[],
  values: ItemParams,
): readonly ParamSpec[] => (flag('zarizovaci-predmety') ? params : bodyParams(template, params, values));

const WORD: Readonly<Record<string, string>> = {
  ...{ supply: 'voda', portGap: 'rozteč', waste: 'odpad', drain: 'odpad' },
};

/** Souhrn řádku: „voda 580, rozteč 100, odpad 530“. */
export const outletNote = (params: readonly ParamSpec[], values: ItemParams): string =>
  [...params]
    .sort((a, b) => OUTLET_KEYS.indexOf(a.key) - OUTLET_KEYS.indexOf(b.key))
    .map((x) => `${WORD[x.key]} ${Math.round(Number(values[x.key]))}`)
    .join(', ');
