// Obecná nastavení projektu, která nejsou seznam záznamů (část „globals“ převzetí): tabulka per, významy čar,
// výchozí grafika, velikosti na papíře, vzdálená oblast řezu, pravidla ploch místností, informace o projektu
// (kancelář a projektanti, názvy vlastních polí), rozpětí polic, priority spojování.
// Položka se převezme celá (režimy pro stejná jména se jí netýkají); úrovně priorit se párují podle názvu
// a úrovně, které zdroj nezná, v projektu zůstanou – materiály projektu na ně dál odkazují.
import type { Id, IdGenerator } from '../ids/index.ts';
import type { JoinPriorities } from '../join-priority/types.ts';
import { defaultLabelType } from '../label/registry.ts';
import { LABEL_SPOTS } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import { customFieldsOf, withCustomFields } from './info-fields.ts';
import {
  INFO_STANDARD_FORMAT,
  infoStandardOf,
  readInfoStandard,
  withInfoStandard,
} from '../project-info/standard.ts';
import type { DisplaySettings } from '../style/types.ts';

export interface GlobalItem {
  readonly key: string;
  readonly label: string;
  readonly get: (m: Model) => unknown;
  /** Model s hodnotou; undefined = položku zdroj nemá (v projektu zanikne). */
  readonly set: (m: Model, value: unknown) => Model;
}

function withKey<T extends object>(obj: T, key: string, value: unknown): T {
  const rest = Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key));
  return (value === undefined ? rest : { ...rest, [key]: value }) as T;
}

const display = (key: keyof DisplaySettings, label: string): GlobalItem => ({
  key,
  label,
  get: (m) => m.display[key],
  set: (m, v) => ({ ...m, display: withKey(m.display, key, v) }),
});

export const JOIN_PRIORITIES = 'joinPriorities';
export const PROJECT_INFO = 'projectInfo';
export const INFO_FIELDS_ITEM = 'infoFields';

export const GLOBAL_ITEMS: readonly GlobalItem[] = [
  display('penTable', 'Tabulka per'),
  display('lineMeanings', 'Významy čar'),
  display('baseGraphics', 'Výchozí grafika'),
  display('categoryGraphics', 'Grafika kategorií'),
  display('paperSizes', 'Velikosti na papíře'),
  display('farArea', 'Vzdálená oblast řezu'),
  display('sheetGraphics', 'Grafika výkresových listů'),
  {
    // Vždy všechna místa: zdroj, který výchozí typy neměnil, má vestavěné (navrh-editor-popisek, P4).
    key: 'labelDefaults',
    label: 'Výchozí typy popisek',
    get: (m) =>
      Object.fromEntries(
        Object.values(LABEL_SPOTS)
          .flat()
          .map((spot) => [spot, defaultLabelType(m.display, spot).id]),
      ),
    set: (m, v) => ({ ...m, display: withKey(m.display, 'labelDefaults', v) }),
  },
  {
    key: 'roomArea',
    label: 'Pravidla ploch místností',
    get: (m) => m.project.roomArea,
    set: (m, v) => ({ ...m, project: withKey(m.project, 'roomArea', v) }),
  },
  {
    key: 'roofWindowRules',
    label: 'Kontroly střešních oken',
    get: (m) => m.project.roofWindowRules,
    set: (m, v) => ({ ...m, project: withKey(m.project, 'roofWindowRules', v) }),
  },
  {
    key: 'drainageRules',
    label: 'Kontroly odvodnění',
    get: (m) => m.project.drainageRules,
    set: (m, v) => ({ ...m, project: withKey(m.project, 'drainageRules', v) }),
  },
  {
    key: 'foundationRules',
    label: 'Kontroly základů',
    get: (m) => m.project.foundationRules,
    set: (m, v) => ({ ...m, project: withKey(m.project, 'foundationRules', v) }),
  },
  {
    // Kancelářský standard informací o projektu (výkresy V1): zdroj bez údajů kanceláře projekt nevymaže.
    key: PROJECT_INFO,
    label: 'Informace o projektu – kancelář a projektanti',
    get: (m) => infoStandardOf(m),
    // Data ze šablony projdou kontrolou standardu (ručně upravený soubor se odmítne s důvodem, základ 35).
    set: (m, v) =>
      v === undefined
        ? m
        : withInfoStandard(m, readInfoStandard({ ...(v as object), format: INFO_STANDARD_FORMAT })),
  },
  {
    // Jen názvy polí; hodnoty (investor, stavba) patří projektu. Slučuje se – viz info-fields.ts.
    key: INFO_FIELDS_ITEM,
    label: 'Informace o projektu – vlastní pole (bez hodnot)',
    get: customFieldsOf,
    set: withCustomFields,
  },
  {
    key: 'shelfSpans',
    label: 'Rozpětí polic',
    get: (m) => m.project.shelfSpans,
    set: (m, v) => ({ ...m, project: withKey(m.project, 'shelfSpans', v) }),
  },
  {
    key: JOIN_PRIORITIES,
    label: 'Priority spojování',
    get: (m) => m.joinPriorities,
    set: (m, v) => ({ ...m, joinPriorities: v as JoinPriorities }),
  },
];

/** Části modelu a údaje projektu mimo záznamy, které se nepřebírají, a proč (úplnost hlídá test). */
export const NOT_GLOBALS = {
  id: 'označení projektu',
  name: 'název projektu',
  georef: 'poloha stavby',
  templateRef: 'odkaz na šablonu si projekt píše sám',
  schemaVersion: 'verze formátu',
  elevationsAround: 'odstup a smazané automatické pohledy kolem této stavby',
  site: 'terén této stavby',
  setHidden: 'prvky skryté sadou jsou prvky této stavby, v jiném projektu neexistují',
} as const;

export const globalItem = (key: string): GlobalItem | undefined =>
  GLOBAL_ITEMS.find((g) => g.key === key || g.label === key);

/**
 * Priority spojování zdroje v projektu: pořadí a kategorie ze zdroje, úrovně stejného názvu si nechají id
 * projektu, úrovně, které zdroj nemá, zůstanou na konci (nejníž). Vrací i mapu id úrovní zdroj → projekt.
 */
export function mergedJoinPriorities(
  target: JoinPriorities,
  incoming: JoinPriorities,
  newId: IdGenerator,
): { value: JoinPriorities; map: Map<Id, Id> } {
  const map = new Map<Id, Id>();
  const used = new Set<Id>();
  const levels = incoming.levels.map((l) => {
    const hit = target.levels.find((t) => t.name === l.name && !used.has(t.id));
    const free = !target.levels.some((t) => t.id === l.id) && !used.has(l.id);
    const id = hit?.id ?? (free ? l.id : newId());
    used.add(id);
    map.set(l.id, id);
    return { id, name: l.name };
  });
  const rest = target.levels.filter((t) => !used.has(t.id));
  const categoryLevels = Object.fromEntries(
    Object.entries(incoming.categoryLevels).map(([cat, id]) => [cat, map.get(id) ?? id]),
  ) as JoinPriorities['categoryLevels'];
  return { value: { levels: [...levels, ...rest], categoryLevels, policy: incoming.policy }, map };
}
