// Části modelu se záznamy podle id, které NEJSOU prvky: stavba projektu, knihovny typů a nastavení, vztahy,
// pohledy a výkazy. Spolu s registrem druhů (cross-rules.ts) musí pokrýt všechny části modelu – nová část
// bez zařazení sem nebo do registru = červený test úplnosti (registry.test.ts).
import type { RecordPart } from '../integrity/names.ts';

export const DEFINITION_PARTS = [
  // stavba projektu
  'buildings',
  'storeys',
  'variantSets',
  // knihovny: materiály, skladby, typy a sady pravidel
  'materials',
  'compositions',
  'wallTypes',
  'slabTypes',
  'roofTypes',
  'beamTypes',
  'dormerTypes',
  'stairTypes',
  'stairRules',
  'railingTypes',
  'railingRules',
  'windowTypes',
  'roomCategories',
  'coveringTypes',
  'electroGroups',
  'electroTypes',
  'cabinetTypes',
  'itemTypes',
  // vlastní šablony předmětů jako data (P2b PS2)
  'itemTemplates',
  'drainTypes',
  'footingTypes',
  'ceilingTypes',
  'ceilingEdgeTypes',
  // vlastní předlohy podhledů a Moje atypy (šablona nese všechno)
  'ceilingPresets',
  'atypLibrary',
  'atypCategories',
  // knihovna profilů (atyp A3a)
  'profiles',
  // styly čel skříní (atyp A3c)
  'frontStyles',
  // nahraná loga pro grafiku na dílcích (atyp A6)
  'assets',
  'groupTypes',
  'sectionPresets',
  // vztahy mezi prvky (základ 1, 24)
  'relations',
  // sestavy nábytku (A5a) – vztah mezi skříněmi, ne prvek
  'furnitureAssemblies',
  // pohledy a výkazy
  'views',
  'views3d',
  'roomElevations',
  'schedules',
  'tableStyles',
  // výkresy a jejich složky (návrh výkresových listů V2)
  'sheets',
  'sheetFolders',
  'viewFolders',
  'pieceDrawings',
  'titleBlocks',
  // bloky Editoru 2D (ED2)
  'blocks',
  // kategorie značek 2D (Z1)
  'symbolCategories',
] as const satisfies readonly RecordPart[];
