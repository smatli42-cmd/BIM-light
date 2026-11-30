// Název otvoru pro uživatele (připomínka uživatele 2026-11-30, okna 4): otvor s oknem = „Okno“, s dveřmi
// = „Dveře“ (podle typu výplně), nika = „Nika“, prázdný průchozí otvor = „Otvor“. Jedno místo pro nadpis
// info boxu, nabídku, stavový řádek, kartu při najetí i dotaz opening.list (AI vidí totéž co uživatel).
import type { Model } from '../model/types.ts';
import type { Opening } from './types.ts';

export type OpeningNameKind = 'window' | 'door' | 'niche' | 'opening';

const NAMES: Record<OpeningNameKind, readonly [string, string]> = {
  window: ['Okno', 'Okna'],
  door: ['Dveře', 'Dveře'],
  niche: ['Nika', 'Niky'],
  opening: ['Otvor', 'Otvory'],
};

/** Druh otvoru pro název: okno / dveře podle typu výplně, nika, nebo prázdný otvor. */
export function openingNameKind(model: Model, o: Opening): OpeningNameKind {
  if (o.kind === 'niche') return 'niche';
  const t = o.fill ? model.windowTypes[o.fill.typeId] : undefined;
  if (t) return t.kind === 'door' ? 'door' : 'window';
  return 'opening';
}

/** Název jednoho otvoru: Okno, Dveře, Nika, nebo Otvor. */
export const openingName = (model: Model, o: Opening): string => NAMES[openingNameKind(model, o)][0];

/** Nadpis pro výběr otvorů: jeden = název, víc stejných = množné číslo, smíšené = „Otvory“. */
export function openingsTitle(model: Model, ops: readonly Opening[]): string {
  const kinds = [...new Set(ops.map((o) => openingNameKind(model, o)))];
  const k = kinds.length === 1 ? (kinds[0] as OpeningNameKind) : 'opening';
  return NAMES[k][ops.length > 1 ? 1 : 0];
}
