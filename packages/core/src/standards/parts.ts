// Části nastavení, které jde převzít z jiného projektu nebo šablony (návrh šablon a pohledů 5.1): jedna část =
// jedna část modelu se záznamy (styly, typy stěn, uložené pohledy…) nebo „obecná nastavení“ (pera, významy čar,
// velikosti na papíře…). Seznam hlídá test proti registru definic: nová část modelu se musí zařadit sem, nebo
// mezi vyjmenované výjimky s důvodem.
import type { CollisionMode } from '../clipboard/definitions.ts';
import type { RecordPart } from '../integrity/names.ts';
import type { StandardsOptions } from './types.ts';

export type StandardsGroup = 'display' | 'library' | 'types' | 'views';

export interface StandardsPart {
  /** Klíč části v parametrech příkazu („styles“, „wallTypes“, „globals“). */
  readonly key: string;
  /** Část modelu („display.styles“, „wallTypes“); null = obecná nastavení. */
  readonly slot: string | null;
  readonly label: string;
  readonly group: StandardsGroup;
  /** Výchozí režim při stejném názvu: knihovny a typy „jen nové“ (přepsání mění prvky), jinak „přepsat“. */
  readonly defaultMode: CollisionMode;
  /** Společný režim pro všechny části se jí netýká, mění se jen výslovně u ní. */
  readonly ownMode?: boolean;
}

/** Režim části při stejném názvu: zvolený u ní, společný, nebo výchozí. */
export const modeOfPart = (part: StandardsPart, o: Pick<StandardsOptions, 'mode' | 'modes'>): CollisionMode =>
  o.modes?.[part.key] ?? (part.ownMode ? undefined : o.mode) ?? part.defaultMode;

export const GLOBALS_PART = 'globals';

const display = (key: string, label: string): StandardsPart => ({
  key,
  slot: `display.${key}`,
  label,
  group: 'display',
  defaultMode: 'overwrite',
});
const lib = (key: RecordPart, label: string, group: StandardsGroup = 'library'): StandardsPart => ({
  key,
  slot: key,
  label,
  group,
  defaultMode: 'new-only',
});
const type = (key: RecordPart, label: string) => lib(key, label, 'types');
const plain = (key: RecordPart, label: string, group: StandardsGroup): StandardsPart => ({
  key,
  slot: key,
  label,
  group,
  defaultMode: 'overwrite',
});

export const STANDARDS_PARTS: readonly StandardsPart[] = [
  display('styles', 'Sady'),
  display('layerCombinations', 'Kombinace vrstev'),
  display('layers', 'Vrstvy a skupiny anotací'),
  display('overrideCombinations', 'Kombinace přepisů a fáze'),
  display('rules', 'Pravidla grafiky'),
  display('hatches', 'Šrafy'),
  display('appearances', 'Povrchy'),
  display('labelTypes', 'Typy popisek'),
  {
    key: GLOBALS_PART,
    slot: null,
    label: 'Pera, čáry a obecná nastavení',
    group: 'display',
    defaultMode: 'overwrite',
  },
  lib('materials', 'Materiály'),
  lib('compositions', 'Skladby'),
  type('wallTypes', 'Typy stěn'),
  type('slabTypes', 'Typy desek'),
  type('roofTypes', 'Typy střech'),
  type('beamTypes', 'Typy trámů'),
  type('dormerTypes', 'Typy vikýřů'),
  type('windowTypes', 'Typy oken a dveří'),
  type('stairTypes', 'Typy schodišť'),
  type('railingTypes', 'Typy zábradlí'),
  type('coveringTypes', 'Typy povrchů'),
  type('electroTypes', 'Typy elektro prvků'),
  type('cabinetTypes', 'Typy skříní (knihovna skříní)'),
  type('itemTypes', 'Typy předmětů (volný nábytek)'),
  // Vlastní šablony předmětů (navrh-p2b-sablony PS8); přepsání přepočítá kusy jako itemTemplate.update.
  type('itemTemplates', 'Šablony předmětů'),
  type('drainTypes', 'Typy vpustí'),
  type('footingTypes', 'Typy základů'),
  type('ceilingTypes', 'Typy podhledů'),
  type('ceilingEdgeTypes', 'Druhy hran podhledů'),
  // Uložené věci uživatele: stejný název s jiným obsahem = zůstanou obě, nic se nepřepíše potichu.
  { ...lib('ceilingPresets', 'Předlohy podhledů'), defaultMode: 'keep-both', ownMode: true },
  { ...lib('atypLibrary', 'Moje atypy'), defaultMode: 'keep-both', ownMode: true },
  lib('atypCategories', 'Kategorie Moje atypy'),
  lib('electroGroups', 'Skupiny elektro'),
  lib('roomCategories', 'Kategorie místností'),
  // Kreslený profil v sobě nese svůj blok (drawn.ts).
  lib('profiles', 'Profily'),
  lib('frontStyles', 'Styly čel'),
  // Značky i razítka se přenášejí se svou kresbou (drawn.ts).
  lib('blocks', 'Značky 2D'),
  lib('symbolCategories', 'Kategorie značek 2D'),
  lib('titleBlocks', 'Razítka'),
  // Dvě různá loga se často jmenují stejně („logo.svg“): zůstanou obě, typ skříně nesmí dostat cizí.
  { ...lib('assets', 'Nahraná loga'), defaultMode: 'keep-both', ownMode: true },
  lib('stairRules', 'Pravidla schodišť'),
  lib('railingRules', 'Pravidla zábradlí'),
  plain('sectionPresets', 'Styly řezu', 'library'),
  plain('schedules', 'Výkazy a legendy', 'library'),
  plain('views', 'Uložené pohledy', 'views'),
  plain('views3d', '3D pohledy', 'views'),
  // Složky jen jako struktura, bez pohledů a výkresů.
  lib('viewFolders', 'Složky pohledů', 'views'),
  lib('sheetFolders', 'Složky výkresů', 'views'),
];

/** Definice, které se nepřebírají, a proč. Nová část modelu patří sem, nebo do `STANDARDS_PARTS` (hlídá test). */
export const NOT_STANDARDS: Readonly<Partial<Record<RecordPart, string>>> = {
  buildings: 'stavba projektu; přinese ji šablona při založení projektu',
  storeys: 'stavba projektu; pohledy se párují s podlažím podle názvu, přinese je šablona při založení',
  variantSets: 'varianty patří prvkům projektu',
  groupTypes: 'obsah projektu: typ skupiny nese její prvky, přenáší se schránkou',
  relations: 'napojení konkrétních stěn',
  furnitureAssemblies: 'sestava je vztah mezi skříněmi projektu, do knihovny jde přes Moje atypy',
  roomElevations: 'rozvinutý pohled patří místnosti projektu',
  sheets: 'výkresy kreslí pohledy projektu; prázdné listy umí ponést šablona',
  pieceDrawings: 'výkres kusu patří ke kusu v projektu',
  tableStyles: 'samostatné převzetí stylů přijde později; převzatý výkaz si svůj vzhled nese (package.ts)',
};

export const STANDARDS_SLOTS: readonly string[] = STANDARDS_PARTS.flatMap((p) => (p.slot ? [p.slot] : []));

export const partOf = (key: string): StandardsPart | undefined => STANDARDS_PARTS.find((p) => p.key === key);
export const partOfSlot = (slot: string): StandardsPart =>
  STANDARDS_PARTS.find((p) => p.slot === slot) as StandardsPart;
