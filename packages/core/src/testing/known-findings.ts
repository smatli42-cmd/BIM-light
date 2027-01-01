// Co smí kontrola modelu (dotaz model.check) hlásit v ukázkách (revize 12-29). Ukázka, která tu není, je bez
// nálezu. Nový nález = buď plané hlášení (oprav kontrolu), nebo chyba ukázky (oprav ukázku).
import type { CheckKind } from '../check/walls.ts';

/** Ukázky, které nález předvádějí. */
const SHOWN: Readonly<Record<string, readonly CheckKind[]>> = {
  'teren-vykresy': ['terrainRt'],
  'zaklady-kontrola': ['footingMissing', 'footingOffset', 'footingShallow'],
  venec: ['openingInRing'],
  'z10-kontrola': ['overlap', 'short', 'unconnected'],
};

/** Skutečné nedostatky ukázek: kontrola má pravdu, ukázka se zatím neopravila. */
const DUM = ['drainCount', 'drainEdge', 'furnitureWall', 'plateOutsideCore'] as const;
const FLAWS: Readonly<Record<string, readonly CheckKind[]>> = {
  // Rodinný dům a ukázky z něj: jedna vpusť bez přepadu, vpusť blízko atiky, skříň S1 v obloukové příčce, pozednice nad
  // izolací (krov jde podle hrany střechy a ta vede po vnějším líci zdi).
  dum: DUM,
  'ui-pripominky': DUM,
  'popis-skladeb': DUM,
  rezy: DUM,
  '3d-povrchy': DUM,
  '3d-lista': DUM,
  'plocha-strecha-p4': ['drainCount'],
  odvodneni: ['drainEdge'],
  // Vnitřní stěny končí 480 mm před obvodovou (její tloušťka jde ven).
  'editor-typu-skladby': ['drainCount', 'unconnected'],
  // Skříně kreslené k referenční čáře stěny, ne k jejímu líci.
  'oznaceni-druhu': ['furnitureWall'],
  sestavy: ['furnitureWall'],
  'spolecne-dily': ['furnitureWall'],
  uchytky: ['furnitureWall'],
  'vlastni-madla': ['furnitureWall'],
  'paleta-c': ['furnitureWall'],
  'pult-2v': ['furnitureWall'],
  'rozhrani-infobox': ['furnitureWall'],
  a3b: ['furnitureWall'],
  i1c: ['furnitureWall'],
  hladiny: ['furnitureWall'],
  'hladiny-sede': ['furnitureWall'],
  police: ['furnitureWall'],
  interier: ['furnitureWall'],
  vykresy: ['furnitureWall'],
  predmet: ['furnitureWall', 'seatingClash'],
  // Dřez nebo varná deska nad skříňkou se stropem nebo s přední lištou.
  'koupelna-druhy': ['seatingClash'],
  linka: ['seatingClash'],
  'zakryvani-pudorys': ['seatingClash'],
  'docasne-koty': ['seatingClash'],
  'menu-skupiny': ['seatingClash'],
  'deska-spoje': ['seatingClash'],
  spotrebice: ['seatingClash'],
  kuchyn: ['seatingClash'],
};

/** Druhy nálezů, které kontrola v ukázce hlásí (seřazené); žádné = prázdný seznam. */
export const knownFindings = (key: string): readonly CheckKind[] => SHOWN[key] ?? FLAWS[key] ?? [];
