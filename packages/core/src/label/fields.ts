// Pole popisky = pole výkazu druhu prvku (docs/navrh-editor-popisek.md 3.3): údaj v popisce a ve výpisu se
// nemůže rozejít. Pole, která dávají smysl jen v tabulce (Počet, Pořadí), se v popisce nenabízejí.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleField, ScheduleSourceDef } from '../schedule/fields.ts';
import { FURNITURE_SOURCE } from '../schedule/source-furniture.ts';
import type { ScheduleRow } from '../schedule/types.ts';
import type { LabelTarget } from './types.ts';

interface TargetDef {
  /** Nadpis skupiny v seznamu typů. */
  readonly group: string;
  /** „popiska nábytku“. */
  readonly genitive: string;
  readonly source: () => ScheduleSourceDef;
  /** Skupiny polí v nabídce; neuvedené pole výkazu jde do poslední. */
  readonly fieldGroups: readonly (readonly [string, readonly string[]])[];
  readonly tableOnly: readonly string[];
}

export const LABEL_TARGET_DEFS: Readonly<Record<LabelTarget, TargetDef>> = {
  furniture: {
    group: 'Nábytek',
    genitive: 'nábytku',
    source: () => FURNITURE_SOURCE,
    fieldGroups: [
      ['Označení', ['mark', 'name', 'kind']],
      ['Rozměry', ['width', 'depth', 'height', 'size']],
      ['Materiál', ['material']],
      ['Umístění', ['room', 'storey']],
      ['Stav', ['status', 'variant']],
    ],
    tableOnly: ['count', 'order'],
  },
};

export const labelFields = (target: LabelTarget): ScheduleField[] => {
  const def = LABEL_TARGET_DEFS[target];
  return def.source().fields.filter((f) => !def.tableOnly.includes(f.key));
};

export const labelField = (target: LabelTarget, key: string): ScheduleField | undefined =>
  labelFields(target).find((f) => f.key === key);

export interface LabelFieldGroup {
  readonly name: string;
  readonly fields: readonly ScheduleField[];
}

export function labelFieldGroups(target: LabelTarget): LabelFieldGroup[] {
  const { fieldGroups } = LABEL_TARGET_DEFS[target];
  const listed = new Set(fieldGroups.flatMap(([, keys]) => keys));
  const all = labelFields(target);
  return fieldGroups.map(([name, keys], i) => ({
    name,
    fields: [
      ...keys.flatMap((k) => all.filter((f) => f.key === k)),
      ...(i === fieldGroups.length - 1 ? all.filter((f) => !listed.has(f.key)) : []),
    ],
  }));
}

/** Hodnoty polí jednoho prvku (stejné jako jeho řádek výkazu); null = prvek neexistuje. */
export const labelValues = (m: Model, target: LabelTarget, elementId: Id): ScheduleRow | null =>
  LABEL_TARGET_DEFS[target].source().values?.(m).get(elementId) ?? null;
