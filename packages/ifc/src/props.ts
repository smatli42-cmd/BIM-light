// Sady vlastností a množství prvku (IfcPropertySet, IfcElementQuantity) s vazbou na prvek – společné pro
// základy a pozemek.
import type { Status } from '@bim-light/core';
import type { IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import { real, str, typed, type Raw } from './step.ts';

const STATUS: Record<Status, string> = { existing: 'EXISTING', demolished: 'DEMOLISH', new: 'NEW' };

const single = (c: IfcContext, name: string, value: Raw): Raw =>
  c.w.add('IfcPropertySingleValue', [str(name), null, value, null]);

/** Textová vlastnost; prázdná se nezapíše. */
export const textProp = (c: IfcContext, name: string, v: string | undefined, type = 'IFCLABEL'): Raw[] =>
  v?.trim() ? [single(c, name, typed(type, str(v)))] : [];

export const areaProp = (c: IfcContext, name: string, v: number | null): Raw[] =>
  v === null ? [] : [single(c, name, typed('IFCAREAMEASURE', { raw: real(v) }))];

export const statusProp = (c: IfcContext, s: Status): Raw =>
  c.w.add('IfcPropertyEnumeratedValue', [str('Status'), null, [typed('IFCLABEL', str(STATUS[s]))], null]);

const defines = (c: IfcContext, key: string, entity: Raw, set: Raw): void =>
  void c.w.add('IfcRelDefinesByProperties', [
    str(derivedGlobalId(`${key}-rel`)),
    null,
    null,
    null,
    [entity],
    set,
  ]);

/** Sada vlastností prvku; `key` = stálý klíč GlobalId. Bez vlastností se nezapíše. */
export function writeProps(c: IfcContext, key: string, entity: Raw, name: string, props: readonly Raw[]) {
  if (!props.length) return;
  const set = c.w.add('IfcPropertySet', [str(derivedGlobalId(key)), null, str(name), null, props]);
  defines(c, key, entity, set);
}

/** Množství: délka v mm, plocha v m², objem v m³ (jednotky souboru). */
export function quantity(c: IfcContext, kind: 'Length' | 'Area' | 'Volume', name: string, v: number): Raw {
  return c.w.add(`IfcQuantity${kind}`, [str(name), null, null, v, null]);
}

/** Sada množství prvku (Qto_…). */
export function writeQuantities(
  c: IfcContext,
  key: string,
  entity: Raw,
  name: string,
  list: readonly Raw[],
): void {
  const set = c.w.add('IfcElementQuantity', [str(derivedGlobalId(key)), null, str(name), null, null, list]);
  defines(c, key, entity, set);
}
