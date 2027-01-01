// Přepínač `sada-okna` (rozhodnutí uživatele 2027-01-01): lišta ukazuje sadu okna, na které se dívám, a v rozhraní se
// sadě zobrazení říká všude „sada“ (dřív střídavě sada a styl). Po schválení zmizí: zůstane druhý text.
import { viewDiff, type DisplaySettings, type GraphicView, type ViewDiffEntry } from '@bim-light/core';
import { flag } from '../flags.ts';

export const sadaOkna = (): boolean => flag('sada-okna');

/** Popisek se slovem „styl“, se zapnutým přepínačem se slovem „sada“. */
export const slovo = (styl: string, sada: string): string => (sadaOkna() ? sada : styl);

/** Úpravy pohledu proti sadě k ukázání; jiná kombinace vrstev se bez přepínače neukazuje (jádro ji vrací vždy). */
export const shownDiff = (d: DisplaySettings, v: GraphicView): ViewDiffEntry[] =>
  viewDiff(d, v).filter((e) => sadaOkna() || e.part !== 'layerCombination');
