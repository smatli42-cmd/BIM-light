// Typy popisek projektu a pravidlo, který se použije (docs/navrh-editor-popisek.md 3.4): vlastní typ popisky,
// jinak výchozí typ projektu pro druh prvku. Podle výkresu ani stylu se typ nemění (rozhodl uživatel).
import type { Id } from '../ids/index.ts';
import type { DisplaySettings } from '../style/types.ts';
import { BUILTIN_DEFAULTS, BUILTIN_LABEL_TYPES } from './builtin.ts';
import type { LabelTarget, LabelType } from './types.ts';

const BUILTIN: Readonly<Record<Id, LabelType>> = Object.fromEntries(
  BUILTIN_LABEL_TYPES.map((t) => [t.id, t]),
);

type Display = Pick<DisplaySettings, 'labelTypes' | 'labelDefaults'>;

/** Typy projektu; projekt, který je ještě neměnil, má vestavěné. */
export const labelTypesOf = (d: Display): Readonly<Record<Id, LabelType>> => d.labelTypes ?? BUILTIN;

export const labelTypesFor = (d: Display, target: LabelTarget): LabelType[] =>
  Object.values(labelTypesOf(d)).filter((t) => t.target === target);

/** Výchozí typ druhu; chybí-li (smazaný mimo příkaz), první typ druhu, jinak vestavěný. */
export function defaultLabelType(d: Display, target: LabelTarget): LabelType {
  const types = labelTypesOf(d);
  const own = types[d.labelDefaults?.[target] ?? BUILTIN_DEFAULTS[target]];
  if (own?.target === target) return own;
  return labelTypesFor(d, target)[0] ?? (BUILTIN[BUILTIN_DEFAULTS[target]] as LabelType);
}

/** Typ popisky: vlastní (`typeId`), jinak výchozí. */
export function labelTypeFor(
  d: Display,
  target: LabelTarget,
  typeId: Id | undefined,
): { type: LabelType; from: 'own' | 'default' } {
  const own = typeId ? labelTypesOf(d)[typeId] : undefined;
  if (own?.target === target) return { type: own, from: 'own' };
  return { type: defaultLabelType(d, target), from: 'default' };
}
