// Zápis z okna Nastavení zobrazení: vždy jeden příkaz registru (základy 6, 15) – stejný, jaký pošle AI.
// Položky: display.setItems / display.resetItems; významy čar: display.setLineMeanings; nový styl:
// style.create (kopie stylu) a style.saveFromView (pohled i s místní úpravou).
import { LINE_MEANING_KEYS, type OptionValue } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { MEANINGS_GROUP, type Column, type ColumnTarget, type Row } from './table-model.ts';
import { slovo } from '../../session/sada-okna.ts';

/** Úprava buňky: null = výchozí (hodnota z nižšího patra). */
export interface CellPatch {
  readonly visible?: boolean | null;
  readonly pen?: number | string | null;
  readonly lineType?: string | null;
  readonly color?: string | null;
  readonly options?: Readonly<Record<string, OptionValue | null>>;
}

const itemTarget = (t: ColumnTarget) =>
  t.kind === 'view' ? { viewId: t.viewId } : t.kind === 'style' ? { styleId: t.styleId } : null;

/** Změna jedné buňky; `patch` null = celá buňka na výchozí. Sloupec podrobnosti je jen ke čtení. */
export function setCell(s: Session, col: Column, row: Row, patch: CellPatch | null) {
  if (!col.editable) return null;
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
  const t = col.target;
  if (t.kind === 'view') return s.run('display.resetItems', { viewId: t.viewId });
  return t.kind === 'style' ? s.run('display.resetItems', { styleId: t.styleId, lineMeanings: true }) : null;
}

/** Obnovit řádek položky ve všech stylech najednou (jeden krok Zpět). */
export const resetRowInStyles = (s: Session, row: Row) =>
  row.kind === 'item' ? s.run('display.resetItems', { keys: [row.key], allStyles: true }) : null;

/** Položka nabídky v hlavičce sloupce. */
export interface ColumnAction {
  readonly id: string;
  readonly label: string;
  readonly title: string;
  /** Otázka před provedením (návrat nebo potřebný název); null = rovnou. */
  readonly ask: 'name' | 'confirm' | null;
  run(s: Session, name: string): unknown;
}

/**
 * Nabídka hlavičky sloupce. Styl: uložit jako nový styl (kopie), obnovit vše. Pohled: uložit jako nový styl
 * (i s místní úpravou), vrátit položky k stylu. Vlastnosti a správu stylu (SP1) má nabídka pod názvem stylu
 * (StyleOptions.tsx, StyleManage.tsx).
 */
export function columnActions(col: Column): ColumnAction[] {
  const t = col.target;
  if (t.kind === 'style')
    return [
      {
        id: 'save-as',
        label: slovo('Uložit jako nový styl…', 'Uložit jako novou sadu…'),
        title: slovo(
          'Kopie stylu se všemi úpravami a vlastní kombinací vrstev',
          'Kopie sady se všemi úpravami a vlastní kombinací vrstev',
        ),
        ask: 'name',
        run: (s, name) => s.run('style.create', { name, fromStyleId: t.styleId }),
      },
      {
        id: 'reset',
        label: slovo('Obnovit výchozí – celý styl', 'Obnovit výchozí – celá sada'),
        title: slovo(
          'Smaže všechny úpravy položek kresby a významů čar ve stylu',
          'Smaže všechny úpravy položek kresby a významů čar v sadě',
        ),
        ask: 'confirm',
        run: (s) => resetColumn(s, col),
      },
    ];
  if (t.kind !== 'view') return [];
  return [
    {
      id: 'save-as',
      label: slovo('Uložit jako nový styl…', 'Uložit jako novou sadu…'),
      title: slovo(
        'Styl pohledu i s místní úpravou; pohled ho začne používat',
        'Sada pohledu i s místní úpravou; pohled ji začne používat',
      ),
      ask: 'name',
      run: (s, name) => s.run('style.saveFromView', { viewId: t.viewId, name }),
    },
    {
      id: 'reset',
      label: slovo('Vrátit položky k stylu', 'Vrátit položky k sadě'),
      title: 'Smaže místní úpravy položek kresby v tomto pohledu',
      ask: null,
      run: (s) => resetColumn(s, col),
    },
  ];
}
