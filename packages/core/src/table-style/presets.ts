// Styly, které jsou v programu (maketa „Vzhled výkazu“, schváleno 2. 1. 2027). Výchozí = jak se výkazy kreslily dosud:
// pera a výšky písma bere z grafiky listu, proto se do projektu neukládá a nedá se přepsat. Ostatní se v projektu objeví,
// až když je uživatel změní (záznam se stejným id).
import type { Id } from '../ids/index.ts';
import type { SheetLook } from '../sheet/look.ts';
import type { TableLine, TableLineKey, TablePart, TablePartLook, TableRowKind, TableStyle } from './types.ts';

export const DEFAULT_TABLE_STYLE: Id = 'tabulka-vychozi';

const PART: TablePartLook = {
  font: null,
  size: 2.5,
  bold: false,
  italic: false,
  upper: false,
  spacing: 0,
  color: null,
  fill: null,
  align: null,
  valign: 'middle',
};
export const NO_LINE: TableLine = { pen: null, lineType: 'solid', color: null };
const line = (pen: number, color: string | null = null): TableLine => ({ pen, lineType: 'solid', color });

interface Preset {
  readonly id: Id;
  readonly name: string;
  readonly font: string;
  readonly parts: Partial<Record<TablePart, Partial<TablePartLook>>>;
  readonly lines: Partial<Record<TableLineKey, TableLine>>;
  readonly heights: Record<TableRowKind, number>;
  readonly pad: number;
  readonly zebra?: string;
}

const style = (p: Preset): TableStyle => {
  const part = (k: TablePart): TablePartLook => ({ ...PART, font: p.font, ...p.parts[k] });
  const own = (k: TableLineKey): TableLine => p.lines[k] ?? NO_LINE;
  return {
    id: p.id,
    name: p.name,
    parts: {
      title: part('title'),
      head: part('head'),
      side: part('side'),
      row: part('row'),
      group: part('group'),
      total: part('total'),
    },
    lines: {
      outer: own('outer'),
      head: own('head'),
      side: own('side'),
      col: own('col'),
      row: own('row'),
      total: own('total'),
    },
    bottomLine: null,
    heights: p.heights,
    pad: p.pad,
    leading: 1.7,
    zebra: p.zebra ?? null,
    title: 'own',
    unitHeadLeft: false,
    columns: {},
  };
};

/** Předvolby z makety; písma, která program nemá, nahradila podobná z nabídky. */
const PRESETS: readonly TableStyle[] = [
  style({
    id: 'tabulka-technicky',
    name: 'Technický',
    font: 'Arial',
    parts: {
      title: { size: 4, bold: true },
      head: { bold: true },
      group: { bold: true },
      total: { bold: true },
    },
    lines: { outer: line(5), head: line(4), side: line(2), col: line(2), row: line(2), total: line(4) },
    heights: { head: 7, row: 6, group: 6.5, total: 7 },
    pad: 1.5,
  }),
  style({
    id: 'tabulka-jen-linky',
    name: 'Jen linky',
    font: 'Segoe UI',
    parts: {
      title: { size: 5 },
      head: { size: 2, color: '#666666' },
      side: { bold: true },
      group: { bold: true },
      total: { bold: true },
    },
    lines: { head: line(5), row: line(1, '#999999'), total: line(5) },
    heights: { head: 7, row: 7, group: 9, total: 8 },
    pad: 1,
  }),
  style({
    id: 'tabulka-tmave-zahlavi',
    name: 'Tmavé záhlaví',
    font: 'Calibri',
    parts: {
      title: { size: 4, bold: true },
      head: { bold: true, color: '#ffffff', fill: '#26323f' },
      side: { bold: true },
      group: { bold: true, fill: '#dde3e8' },
      total: { bold: true, fill: '#eef1f4' },
    },
    lines: { row: line(1, '#a8b2bc'), total: line(4, '#26323f') },
    heights: { head: 8, row: 6.5, group: 6.5, total: 8 },
    pad: 2,
  }),
  style({
    id: 'tabulka-knizni',
    name: 'Knižní',
    font: 'Times New Roman',
    parts: {
      title: { size: 5, italic: true },
      head: { italic: true },
      group: { size: 2, upper: true, spacing: 0.25 },
      total: { bold: true },
    },
    lines: { head: line(2), total: line(2) },
    heights: { head: 8, row: 6.5, group: 9, total: 8 },
    pad: 2,
    zebra: '#f4f1ea',
  }),
];

/** Dosavadní vzhled výkazů: řádek dvě výšky písma, odsazení 0,6 a řádkování 1,5 výšky písma. */
function defaultStyle(look: SheetLook): TableStyle {
  const h = look.g.valueHeight;
  const part = (bold: boolean, size = h): TablePartLook => ({ ...PART, size, bold, valign: null });
  const own = (pen: number): TableLine => ({ pen, lineType: look.grid.lineType, color: null });
  const [block, grid] = [own(look.g.blockPen), own(look.g.gridPen)];
  const row = h * 2;
  return {
    id: DEFAULT_TABLE_STYLE,
    name: 'Výchozí',
    parts: {
      title: part(true, look.g.titleHeight),
      head: part(true),
      side: part(false),
      row: part(false),
      group: part(true),
      total: part(true),
    },
    lines: { outer: block, head: block, side: grid, col: grid, row: grid, total: grid },
    bottomLine: grid,
    heights: { head: row, row, group: row, total: row },
    pad: h * 0.6,
    leading: 1.5,
    zebra: null,
    title: 'sheet',
    unitHeadLeft: true,
    columns: {},
  };
}

/** Styly z programu v pořadí galerie; Výchozí podle grafiky listu projektu. */
export const builtInStyles = (look: SheetLook): readonly TableStyle[] => [...PRESETS, defaultStyle(look)];

export const PRESET_IDS: ReadonlySet<Id> = new Set(PRESETS.map((p) => p.id));
