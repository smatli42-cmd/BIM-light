// Parametry příkazu → typ popisky: jen zadaná pole, kontrola polí výkazu s nabídkou podobných názvů.
import { opNeedsValue } from '../../label/condition.ts';
import { defaultPlace, findLabelField, parseRowText, unknownField } from '../../label/row-text.ts';
import {
  LABEL_LIMITS,
  labelTextHeight,
  type FieldCondition,
  type LabelPart,
  type LabelRow,
  type LabelTarget,
  type LabelType,
  type LabelShapeKind,
} from '../../label/types.ts';
import { cleanFontName } from '../../style/drawing-font.ts';
import { fail } from '../types.ts';
import type { RowInput, TypeFields } from './schema.ts';

const fieldKey = (target: LabelTarget, name: string): string =>
  findLabelField(target, name)?.key ?? fail('invalid-params', unknownField(target, name));

function partsOf(target: LabelTarget, r: RowInput): LabelPart[] {
  if (!!r.text === !!r.parts) fail('invalid-params', 'Řádek popisky: zadej text, nebo parts');
  if (r.text) {
    const { parts, unknown } = parseRowText(target, r.text);
    return unknown === undefined ? parts : fail('invalid-params', unknownField(target, unknown));
  }
  return (r.parts ?? []).flatMap((p): LabelPart[] => {
    if ('text' in p) return p.text ? [p] : [];
    const { field, prefix, suffix, ...rest } = p;
    const around = { ...(prefix && { prefix }), ...(suffix && { suffix }) };
    return [{ field: fieldKey(target, field), ...around, ...rest }];
  });
}

/** Podmínka s ověřeným polem a hodnotou. */
export function conditionOf(target: LabelTarget, w: FieldCondition): FieldCondition {
  const field = fieldKey(target, w.field);
  if (!opNeedsValue(w.op)) return { field, op: w.op };
  return { field, op: w.op, value: w.value ?? fail('invalid-params', 'Podmínka řádku nemá hodnotu') };
}

function rowOf(target: LabelTarget, kind: LabelShapeKind, given: string | RowInput, i: number): LabelRow {
  const r = typeof given === 'string' ? { text: given } : given;
  // Řádek bez částí se nekreslí (okno editoru ho ukáže s upozorněním, než do něj přibude pole).
  const parts = partsOf(target, r);
  const place = r.place === undefined ? defaultPlace(kind, i) : r.place === 'in' ? {} : { place: r.place };
  return {
    parts,
    ...place,
    ...(r.height && { height: r.height }),
    ...(typeof r.bold === 'boolean' && { bold: r.bold }),
    ...(r.when && { when: conditionOf(target, r.when) }),
  };
}

const set = <T extends object>(base: T, patch: { [K in keyof T]?: T[K] | undefined }): T => ({
  ...base,
  ...(Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) as Partial<T>),
});

/**
 * Písmo při změně velikosti: vlastní výška se změní ve stejném poměru (akceptace P1/5 „písmo ve stejném
 * poměru“); bez vlastní výšky plyne z poměru typu samo.
 */
function textHeight(t: LabelType, p: TypeFields): number | null | undefined {
  if (p.textHeight !== undefined || p.size === undefined || t.text.height === null) return p.textHeight;
  const { min, max } = LABEL_LIMITS.text;
  const h = Math.round(((t.text.height * p.size) / t.size.mm) * 100) / 100;
  return Math.min(max, Math.max(min, h));
}

/** Typ po úpravě: jen zadaná pole. */
export function withFields(t: LabelType, p: TypeFields): LabelType {
  const kind = p.shape ?? t.shape.kind;
  const color = p.textColor && p.textColor.toLowerCase();
  const fill = p.fill && p.fill.toLowerCase();
  const next: LabelType = {
    ...set(t, { name: p.name?.trim(), lineAfter: p.lineAfter, empty: p.empty, pen: p.pen }),
    rows: p.rows ? p.rows.map((r, i) => rowOf(t.target, kind, r, i)) : t.rows,
    shape: set(t.shape, { kind, fill, long: p.longText }),
    size: set(t.size, { mm: p.size }),
    text: set(t.text, {
      font: p.font && cleanFontName(p.font),
      height: textHeight(t, p),
      bold: p.bold,
      italic: p.italic,
      color,
    }),
    leader: set(t.leader, { show: p.leader, path: p.leaderPath, end: p.leaderEnd }),
  };
  if (!next.name) fail('invalid-params', 'Typ popisky potřebuje název');
  if (labelTextHeight(next) < LABEL_LIMITS.text.min)
    fail('invalid-params', 'Písmo popisky by bylo menší než 1 mm');
  const last = kind === 'shelf' ? next.rows.length : next.rows.length - 1;
  if (next.lineAfter !== null && next.lineAfter > last) {
    if (p.lineAfter) fail('invalid-params', `Dělicí čára za řádkem ${p.lineAfter} není mezi řádky popisky`);
    return { ...next, lineAfter: null };
  }
  return next;
}
