// Příkaz style.setStairSymbol (navrh-schodiste-2 část 5.2): půdorysná značka schodiště jako nastavení stylu
// pohledu – zlom, výstupní čára přes podestu, popis, čísla stupňů. Styl mění jen vzhled (základ 26, 27).
import type { Id } from '../../ids/index.ts';
import { setDisplay } from '../../model/update.ts';
import { STAIR_SYMBOL_FIELDS, type StairSymbol } from '../../stair/symbol.ts';
import { styleOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';

type Params = { styleId: Id; reset?: boolean } & Partial<StairSymbol>;

export const styleSetStairSymbol = defineCommand<Params>({
  name: 'style.setStairSymbol',
  label: 'Značka schodiště ve stylu',
  description:
    'Nastaví ve stylu styleId půdorysnou značku schodišť (platí pro všechny pohledy se stylem): breakLine ' +
    '(zlom), walkOverLanding (výstupní čára přes podestu), label (popis), numbers (čísla stupňů). Neuvedené ' +
    'položky zůstanou; reset = true vrátí výchozí podle ČSN 01 3420 (zlom se zalomením, výstupní čára po ' +
    'ramenech, n × h × b u každého ramene, čísla prvního a posledního stupně). Příklad: {styleId, breakLine: "double"}.',
  group: 'Zobrazení',
  params: S.object(
    { styleId: S.id, reset: { type: 'boolean', description: 'vrátit výchozí' }, ...STAIR_SYMBOL_FIELDS },
    ['styleId'],
  ),
  run(model, p) {
    const { styleId, reset, ...rest } = p;
    const style = styleOf(model, styleId);
    const { stairSymbol: old, ...plain } = style;
    const merged = { ...(reset ? {} : (old ?? {})), ...rest };
    const next = Object.keys(merged).length ? { ...plain, stairSymbol: merged } : plain;
    const d = model.display;
    return { model: setDisplay(model, { ...d, styles: { ...d.styles, [style.id]: next } }) };
  },
});
