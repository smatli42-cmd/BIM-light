// Model tabulky okna Nastavení zobrazení (návrh nastavení zobrazení 4, etapa NZ1): řádky = významy čar nebo
// položky kresby jedné skupiny, sloupce = projekt a styly vedle sebe, nebo aktivní pohled. Vše se generuje
// z katalogu jádra (základ 15: styleItemRows / viewItemRows / meaningRows) – okno nezná žádnou položku jménem.
import {
  DETAIL_NAMES,
  DRAW_ITEM_GROUPS,
  meaningRows,
  styleItemRows,
  styleOfView,
  viewItemRows,
  type ItemRow,
  type LineType,
  type MeaningRow,
  type Model,
  type PenRef,
  type GraphicView,
  type Reason,
} from '@bim-light/core';

/** Název skupiny významů čar v levém seznamu (první řádek, před skupinami položek). */
export const MEANINGS_GROUP = 'Významy čar';

export type ColumnMode = 'styles' | 'view';

/** Pohled sloupce „Tento pohled“: půdorys, nebo řez / pohled na fasádu (oba mají místní úpravy). */
export type TableView = GraphicView & { readonly id: string };

/** Kam sloupec zapisuje: tabulka projektu (jen významy čar), styl, nebo místní úprava pohledu. */
export type ColumnTarget =
  | { readonly kind: 'project' }
  | { readonly kind: 'style'; readonly styleId: string }
  | { readonly kind: 'view'; readonly viewId: string };

export interface Column {
  /** Klíč výběru: „project“, id stylu, nebo „view“. */
  readonly id: string;
  /** Nadpis sloupce (a název do testů): „Tabulka projektu“, název stylu, „Tento pohled“. */
  readonly name: string;
  readonly hint: string;
  readonly target: ColumnTarget;
}

export interface Cell {
  readonly visible: boolean;
  /** Položka má čáru (jde nastavit pero a typ čáry); jinak jen vidět / skrýt. */
  readonly hasLine: boolean;
  readonly pen: number | PenRef;
  readonly lineType: LineType | 'element';
  readonly color: string | null;
  /** Hodnota je v tomto sloupci uložená (liší se od výchozí). */
  readonly modified: boolean;
  /** Co je ve sloupci uložené – pro pole „výchozí“ v detailu. */
  readonly stored: { readonly visible?: boolean; readonly pen?: number | PenRef; readonly lineType?: string };
  readonly why: { readonly visible?: Reason; readonly pen: Reason; readonly lineType: Reason };
}

export interface Row {
  readonly key: string;
  readonly kind: 'item' | 'meaning';
  readonly label: string;
  readonly description: string;
  readonly cells: readonly Cell[];
}

export interface Table {
  readonly groups: readonly string[];
  readonly columns: readonly Column[];
  readonly rows: readonly Row[];
}

const itemCell = (r: ItemRow): Cell => ({
  visible: r.spec.visible.value,
  hasLine: r.def.line !== undefined,
  pen: r.spec.pen.value,
  lineType: r.spec.lineType.value,
  color: r.spec.color.value,
  modified: r.stored !== undefined,
  stored: r.stored ?? {},
  why: { visible: r.spec.visible.why, pen: r.spec.pen.why, lineType: r.spec.lineType.why },
});

const meaningCell = (r: MeaningRow, stored: Cell['stored']): Cell => ({
  visible: true,
  hasLine: true,
  pen: r.pen,
  lineType: r.lineType,
  color: null,
  modified: r.modified,
  stored,
  why: r.why,
});

function meaningTable(model: Model): Pick<Table, 'columns' | 'rows'> {
  const d = model.display;
  const styles = Object.values(d.styles);
  const columns: Column[] = [
    {
      id: 'project',
      name: 'Tabulka projektu',
      hint: 'Platí ve všech stylech, které význam nemají jinak',
      target: { kind: 'project' },
    },
    ...styles.map((s): Column => ({
      id: s.id,
      name: s.name,
      hint: 'Styl: jen to, co má jinak než tabulka projektu',
      target: { kind: 'style', styleId: s.id },
    })),
  ];
  const perColumn = [meaningRows(d), ...styles.map((s) => meaningRows(d, s))];
  const rows = (perColumn[0] ?? []).map((first, i): Row => ({
    key: first.def.key,
    kind: 'meaning',
    label: first.def.label,
    description: first.def.description,
    cells: perColumn.map((col, c) => {
      const r = col[i] as MeaningRow;
      const style = c > 0 ? styles[c - 1] : undefined;
      const own = r.modified ? { pen: r.pen, lineType: r.lineType } : {};
      return meaningCell(r, style ? (style.lineMeanings?.[r.def.key] ?? {}) : own);
    }),
  }));
  return { columns, rows };
}

function itemTable(
  model: Model,
  view: TableView,
  mode: ColumnMode,
  group: string,
): Pick<Table, 'columns' | 'rows'> {
  const d = model.display;
  const styles = Object.values(d.styles);
  const columns: Column[] =
    mode === 'view'
      ? [
          {
            id: 'view',
            name: 'Tento pohled',
            hint: `${view.name} · styl ${styleOfView(d, view).name} + místní úprava`,
            target: { kind: 'view', viewId: view.id },
          },
        ]
      : styles.map((s) => ({
          id: s.id,
          name: s.name,
          hint: `předloha: ${DETAIL_NAMES[s.detail]} podrobnost`,
          target: { kind: 'style', styleId: s.id },
        }));
  const perColumn = mode === 'view' ? [viewItemRows(d, view)] : styles.map((s) => styleItemRows(d, s));
  const rows = (perColumn[0] ?? []).flatMap((first, i): Row[] =>
    first.def.group !== group
      ? []
      : [
          {
            key: first.def.key,
            kind: 'item',
            label: first.def.label,
            description: first.def.description,
            cells: perColumn.map((col) => itemCell(col[i] as ItemRow)),
          },
        ],
  );
  return { columns, rows };
}

/** Tabulka pro vybranou skupinu; významy čar mají vždy sloupce Projekt + styly. */
export function displayTable(model: Model, view: TableView, mode: ColumnMode, group: string): Table {
  const groups = [MEANINGS_GROUP, ...DRAW_ITEM_GROUPS];
  const body = group === MEANINGS_GROUP ? meaningTable(model) : itemTable(model, view, mode, group);
  return { groups, ...body };
}

/** Řádky po filtru „jen upravené“ a hledání v názvu a popisu. */
export function filterRows(rows: readonly Row[], query: string, onlyModified: boolean): Row[] {
  const q = query.trim().toLocaleLowerCase('cs');
  return rows.filter(
    (r) =>
      (!onlyModified || r.cells.some((c) => c.modified)) &&
      (!q || `${r.label} ${r.description}`.toLocaleLowerCase('cs').includes(q)),
  );
}
