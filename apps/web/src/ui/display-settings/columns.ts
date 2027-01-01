// Sloupce okna Nastavení zobrazení (návrh nastavení zobrazení 4, etapy NZ1–NZ2): styly vedle sebe, aktivní
// pohled, nebo tovární hodnoty podrobností. Hlavička sloupce stylu ukazuje, z čeho se styl skládá (předloha
// podrobnosti, měřítko, kombinace vrstev, výchozí fáze); styly v pořadí přepínače sad. Nabídku stylu
// (vlastnosti a správa) otevře název sloupce (SP1, StyleOptions.tsx a StyleManage.tsx).
import { unlockPlace } from '../infopanel/saved-view.tsx';
import {
  DETAIL_NAMES,
  orderedStyles,
  styleOfView,
  type GraphicView,
  type ItemDetail,
  type Model,
} from '@bim-light/core';
import { shownDiff, slovo } from '../../session/sada-okna.ts';

export type ColumnMode = 'styles' | 'view' | 'details';

/** Pohled sloupce „Tento pohled“: půdorys, nebo řez / pohled na fasádu (oba mají místní úpravy). */
export type TableView = GraphicView & { readonly id: string };

/** Kam sloupec zapisuje: tabulka projektu (jen významy čar), styl, místní úprava pohledu; podrobnost jen čte. */
export type ColumnTarget =
  | { readonly kind: 'project' }
  | { readonly kind: 'style'; readonly styleId: string }
  | { readonly kind: 'view'; readonly viewId: string; readonly styleId: string }
  | { readonly kind: 'detail'; readonly detail: ItemDetail };

export interface Column {
  /** Klíč výběru: „project“, id stylu, „view“, nebo „detail-<podrobnost>“. */
  readonly id: string;
  /** Nadpis sloupce (a název do testů): „Tabulka projektu“, název stylu, „Tento pohled“, „hrubá“. */
  readonly name: string;
  readonly hint: string;
  /** Řádky pod nadpisem: z čeho se styl skládá, styl pohledu… */
  readonly info: readonly string[];
  readonly target: ColumnTarget;
  /** Jde do sloupce zapisovat (tovární hodnoty podrobností zatím ne – NZ7). */
  readonly editable: boolean;
  /**
   * Pohled: počet položek upravených oproti stylu, jiné místní úpravy (vrstvy, podrobnost…) a celkový počet
   * úprav z výčtu jádra (view.diff, štítek „upraveno oproti stylu (N)“).
   */
  readonly changes?: { readonly items: number; readonly other: boolean; readonly total: number };
  /** Pohled zamčený „přesně podle stylu“ (sloupec je jen ke čtení). */
  readonly locked?: boolean;
}

export const DETAILS: readonly ItemDetail[] = ['coarse', 'medium', 'fine'];

/** Místní úpravy pohledu mimo položky (vrstvy, podrobnost, kombinace přepisů, grafika kategorií). */
function otherLocal(view: TableView): boolean {
  const { items: _items, ...rest } = view.local;
  return Object.values(rest).some((v) => v !== undefined && (typeof v !== 'object' || Object.keys(v).length));
}

export function styleColumns(model: Model): Column[] {
  const d = model.display;
  return orderedStyles(d).map((s) => ({
    id: s.id,
    name: s.name,
    hint: slovo(
      'Styl: úprava platí ve všech pohledech a řezech s tímto stylem',
      'Sada: úprava platí ve všech pohledech a řezech v této sadě',
    ),
    info: [
      `předloha: ${DETAIL_NAMES[s.detail]}`,
      `1:${s.defaultScale}`,
      `vrstvy: ${d.layerCombinations[s.layerCombinationId]?.name ?? '–'}`,
      ...(s.phaseFilterId ? [`fáze: ${d.overrideCombinations[s.phaseFilterId]?.name ?? '–'}`] : []),
      ...(s.hidden ? [slovo('skrytý v přepínači', 'skrytá v nabídce')] : []),
    ],
    target: { kind: 'style', styleId: s.id },
    editable: true,
  }));
}

export function viewColumn(model: Model, view: TableView): Column {
  const style = styleOfView(model.display, view);
  const locked = model.views[view.id]?.locked === true;
  return {
    id: 'view',
    name: 'Tento pohled',
    hint: locked
      ? `${view.name} je zamčený na ${slovo('styl', 'sadu')} ${style.name} – odemkněte ho (${unlockPlace()}), nebo upravte ${slovo('styl', 'sadu')}`
      : `${view.name} · ${slovo('styl', 'sada')} ${style.name} + místní úprava`,
    info: [
      view.name,
      `${slovo('styl', 'sada')} ${style.name}`,
      ...(locked ? [`🔒 přesně podle ${slovo('stylu', 'sady')}`] : []),
    ],
    target: { kind: 'view', viewId: view.id, styleId: style.id },
    editable: !locked,
    locked,
    changes: {
      items: Object.keys(view.local.items ?? {}).length,
      other: otherLocal(view),
      total: shownDiff(model.display, view).length,
    },
  };
}

export const detailColumns = (): Column[] =>
  DETAILS.map((detail) => ({
    id: `detail-${detail}`,
    name: DETAIL_NAMES[detail],
    hint: slovo(
      'Tovární hodnoty podrobnosti: předloha, ze které styl vychází (úprava v projektu přijde později)',
      'Tovární hodnoty podrobnosti: předloha, ze které sada vychází (úprava v projektu přijde později)',
    ),
    info: ['tovární hodnoty'],
    target: { kind: 'detail', detail },
    editable: false,
  }));

export function columnsFor(model: Model, view: TableView, mode: ColumnMode): Column[] {
  if (mode === 'view') return [viewColumn(model, view)];
  if (mode === 'details') return detailColumns();
  return styleColumns(model);
}
