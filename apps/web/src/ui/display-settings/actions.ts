// Zápis z okna Nastavení zobrazení: vždy jeden příkaz registru (základy 6, 15) – stejný, jaký pošle AI.
// Položky: display.setItems / display.resetItems; významy čar: display.setLineMeanings.
import { LINE_MEANING_KEYS } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { MEANINGS_GROUP, type Column, type ColumnTarget, type Row } from './table-model.ts';

/** Úprava buňky: null = výchozí (hodnota z nižšího patra). */
export interface CellPatch {
  readonly visible?: boolean | null;
  readonly pen?: number | string | null;
  readonly lineType?: string | null;
}

const itemTarget = (t: ColumnTarget) =>
  t.kind === 'view' ? { viewId: t.viewId } : t.kind === 'style' ? { styleId: t.styleId } : null;

/** Změna jedné buňky; `patch` null = celá buňka na výchozí. */
export function setCell(s: Session, col: Column, row: Row, patch: CellPatch | null) {
  if (row.kind === 'meaning') {
    const styleId = col.target.kind === 'style' ? { styleId: col.target.styleId } : {};
    return s.run('display.setLineMeanings', { ...styleId, meanings: { [row.key]: patch } });
  }
  const target = itemTarget(col.target);
  return target && s.run('display.setItems', { ...target, items: { [row.key]: patch } });
}

/** Obnovit výchozí u celé skupiny ve sloupci (styl, pohled, nebo významy čar projektu). */
export function resetGroup(s: Session, col: Column, group: string) {
  const t = col.target;
  if (group === MEANINGS_GROUP) {
    if (t.kind === 'style')
      return s.run('display.resetItems', { styleId: t.styleId, keys: [], lineMeanings: true });
    const meanings = Object.fromEntries(LINE_MEANING_KEYS.map((k) => [k, null]));
    return t.kind === 'project' ? s.run('display.setLineMeanings', { meanings }) : null;
  }
  const target = itemTarget(t);
  return target && s.run('display.resetItems', { ...target, group });
}

/** Obnovit výchozí u všech položek sloupce (u stylu i významy čar). */
export function resetColumn(s: Session, col: Column) {
  const target = itemTarget(col.target);
  return target && s.run('display.resetItems', { ...target, lineMeanings: true });
}
