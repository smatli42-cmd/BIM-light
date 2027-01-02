// Počítadla práce pro hlídané testy výkonu (revize 45-2, bod 3 „Překreslování“): kolikrát se od spuštění
// počítalo něco drahého z modelu (geometrie stěn podlaží, rozložení kóty, zkušební běh příkazu…). Test
// odečte stav před a po a hlídá, že pohyb myši bez změny modelu nic z toho nepočítá znovu. Počty jsou
// deterministické (na rozdíl od času); do výpočtů ani do modelu nezasahují.

/** Druhy hlídané práce. */
export type WorkKind =
  /** Sestavení geometrie všech stěn podlaží (napojení, líce, obrysy). */
  | 'wallGeometry'
  /** Seznam stěn pohledu, které jde vybrat. */
  | 'selectableWalls'
  /** Místnosti pohledu pro zásah myší (obrysy a rámečky razítek). */
  | 'roomPick'
  /** Rozložení jedné trvalé kóty (čáry, text, poloha čísla). */
  | 'dimensionLayout'
  /** Kresba 3D pohledu (tělesa, viditelné čáry a plochy). */
  | 'drawView3d'
  /** Zkušební běh příkazu pro náhled (celý příkaz včetně následných úprav). */
  | 'preview'
  /** Výpočet tabulky výkazu (průchod všemi prvky zdroje včetně výměr). */
  | 'schedule'
  | 'roofSlope'
  /** Dvojice stěn, u které přichytávání hledá průsečíky lících (fronta 38-1). */
  | 'snapPair'
  /** Geometrie jedné stěny (líce, vrstvy, obrys) sestavená z modelu (fronta 01-7, 31-1). */
  | 'wallBuild'
  /** Výška jedné stěny (vazba na podlaží, desku a střechu) spočítaná z modelu (fronta 11-2). */
  | 'wallHeight'
  /** Plochy a hrany prvků řezu pro výběr a přichytávání (fronta 32-2). */
  | 'sectionShapes'
  /** Prvky viditelné v řezu a model bez skrytých (fronta 32-1). */
  | 'sectionElements'
  /** Tvar všech základů (fronta ZK-1). */
  | 'foundation'
  /** Sestavení rejstříku napojení stěn z celého seznamu vztahů (fronta 10-1). */
  | 'connectionIndex'
  /** Dvojice stěna × deska, u které se počítá překryv v půdorysu (fronta 12-1). */
  | 'slabWallPair'
  /** Zkouška, jestli bod stěny leží v obrysu nosné desky (spodek a vršek stěny). */
  | 'slabUnderWall'
  /** Úsečka obrysu desky zkoušená proti jedné stěně při hledání dotyku (fronta VJ-2). */
  | 'slabEdgeWall'
  /** Hledání stěn kolem místností jednoho podlaží průchodem celého domu. */
  | 'boundingWalls'
  /** Dvojice hran obrysů stěn zkoušená při hledání místností (fronta 26-1). */
  | 'roomEdgePair'
  /** Geometrie všech místností podlaží (fronta 26-2). */
  | 'roomSet'
  /** Geometrie jedné místnosti včetně výšek a objemu (fronta VJ-3). */
  | 'roomGeometry'
  /** Sestavení kresby řezu (fronta 31-1). */
  | 'sectionDrawing'
  /** Kresba stavby v řezu bez anotací, obsah řezu, řezané kusy stěny / desky / střechy, kus nábytku v řezu. */
  | 'sectionBody'
  | 'sectionContent'
  | 'sectionCut'
  | 'sectionFurniture'
  /** Obálka obrysu prvku, který v řezu zakrývá malbu nebo obklad. */
  | 'sectionRingBox'
  /** Světlost nebo zalomené vrstvy jednoho otvoru proříznuté rovinou řezu. */
  | 'sectionHole'
  /** Množinová operace mnohoúhelníků spočítaná knihovnou, ne vzatá z paměti (fronta VJ-1, V3-1). */
  | 'polygonClip'
  /** Vodorovný trám jako zarážka stěny: půdorys a spodní líc z tělesa trámu (fronta VJ-1). */
  | 'beamStop'
  /** Hrana tělesa zkoušená, jestli se na ní povrch láme (hrany ve 3D). */
  | 'solidEdge'
  /** Přepočet krovu jedné střechy (generátor trámů). */
  | 'roofFrame'
  /** Pole mřížky prohledané při hledání bodů na hraně (napojení stěn a pasů). */
  | 'edgeCells'
  /** Ploška tělesa zkoušená při hledání hloubky v bodě výkresu (zakrývání v řezu a pohledu). */
  | 'depthFace'
  /** Nálezy kontroly celého modelu pro odpověď AI (kolize nábytku, schodiště). */
  | 'findings'
  /** Výška předmětu nebo pracovní desky z jejích těles (kóta na nábytek). */
  | 'furnitureLevel';

const counts: Record<WorkKind, number> = {
  wallGeometry: 0,
  selectableWalls: 0,
  roomPick: 0,
  dimensionLayout: 0,
  drawView3d: 0,
  preview: 0,
  schedule: 0,
  snapPair: 0,
  wallBuild: 0,
  wallHeight: 0,
  sectionShapes: 0,
  sectionElements: 0,
  foundation: 0,
  connectionIndex: 0,
  slabWallPair: 0,
  slabUnderWall: 0,
  slabEdgeWall: 0,
  boundingWalls: 0,
  roomEdgePair: 0,
  roomSet: 0,
  roomGeometry: 0,
  sectionDrawing: 0,
  sectionBody: 0,
  sectionContent: 0,
  sectionCut: 0,
  sectionFurniture: 0,
  sectionRingBox: 0,
  sectionHole: 0,
  polygonClip: 0,
  beamStop: 0,
  solidEdge: 0,
  roofFrame: 0,
  roofSlope: 0,
  edgeCells: 0,
  depthFace: 0,
  findings: 0,
  furnitureLevel: 0,
};

/** Zapíše vykonanou práci (běžně jednu). */
export function countWork(kind: WorkKind, by = 1): void {
  counts[kind] += by;
}

/** Stav počítadel (kopie) – test si ho vezme před a po a porovná rozdíl. */
export const workCounts = (): Readonly<Record<WorkKind, number>> => ({ ...counts });

/** Rozdíl počítadel od dřívějšího stavu `since`. */
export function workSince(since: Readonly<Record<WorkKind, number>>): Record<WorkKind, number> {
  const now = workCounts();
  const out = { ...now };
  for (const k of Object.keys(now) as WorkKind[]) out[k] = now[k] - since[k];
  return out;
}
