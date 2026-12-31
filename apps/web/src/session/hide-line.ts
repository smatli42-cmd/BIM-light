// Skrýt čáru (docs/STAV-skryt-caru.md): stav nástroje a zobrazení skrytých čar v oknech. Skrytí samo je v modelu
// (view.hideLine), tady je jen volba rozsahu a které okno skryté čáry zrovna ukazuje – do projektu nepatří.
import {
  hiddenLineInfos,
  hiddenLinesOf,
  itemOf,
  kindName,
  type Drawing,
  type HiddenLineInfo,
  type Id,
  type LineExtent,
} from '@bim-light/core';
import { sectionDrawing, viewDrawing } from '../render/drawings.ts';
import type { Session } from './session.ts';

export interface HideLineState {
  extent: LineExtent;
  /** Okna, ve kterých jsou skryté čáry vidět i bez nástroje. */
  readonly shown: Set<Id>;
}

const STATES = new WeakMap<Session, HideLineState>();

export function hideLineState(s: Session): HideLineState {
  let st = STATES.get(s);
  if (!st) STATES.set(s, (st = { extent: 'line', shown: new Set() }));
  return st;
}

/** Kresba půdorysu nebo řezu z mezipaměti okna. */
export const lineDrawing = (s: Session, viewId: Id): Drawing =>
  s.model.sections[viewId] ? sectionDrawing(s, s.model, viewId) : viewDrawing(s, s.model, viewId);

/** Skryté čáry výkresu se stavem; kresba, která spadla celá, je nemá (okno ukáže hranice chyb). */
export function hiddenLinesIn(s: Session, viewId: Id): readonly HiddenLineInfo[] {
  if (!hiddenLinesOf(s.model, viewId).length) return [];
  try {
    return hiddenLineInfos(s.model, viewId, lineDrawing(s, viewId));
  } catch {
    return [];
  }
}

/** Ukazuje okno skryté čáry? Vždy s nástrojem Skrýt čáru a při Odhalit, jinak podle štítku okna. */
export const showsHiddenLines = (s: Session, viewId: Id): boolean =>
  s.tool.id === 'hideLine' || s.screen.reveal || hideLineState(s).shown.has(viewId);

export function toggleHiddenLines(s: Session, viewId: Id) {
  const { shown } = hideLineState(s);
  if (!shown.delete(viewId)) shown.add(viewId);
  s.changed();
}

/** Vrátí skryté čáry; bez `ids` všechny. */
export const unhideLines = (s: Session, viewId: Id, ids?: readonly Id[]): boolean =>
  s.run('view.unhideLines', ids ? { viewId, lineIds: [...ids] } : { viewId }).ok;

/** „Stěna – obrys, 2,00 m“; čára více prvků má jména všech. */
export function hiddenLineLabel(s: Session, i: HiddenLineInfo): string {
  const names = i.line.parts.map((p) => {
    const it = itemOf(s.model, p.elementId);
    return it ? kindName(it.kind)[0] : 'Smazaný prvek';
  });
  const metres = (i.length / 1000).toLocaleString('cs-CZ', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${[...new Set(names)].join(' + ')} – ${i.line.parts[0]?.role ?? 'čára'}, ${metres} m`;
}
