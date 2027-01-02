// Části modelu, které jsou seznam záznamů podle id, a jejich česká jména do hlášek kontroly celistvosti.
// Seznam hlídá test proti prázdnému projektu: nová část modelu bez řádku zde = červený test.
import type { Model } from '../model/types.ts';

/** Část modelu = seznam záznamů podle id. */
export type RecordPart = {
  [K in keyof Model]-?: Model[K] extends Readonly<Record<string, { readonly id: string }>> ? K : never;
}[keyof Model];

/** Jméno záznamu: [kdo (1. pád, do začátku věty), koho (co chybí)]. */
export const PART_NAMES: Readonly<Record<RecordPart, readonly [string, string]>> = {
  buildings: ['Budova', 'budova'],
  storeys: ['Podlaží', 'podlaží'],
  materials: ['Materiál', 'materiál'],
  wallTypes: ['Typ stěny', 'typ stěny'],
  slabTypes: ['Typ desky', 'typ desky'],
  roofTypes: ['Typ střechy', 'typ střechy'],
  beamTypes: ['Typ trámu', 'typ trámu'],
  roofFrames: ['Krov', 'krov'],
  dormers: ['Vikýř', 'vikýř'],
  dormerTypes: ['Typ vikýře', 'typ vikýře'],
  stairs: ['Schodiště', 'schodiště'],
  stairTypes: ['Typ schodiště', 'typ schodiště'],
  stairRules: ['Pravidla schodiště', 'sada pravidel schodiště'],
  railings: ['Zábradlí', 'zábradlí'],
  railingTypes: ['Typ zábradlí', 'typ zábradlí'],
  railingRules: ['Pravidla zábradlí', 'sada pravidel zábradlí'],
  cabinets: ['Skříň', 'skříň'],
  cabinetTypes: ['Typ skříně', 'typ skříně'],
  items: ['Předmět', 'předmět'],
  itemTypes: ['Typ předmětu', 'typ předmětu'],
  itemTemplates: ['Šablona předmětu', 'šablona předmětu'],
  worktops: ['Pracovní deska', 'pracovní deska'],
  footings: ['Základ', 'základ'],
  footingTypes: ['Typ základu', 'typ základu'],
  ceilings: ['Podhled', 'podhled'],
  beamBoxes: ['Kaslík na trám', 'kaslík na trám'],
  ceilingTypes: ['Typ podhledu', 'typ podhledu'],
  ceilingEdgeTypes: ['Druh hrany podhledu', 'druh hrany podhledu'],
  tableStyles: ['Styl tabulky', 'styl tabulky'],
  ceilingPresets: ['Předloha podhledu', 'předloha podhledu'],
  atypLibrary: ['Položka Moje atypy', 'položka Moje atypy'],
  atypCategories: ['Kategorie Moje atypy', 'kategorie Moje atypy'],
  furnitureAssemblies: ['Nábytková sestava', 'nábytková sestava'],
  compositions: ['Skladba', 'skladba'],
  elements: ['Prvek', 'prvek'],
  openings: ['Otvor', 'otvor'],
  windowTypes: ['Typ okna / dveří', 'typ okna / dveří'],
  slabOpenings: ['Otvor v desce', 'otvor v desce'],
  drains: ['Vpusť', 'vpusť'],
  drainTypes: ['Typ vpusti', 'typ vpusti'],
  rooms: ['Místnost', 'místnost'],
  roomCategories: ['Kategorie místností', 'kategorie místností'],
  coveringTypes: ['Typ úpravy povrchu', 'typ úpravy povrchu'],
  relations: ['Napojení stěn', 'napojení'],
  dimensions: ['Kóta', 'kóta'],
  variantSets: ['Sada variant', 'sada variant'],
  views: ['Pohled', 'pohled'],
  views3d: ['3D pohled', '3D pohled'],
  sections: ['Řez', 'řez'],
  sectionPresets: ['Styl řezu', 'styl řezu'],
  roomElevations: ['Rozvinutý pohled', 'rozvinutý pohled'],
  levelDims: ['Výšková kóta', 'výšková kóta'],
  planLevelDims: ['Výšková kóta v půdorysu', 'výšková kóta v půdorysu'],
  sectionDims: ['Kóta v řezu', 'kóta v řezu'],
  compositionTags: ['Popis skladby', 'popis skladby'],
  schedules: ['Výkaz', 'výkaz'],
  wallTags: ['Značka typu stěny', 'značka typu stěny'],
  electroGroups: ['Skupina elektro', 'skupina elektro'],
  electroTypes: ['Typ elektro prvku', 'typ elektro prvku'],
  electroElements: ['Elektro prvek', 'elektro prvek'],
  groups: ['Skupina', 'skupina'],
  groupTypes: ['Typ skupiny', 'typ skupiny'],
  drafts: ['2D kresba', '2D kresba'],
  sheets: ['Výkres', 'výkres'],
  sheetFolders: ['Složka výkresů', 'složka výkresů'],
  viewFolders: ['Složka pohledů', 'složka pohledů'],
  pieceDrawings: ['Výkres kusu', 'výkres kusu'],
  titleBlocks: ['Razítko', 'razítko'],
  blocks: ['Blok 2D', 'blok 2D'],
  symbols: ['Značka 2D', 'značka 2D'],
  symbolCategories: ['Kategorie značek', 'kategorie značek'],
  profiles: ['Profil', 'profil'],
  frontStyles: ['Styl čela', 'styl čela'],
  assets: ['Grafický soubor', 'grafický soubor'],
};

export const RECORD_PARTS = Object.keys(PART_NAMES) as RecordPart[];

/** Části modelu, které nejsou seznam záznamů (jeden objekt nebo číslo). */
export const SINGLE_PARTS = [
  'schemaVersion',
  'project',
  'joinPriorities',
  'display',
  'elevationsAround',
  'site',
  'setHidden',
] as const satisfies readonly (keyof Model)[];

/** Části nastavení zobrazení se záznamy podle id. */
export const DISPLAY_PARTS = {
  layers: ['Vrstva', 'vrstva'],
  layerCombinations: ['Kombinace vrstev', 'kombinace vrstev'],
  rules: ['Pravidlo grafiky', 'pravidlo grafiky'],
  overrideCombinations: ['Kombinace přepisů', 'kombinace přepisů (filtr)'],
  styles: ['Sada', 'sada'],
} as const;

export type DisplayPart = keyof typeof DISPLAY_PARTS;

/** Jména prvků stavby podle kategorie (část `elements`). */
export const ELEMENT_NAMES: Readonly<Record<string, readonly [string, string]>> = {
  wall: ['Stěna', 'stěna'],
  slab: ['Deska', 'deska'],
  roof: ['Střecha', 'střecha'],
  beam: ['Trám', 'trám'],
};
