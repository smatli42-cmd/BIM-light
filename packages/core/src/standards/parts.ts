// Části nastavení, které jde převzít z jiného projektu nebo šablony (návrh šablon a pohledů 5.1): jedna část =
// jedna část modelu se záznamy (styly, typy stěn, uložené pohledy…) nebo „obecná nastavení“ (pera, významy čar,
// velikosti na papíře…). Seznam hlídá test proti registru definic: nová část modelu se musí zařadit sem, nebo
// mezi vyjmenované výjimky s důvodem.
import type { CollisionMode } from '../clipboard/definitions.ts';
import type { RecordPart } from '../integrity/names.ts';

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
}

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
  display('styles', 'Styly'),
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
  lib('electroGroups', 'Skupiny elektro'),
  lib('roomCategories', 'Kategorie místností'),
  // Jen parametrické profily (PS8: závislost šablon předmětů); kreslené odkazují na blok – až s ED6.
  lib('profiles', 'Profily (parametrické)'),
  lib('stairRules', 'Pravidla schodišť'),
  lib('railingRules', 'Pravidla zábradlí'),
  plain('sectionPresets', 'Styly řezu', 'library'),
  plain('schedules', 'Výkazy a legendy', 'library'),
  plain('views', 'Uložené pohledy', 'views'),
  plain('views3d', '3D pohledy', 'views'),
];

/**
 * Definice, které se nepřebírají, s důvodem: stavba projektu (podlaží se párují podle názvu, nepřenášejí se),
 * varianty a typy skupin patří prvkům, napojení a rozvinuté pohledy místností jsou vazby na prvky.
 */
export const NOT_STANDARDS: readonly RecordPart[] = [
  'buildings',
  'storeys',
  'variantSets',
  'groupTypes',
  'relations',
  'roomElevations',
  // Výkresy patří projektu; složky výkresů přinese šablona při vzniku projektu (převzetí až podle potřeby).
  'sheets',
  'sheetFolders',
  // Složky pohledů drží pohledy projektu; do projektu je přinese šablona (template/strip.ts).
  'viewFolders',
  // Výkres kusu patří ke kusu v projektu.
  'pieceDrawings',
  // Vlastní razítka mají kresbu ve 2D kresbě projektu – přenos do šablony / standardu až s V3+ (STAV-vykresy).
  'titleBlocks',
  // Kategorie značek 2D (Z1) patří k blokům projektu – do šablony s knihovnou značek (Z3).
  'symbolCategories',
  // Bloky Editoru 2D (ED2) mají kresbu ve 2D kresbě projektu – knihovna symbolů do šablony až s ED6.
  'blocks',
  // Styly čel (A3c) odkazují na profily a materiály projektu – převzetí spolu s profily až s ED6 / A5.
  'frontStyles',
  // Sestavy nábytku (A5a) jsou obsah projektu (vztah mezi skříněmi); uložená sestava do knihovny až s A5b.
  'furnitureAssemblies',
  // Loga na dílcích (atyp A6) jdou s nábytkem, na kterém jsou (schránka, Moje atypy, převzatý typ skříně – assets.ts).
  'assets',
];

export const STANDARDS_SLOTS: readonly string[] = STANDARDS_PARTS.flatMap((p) => (p.slot ? [p.slot] : []));

export const partOf = (key: string): StandardsPart | undefined => STANDARDS_PARTS.find((p) => p.key === key);
export const partOfSlot = (slot: string): StandardsPart =>
  STANDARDS_PARTS.find((p) => p.slot === slot) as StandardsPart;
