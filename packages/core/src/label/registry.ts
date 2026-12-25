// Typy popisek projektu a pravidlo, který se použije (docs/navrh-editor-popisek.md 3.4): vlastní typ kusu,
// jinak výchozí typ projektu pro místo popisky. Podle výkresu ani stylu se typ nemění (rozhodl uživatel).
import type { Id } from '../ids/index.ts';
import type { DisplaySettings } from '../style/types.ts';
import { BUILTIN_DEFAULTS, BUILTIN_LABEL_TYPES } from './builtin.ts';
import {
  LABEL_SPOTS,
  spotTarget,
  type FootingSpot,
  type LabelSpot,
  type LabelTarget,
  type LabelType,
} from './types.ts';

type Types = Readonly<Record<Id, LabelType>>;
const byId = (list: readonly LabelType[]): Types => Object.fromEntries(list.map((t) => [t.id, t]));
const BUILTIN = byId(BUILTIN_LABEL_TYPES);

type Display = Pick<DisplaySettings, 'labelTypes' | 'labelDefaults'>;

const completed = new WeakMap<Types, Types>();

/** Druh prvku, který projekt ještě nemá (popisky přibývají po etapách), dostane vestavěné typy. */
function withAllTargets(types: Types): Types {
  const have = completed.get(types);
  if (have) return have;
  const targets = new Set(Object.values(types).map((t) => t.target));
  const missing = BUILTIN_LABEL_TYPES.filter((t) => !targets.has(t.target));
  const all = missing.length ? { ...types, ...byId(missing) } : types;
  completed.set(types, all);
  return all;
}

/** Typy projektu; projekt, který je ještě neměnil, má vestavěné. */
export const labelTypesOf = (d: Display): Types => (d.labelTypes ? withAllTargets(d.labelTypes) : BUILTIN);

export const labelTypesFor = (d: Display, target: LabelTarget): LabelType[] =>
  Object.values(labelTypesOf(d)).filter((t) => t.target === target);

/** Výchozí typ místa; chybí-li (smazaný mimo příkaz), první typ druhu, jinak vestavěný. */
export function defaultLabelType(d: Display, spot: LabelSpot): LabelType {
  const target = spotTarget(spot);
  const own = labelTypesOf(d)[d.labelDefaults?.[spot] ?? BUILTIN_DEFAULTS[spot]];
  if (own?.target === target) return own;
  return labelTypesFor(d, target)[0] ?? (BUILTIN[BUILTIN_DEFAULTS[spot]] as LabelType);
}

/** Místa, pro která je typ výchozí (dveře mají dvě). */
export const defaultSpotsOf = (d: Display, t: LabelType): LabelSpot[] =>
  LABEL_SPOTS[t.target].filter((s) => defaultLabelType(d, s).id === t.id);

/** Místo popisky základu podle polí typu: výšky mají horní líc a spáru, pásek svůj rozměr, ostatní je popis. */
export function footingSpotOf(t: LabelType): FootingSpot {
  const fields = new Set(t.rows.flatMap((r) => r.parts.flatMap((p) => ('field' in p ? [p.field] : []))));
  if (fields.has('mark') || fields.has('size')) return 'footing';
  if (fields.has('earth')) return 'footing.earth';
  return fields.has('top') || fields.has('bottom') ? 'footing.level' : 'footing';
}

/** Místo, na kterém se typ ukazuje: kde je výchozí, jinak text na čáře v ose dveří a ostatní před lícem. */
export function homeSpot(d: Display, t: LabelType): LabelSpot {
  if (t.target === 'footing') return defaultSpotsOf(d, t)[0] ?? footingSpotOf(t);
  if (t.target !== 'door') return LABEL_SPOTS[t.target][0];
  return defaultSpotsOf(d, t)[0] ?? (t.shape.kind === 'shelf' ? 'door.label' : 'door.tag');
}

/** Typ popisky: vlastní (`typeId`), jinak výchozí. */
export function labelTypeFor(
  d: Display,
  spot: LabelSpot,
  typeId: Id | undefined,
): { type: LabelType; from: 'own' | 'default' } {
  const own = typeId ? labelTypesOf(d)[typeId] : undefined;
  if (own?.target === spotTarget(spot)) return { type: own, from: 'own' };
  return { type: defaultLabelType(d, spot), from: 'default' };
}
