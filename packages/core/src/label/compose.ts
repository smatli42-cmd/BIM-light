// Skládání řádků popisky z hodnot prvku (docs/navrh-editor-popisek.md 3.2): prázdné pole zmizí s předponou,
// příponou a oddělovačem vedle sebe; řádek, který by zůstal prázdný, zmizí celý i s pevným textem.
import { formatCell, type ScheduleField } from '../schedule/fields.ts';
import type { ScheduleRow } from '../schedule/types.ts';
import { isEmptyValue, meetsCondition } from './condition.ts';
import { groupThousands } from '../dimension/format.ts';
import { LABEL_TARGET_DEFS, labelField } from './fields.ts';
import {
  isClosedShape,
  labelTextHeight,
  type LabelFieldPart,
  type LabelRow,
  type LabelTarget,
  type LabelType,
  type LengthUnit,
  type RowPlace,
} from './types.ts';

/** Hotový řádek popisky; `row` = pořadí řádku v typu. */
export interface LabelLine {
  readonly row: number;
  readonly text: string;
  readonly place: 'in' | RowPlace;
  /** Výška písma v mm na papíře. */
  readonly height: number;
  readonly bold: boolean;
}

/** Popiska bez jediného údaje: chybějící označení má být vidět na obrazovce i v tisku. */
export const EMPTY_LABEL = '?';
const DASH = '–';
const MM: Readonly<Record<LengthUnit, number>> = { mm: 1, cm: 10, m: 1000 };
const isLength = (unit: string): unit is LengthUnit => unit in MM;

/** Jde u pole volit jednotka délky? */
export const hasLengthUnit = (f: ScheduleField | undefined): boolean => !!f && isLength(f.unit);

function plainValue(
  target: LabelTarget,
  f: ScheduleField,
  p: LabelFieldPart,
  v: ScheduleRow[string],
): string {
  if (typeof v !== 'number') return formatCell(f, v);
  const change = p.unit && isLength(f.unit) && p.unit !== f.unit;
  const value = change ? (v * MM[f.unit as LengthUnit]) / MM[p.unit as LengthUnit] : v;
  // Bez zadaných míst: jednotka projektu má místa výkazu, centimetry jedno a metry dvě.
  const fallback = change ? { mm: 0, cm: 1, m: 2 }[p.unit as LengthUnit] : f.decimals;
  const plain = formatCell({ ...f, decimals: p.decimals ?? fallback }, value);
  return (p.thousands ?? LABEL_TARGET_DEFS[target].thousands) ? groupThousands(plain) : plain;
}

/** Text pole i s předponou a příponou; '' = prázdný údaj. */
export function fieldText(target: LabelTarget, p: LabelFieldPart, values: ScheduleRow): string {
  const f = labelField(target, p.field);
  const v = values[p.field];
  if (!f || v === undefined || isEmptyValue(v)) return '';
  const raw = plainValue(target, f, p, v);
  const cased =
    p.case === 'upper' ? raw.toLocaleUpperCase('cs') : p.case === 'lower' ? raw.toLocaleLowerCase('cs') : raw;
  return `${p.prefix ?? ''}${cased}${p.suffix ?? ''}`;
}

interface Piece {
  readonly fixed: boolean;
  readonly text: string;
}

/** Bez prázdného pole zmizí i oddělovač před ním (na začátku řádku ten za ním). */
function withoutEmpty(pieces: readonly Piece[]): Piece[] {
  const out: Piece[] = [];
  let skipNext = false;
  for (const p of pieces) {
    if (p.fixed || p.text) {
      if (!(skipNext && p.fixed)) out.push(p);
      skipNext = false;
    } else if (out[out.length - 1]?.fixed) out.pop();
    else skipNext = !out.length;
  }
  return out;
}

/** Text řádku; null = řádek se nekreslí. */
export function rowText(
  target: LabelTarget,
  row: LabelRow,
  values: ScheduleRow,
  empty: LabelType['empty'],
): string | null {
  if (row.when && !meetsCondition(values, row.when, labelField(target, row.when.field))) return null;
  const pieces = row.parts.map((p): Piece => {
    if ('text' in p) return { fixed: true, text: p.text };
    const text = fieldText(target, p, values);
    return { fixed: false, text: text || (empty === 'dash' ? DASH : '') };
  });
  const fields = pieces.filter((p) => !p.fixed);
  if (fields.length && fields.every((p) => !p.text)) return null;
  const text = withoutEmpty(pieces)
    .map((p) => p.text)
    .join('');
  return text.trim() ? text : null;
}

/** Řádky popisky pro hodnoty prvku; aspoň jeden (jinak „?“). */
export function composeLines(type: LabelType, values: ScheduleRow): LabelLine[] {
  const closed = isClosedShape(type.shape.kind);
  const line = (r: LabelRow | undefined, i: number, text: string): LabelLine => ({
    row: i,
    text,
    place: (closed && r?.place) || 'in',
    height: r?.height ?? labelTextHeight(type),
    bold: r?.bold ?? type.text.bold,
  });
  const lines = type.rows.flatMap((r, i) => {
    const text = rowText(type.target, r, values, type.empty);
    return text === null ? [] : [line(r, i, text)];
  });
  return withMissingMark(type, lines, line);
}

/** Tvar, do kterého nic nezbylo, ukáže „?“ (chybějící označení má být vidět). */
function withMissingMark(
  type: LabelType,
  lines: LabelLine[],
  line: (r: LabelRow | undefined, i: number, text: string) => LabelLine,
): LabelLine[] {
  const closed = isClosedShape(type.shape.kind);
  const inside = type.rows.findIndex((r) => !closed || !r.place);
  if (lines.some((l) => l.place === 'in') || (inside < 0 && lines.length)) return lines;
  const at = Math.max(inside, 0);
  return [{ ...line(type.rows[at], at, EMPTY_LABEL), place: 'in' }, ...lines];
}

/** Uložený text popisky (poslední stav pro smazaný prvek): řádky pod sebou. */
export const linesText = (lines: readonly LabelLine[]): string => lines.map((l) => l.text).join('\n');

/** Řádky z uloženého textu smazaného prvku: podle řádků typu, první vždy v tvaru. */
export function storedLines(type: LabelType, text: string): LabelLine[] {
  const closed = isClosedShape(type.shape.kind);
  const texts = text.split('\n').filter((t) => t.trim());
  return (texts.length ? texts : [EMPTY_LABEL]).map((t, i) => {
    const r = type.rows[Math.min(i, type.rows.length - 1)];
    return {
      row: i,
      text: t,
      place: !closed || i === 0 ? 'in' : (r?.place ?? 'below'),
      height: r?.height ?? labelTextHeight(type),
      bold: r?.bold ?? type.text.bold,
    };
  });
}
