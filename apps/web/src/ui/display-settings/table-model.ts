// Model tabulky okna Nastavení zobrazení (návrh nastavení zobrazení 4, etapy NZ1–NZ2): řádky = významy čar
// nebo položky kresby jedné skupiny, sloupce = styly vedle sebe, aktivní pohled, nebo tovární hodnoty
// podrobností (columns.ts). Vše se generuje z katalogu jádra (základ 15: styleItemRows / viewItemRows /
// detailItemRows / meaningRows) – okno nezná žádnou položku jménem.
import {
  DRAW_ITEM_GROUPS,
  FINISH_GROUP,
  HATCH_GROUP,
  detailItemRows,
  meaningRows,
  styleItemRows,
  viewItemRows,
  type ItemOption,
  type ItemRow,
  type LineType,
  type MeaningRow,
  type Model,
  type OptionValue,
  type PenRef,
  type Reason,
} from '@bim-light/core';
import { columnsFor, styleColumns, type Column, type ColumnMode, type TableView } from './columns.ts';
import { slovo } from '../../session/sada-okna.ts';

export type { Column, ColumnMode, ColumnTarget, TableView } from './columns.ts';

/** Název skupiny významů čar v levém seznamu (první řádek, před skupinami položek). */
export const MEANINGS_GROUP = 'Významy čar';

export interface Cell {
  readonly visible: boolean;
  /** Položka má čáru (jde nastavit pero, typ čáry a barvu); jinak jen vidět / skrýt a volby. */
  readonly hasLine: boolean;
  readonly pen: number | PenRef;
  readonly lineType: LineType | 'element';
  /** null = barva prvku. */
  readonly color: string | null;
  readonly options: Readonly<Record<string, OptionValue>>;
  /** Hodnota je v tomto sloupci uložená (liší se od výchozí). */
  readonly modified: boolean;
  /** Co je ve sloupci uložené – pro pole „výchozí“ v detailu. */
  readonly stored: {
    readonly visible?: boolean;
    readonly pen?: number | PenRef;
    readonly lineType?: string;
    readonly color?: string;
    readonly options?: Readonly<Record<string, OptionValue>>;
  };
  readonly why: {
    readonly visible?: Reason;
    readonly pen: Reason;
    readonly lineType: Reason;
    readonly color?: Reason;
    readonly options?: Readonly<Record<string, Reason>>;
  };
}

export interface Row {
  readonly key: string;
  readonly kind: 'item' | 'meaning';
  readonly label: string;
  readonly description: string;
  /** Jde skrýt; false u významů čar a položek jen s volbami (písmo výkresu). */
  readonly canHide: boolean;
  /** Vlastní volby položky z katalogu (pole v detailu se generují z popisu). */
  readonly options: Readonly<Record<string, ItemOption>>;
  readonly cells: readonly Cell[];
}

export interface Table {
  readonly groups: readonly string[];
  readonly columns: readonly Column[];
  readonly rows: readonly Row[];
}

const values = <T>(parts: Readonly<Record<string, { value: T; why: Reason }>>, pick: 'value' | 'why') =>
  Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, p[pick]]));

const itemCell = (r: ItemRow): Cell => ({
  visible: r.spec.visible.value,
  hasLine: r.def.line !== undefined,
  pen: r.spec.pen.value,
  lineType: r.spec.lineType.value,
  color: r.spec.color.value,
  options: values(r.spec.options, 'value') as Record<string, OptionValue>,
  modified: r.stored !== undefined,
  stored: r.stored ?? {},
  why: {
    visible: r.spec.visible.why,
    pen: r.spec.pen.why,
    lineType: r.spec.lineType.why,
    color: r.spec.color.why,
    options: values(r.spec.options, 'why') as Record<string, Reason>,
  },
});

const meaningCell = (r: MeaningRow, stored: Cell['stored']): Cell => ({
  visible: true,
  hasLine: true,
  pen: r.pen,
  lineType: r.lineType,
  color: null,
  options: {},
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
      hint: slovo(
        'Platí ve všech stylech, které význam nemají jinak',
        'Platí ve všech sadách, které význam nemají jinak',
      ),
      info: [slovo('všechny styly', 'všechny sady')],
      target: { kind: 'project' },
      editable: true,
    },
    ...styleColumns(model),
  ];
  const perColumn = [meaningRows(d), ...styles.map((s) => meaningRows(d, s))];
  const rows = (perColumn[0] ?? []).map((first, i): Row => ({
    key: first.def.key,
    kind: 'meaning',
    label: first.def.label,
    description: first.def.description,
    canHide: false,
    options: {},
    cells: perColumn.map((col, c) => {
      const r = col[i] as MeaningRow;
      const style = c > 0 ? styles[c - 1] : undefined;
      const own = r.modified ? { pen: r.pen, lineType: r.lineType } : {};
      return meaningCell(r, style ? (style.lineMeanings?.[r.def.key] ?? {}) : own);
    }),
  }));
  return { columns, rows };
}

function rowsOf(model: Model, view: TableView, col: Column): ItemRow[] {
  const d = model.display;
  const t = col.target;
  if (t.kind === 'view') return viewItemRows(d, view);
  if (t.kind === 'detail') return detailItemRows(d, t.detail);
  const style = t.kind === 'style' ? d.styles[t.styleId] : undefined;
  return style ? styleItemRows(d, style) : [];
}

function itemTable(model: Model, view: TableView, mode: ColumnMode, group: string) {
  const columns = columnsFor(model, view, mode);
  const perColumn = columns.map((c) => rowsOf(model, view, c));
  const rows = (perColumn[0] ?? []).flatMap((first, i): Row[] =>
    first.def.group !== group && !first.def.alsoIn?.includes(group)
      ? []
      : [
          {
            key: first.def.key,
            kind: 'item',
            // Položka cizí skupiny (povrchová šrafa stěny ve skupině Šrafy) nese název své skupiny.
            label: first.def.group === group ? first.def.label : `${first.def.group} – ${first.def.label}`,
            description: first.def.description,
            canHide: !first.def.always,
            options: first.def.options ?? {},
            cells: perColumn.map((col) => itemCell(col[i] as ItemRow)),
          },
        ],
  );
  return { columns, rows };
}

/** Tabulka pro vybranou skupinu; významy čar mají vždy sloupce Projekt + styly. */
export function displayTable(
  model: Model,
  view: TableView,
  mode: ColumnMode,
  group: string,
  /** Skupiny Šrafy a Úpravy povrchů (H1c; false je skryje). */
  hatches = true,
): Table {
  const groups = [
    MEANINGS_GROUP,
    ...DRAW_ITEM_GROUPS.filter((g) => hatches || (g !== HATCH_GROUP && g !== FINISH_GROUP)),
  ];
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
