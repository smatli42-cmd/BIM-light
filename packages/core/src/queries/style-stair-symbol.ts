// Dotaz pro AI (navrh-schodiste-2 část 5.1, základ 15): půdorysná značka schodišť ve stylu nebo stylu pohledu –
// platné hodnoty, výchozí podle ČSN 01 3420 a české názvy voleb. Změna: příkaz style.setStairSymbol.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { DEFAULT_STAIR_SYMBOL, STAIR_SYMBOL_NAMES, stairSymbolOf } from '../stair/symbol.ts';
import { defineQuery } from './types.ts';

export const styleStairSymbol = defineQuery<{ styleId?: string; viewId?: string }, unknown>({
  name: 'style.stairSymbol',
  label: 'Značka schodiště ve stylu',
  description:
    'Půdorysná značka schodišť stylu styleId nebo stylu pohledu viewId: symbol (platné hodnoty – zlom, výstupní ' +
    'čára přes podestu, popis, čísla stupňů), defaults (výchozí podle ČSN 01 3420), names (české názvy voleb). ' +
    'Bez parametrů styl prvního pohledu. Změna: style.setStairSymbol.',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id, viewId: S.id }, []),
  run(m, p) {
    const view = p.viewId
      ? (m.views[p.viewId] ?? fail('not-found', `Pohled ${p.viewId} neexistuje`))
      : undefined;
    const styleId = p.styleId ?? view?.styleId ?? Object.values(m.views)[0]?.styleId ?? '';
    const style = m.display.styles[styleId] ?? fail('not-found', `Styl ${styleId} neexistuje`);
    return {
      styleId: style.id,
      styleName: style.name,
      symbol: stairSymbolOf(style),
      defaults: DEFAULT_STAIR_SYMBOL,
      names: STAIR_SYMBOL_NAMES,
    };
  },
});
