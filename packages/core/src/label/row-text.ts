// Zápis řádku textem s poli v závorkách, stejně jako v razítku výkresu: „{Šířka} × {Hloubka}“
// (docs/navrh-editor-popisek.md, kap. 6). Přijme český název i klíč pole; uloží se klíč.
import type { ScheduleField } from '../schedule/fields.ts';
import { findField, unknownFieldText } from '../schedule/find-field.ts';
import { LABEL_TARGET_DEFS, labelField, labelFields } from './fields.ts';
import {
  isClosedShape,
  type LabelPart,
  type LabelRow,
  type LabelShapeKind,
  type LabelTarget,
} from './types.ts';

/** Pole popisky podle klíče nebo českého názvu. */
export const findLabelField = (target: LabelTarget, name: string): ScheduleField | undefined =>
  findField(labelFields(target), name, LABEL_TARGET_DEFS[target].aliases);

/** Věta k neznámému poli popisky. */
export const unknownField = (target: LabelTarget, name: string): string =>
  unknownFieldText(labelFields(target), name);

/** Části řádku z textu; `unknown` = první neznámé pole. */
export function parseRowText(target: LabelTarget, text: string): { parts: LabelPart[]; unknown?: string } {
  const parts: LabelPart[] = [];
  let last = 0;
  for (const hit of text.matchAll(/\{([^{}]*)\}/g)) {
    const name = hit[1] as string;
    const f = findLabelField(target, name);
    if (!f) return { parts, unknown: name };
    if (hit.index > last) parts.push({ text: text.slice(last, hit.index) });
    parts.push({ field: f.key });
    last = hit.index + hit[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return { parts };
}

/** Řádek zpět jako text s českými názvy („mat.: {Materiál}“). */
export const rowAsText = (target: LabelTarget, row: LabelRow): string =>
  row.parts
    .map((p) =>
      'text' in p
        ? p.text
        : `${p.prefix ?? ''}{${labelField(target, p.field)?.label ?? p.field}}${p.suffix ?? ''}`,
    )
    .join('');

/** Místo řádku, když ho nikdo neřekne: u kolečka a elipsy jde druhý a další pod tvar, jinde do tvaru. */
export const defaultPlace = (kind: LabelShapeKind, index: number): { place?: 'below' } =>
  index > 0 && isClosedShape(kind) && kind !== 'rect' ? { place: 'below' } : {};
