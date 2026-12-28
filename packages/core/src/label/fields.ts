// Pole popisky = pole výkazu druhu prvku (docs/navrh-editor-popisek.md 3.3): údaj v popisce a ve výpisu se
// nemůže rozejít. Pole, která dávají smysl jen v tabulce (Počet, Pořadí), se v popisce nenabízejí.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleField, ScheduleSourceDef } from '../schedule/fields.ts';
import { ROOF_FIELDS } from '../schedule/source-roof-windows.ts';
import { FOOTING_LABEL_SOURCE } from '../schedule/source-footing-label.ts';
import { FURNITURE_SOURCE } from '../schedule/source-furniture.ts';
import { SANITARY_SOURCE } from '../schedule/source-sanitary.ts';
import { WALLS_SOURCE } from '../schedule/source-walls.ts';
import { DOORS_SOURCE, WINDOWS_SOURCE } from '../schedule/source-windows.ts';
import type { ScheduleRow } from '../schedule/types.ts';
import { fillKind } from '../window/tags.ts';
import type { LabelTarget } from './types.ts';

interface TargetDef {
  /** Nadpis skupiny v seznamu typů. */
  readonly group: string;
  /** „popiska nábytku“. */
  readonly genitive: string;
  /** „2 popisky oken“. */
  readonly plural: string;
  readonly source: () => ScheduleSourceDef;
  /** Pole s označením kusu (věty a výběr v okně editoru). */
  readonly mark: string;
  /** Tisíce v číslech oddělené mezerou jako v kótách; jde změnit u pole (návrh 9/6). */
  readonly thousands: boolean;
  /** Patří prvek zdroje k druhu? Okna a dveře mají společný výkaz. */
  readonly has?: (m: Model, elementId: Id) => boolean;
  /** Skupiny polí v nabídce; neuvedené pole výkazu jde do poslední. */
  readonly fieldGroups: readonly (readonly [string, readonly string[]])[];
  readonly tableOnly: readonly string[];
  /** Další názvy, pod kterými pole přijme zápis řádku (bez diakritiky) → klíč pole. */
  readonly aliases?: Readonly<Record<string, string>>;
}

const ROOF_ONLY = ROOF_FIELDS.map((f) => f.key);
const isFill = (kind: 'window' | 'door') => (m: Model, id: Id) => {
  const o = m.openings[id];
  return !!o && fillKind(m, o) === kind;
};
/** Skupiny polí oken a dveří za rozměry (stejná pole výkazu). */
const FILL_GROUPS = [
  ['Provedení', ['shape', 'operation', 'hand', 'hardware', 'lintel', 'product']],
  ['Materiál', ['material', 'color', 'glazing']],
  ['Vlastnosti', ['thermal', 'fire', 'security', 'acoustic', 'note']],
  ['Umístění', ['storey', 'group']],
  ['Stav', ['status', 'variant']],
] as const;
const FILL_MARKS = ['Označení', ['tag', 'mark', 'kind', 'type']] as const;

export const LABEL_TARGET_DEFS: Readonly<Record<LabelTarget, TargetDef>> = {
  furniture: {
    group: 'Nábytek',
    genitive: 'nábytku',
    plural: 'nábytku',
    source: () => FURNITURE_SOURCE,
    mark: 'mark',
    thousands: false,
    fieldGroups: [
      ['Označení', ['mark', 'name', 'kind']],
      ['Rozměry', ['width', 'depth', 'height', 'size']],
      ['Materiál', ['material']],
      ['Umístění', ['room', 'storey']],
      ['Stav', ['status', 'variant']],
    ],
    tableOnly: ['count', 'order'],
  },
  window: {
    group: 'Okna',
    genitive: 'okna',
    plural: 'oken',
    source: () => WINDOWS_SOURCE,
    mark: 'tag',
    thousands: true,
    has: isFill('window'),
    fieldGroups: [FILL_MARKS, ['Rozměry', ['width', 'height', 'sill', 'size', 'frame']], ...FILL_GROUPS],
    tableOnly: ['count', ...ROOF_ONLY],
  },
  door: {
    group: 'Dveře',
    genitive: 'dveří',
    plural: 'dveří',
    source: () => DOORS_SOURCE,
    mark: 'tag',
    thousands: true,
    has: isFill('door'),
    fieldGroups: [
      FILL_MARKS,
      ['Rozměry', ['passage', 'height', 'width', 'size', 'frame', 'sill']],
      ['Zárubeň a práh', ['doorFrame', 'threshold']],
      ...FILL_GROUPS,
    ],
    tableOnly: ['count'],
  },
  wall: {
    group: 'Stěny',
    genitive: 'stěny',
    plural: 'stěn',
    source: () => WALLS_SOURCE,
    mark: 'mark',
    thousands: true,
    fieldGroups: [
      ['Označení', ['mark', 'type', 'function']],
      ['Rozměry', ['thickness', 'height', 'length']],
      ['Materiál', ['coreMaterial']],
      ['Vlastnosti', ['uValue', 'fireRating', 'acousticRating', 'loadBearing', 'isExternal']],
      ['Výměry', ['grossArea', 'netArea', 'openingArea', 'volume', 'openings']],
      ['Umístění', ['storey', 'group']],
      ['Stav', ['status', 'variant']],
    ],
    tableOnly: ['count'],
    aliases: { nazev: 'type', u: 'uValue' },
  },
  footing: {
    group: 'Základy',
    genitive: 'základu',
    plural: 'základů',
    source: () => FOOTING_LABEL_SOURCE,
    mark: 'mark',
    thousands: true,
    fieldGroups: [
      ['Označení', ['mark', 'type', 'element', 'pieces', 'posts']],
      ['Rozměry', ['size', 'width', 'height', 'length', 'formwork']],
      ['Výšky', ['top', 'bottom']],
      ['Materiál', ['concreteClass', 'strength', 'concrete']],
      ['Zemnicí pásek', ['earth', 'earthOutlets']],
      ['Umístění', ['storey']],
      ['Stav', ['status', 'variant']],
    ],
    tableOnly: [],
  },
  fixture: {
    group: 'Zařizovací předměty',
    genitive: 'zařizovacího předmětu',
    plural: 'zařizovacích předmětů',
    source: () => SANITARY_SOURCE,
    mark: 'mark',
    thousands: true,
    fieldGroups: [
      ['Označení', ['mark', 'name', 'description']],
      ['Rozměry', ['dims', 'size', 'top', 'drain']],
      ['Připojení', ['connections']],
      ['Výrobek', ['maker', 'code']],
      ['Umístění', ['room', 'storey']],
      ['Stav', ['status', 'variant']],
    ],
    tableOnly: ['count'],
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
export function labelValues(m: Model, target: LabelTarget, elementId: Id): ScheduleRow | null {
  const def = LABEL_TARGET_DEFS[target];
  if (def.has && !def.has(m, elementId)) return null;
  return def.source().values?.(m).get(elementId) ?? null;
}
