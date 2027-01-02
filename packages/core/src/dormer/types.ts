// Vikýř (rozhodnutí prvky stavby 15 – Vikýře: generátor typů + ruční odpojení; vzor Archicad Dormer,
// Revit Dormer Opening + stěny připojené ke střechám). Uložené je jen nastavení navázané na rovinu hlavní
// střechy; díly se počítají a jsou samostatné BIM prvky s `generator` = { vikýř, klíč dílu, zámek }:
// čelní stěna, dvě bočnice (stěny se spodkem na hlavní střeše a vrškem pod střechou vikýře), střecha
// vikýře, otvor v hlavní střeše. Okno v čele je běžná výplň otvoru v čelní stěně. Výměny v krovu dělá
// generátor krovu u každého otvoru ve střeše (roof-frame/trimmers.ts). Zatím jen pultový vikýř.
// Typ vikýře (etapa 1 návrhu `docs/navrh-vikyre.md`, základ 21): tvar a skladby (typ stěny čela, bočnic,
// střechy vikýře) jsou v typu, instance nese jen rozměry a polohu (jako okno: typ + instance).
import type { Id } from '../ids/index.ts';
import type { Status, VariantRef } from '../model/types.ts';

/** Tvar vikýře; data jsou připravená i pro další tvary (sedlový, valbový, volské oko). */
export type DormerKind = 'shed';
export const DORMER_KINDS: readonly DormerKind[] = ['shed'];

/**
 * Kde stojí čelo: na hlavní střeše (vikýř v ploše střechy, parapet nad krytinou), nebo v líci fasády
 * (čelo od podlahy / nadezdívky přeruší okap – francouzská okna do podlahy).
 */
export type DormerFront = 'roof' | 'facade';
export const DORMER_FRONTS: readonly DormerFront[] = ['roof', 'facade'];

/**
 * Kam dobíhá střecha vikýře (hlášení uživatele 2026-12-01): `ridge` = horní líc vzadu na hřebeni hlavní
 * střechy (sníženém o `ridgeDrop`), sklon se spočítá (Revit / Archicad vikýř k hřebeni); `slope` = zadaný
 * sklon, střecha končí tam, kde se potká s hlavní střechou.
 */
export type DormerRoofTo = 'ridge' | 'slope';
export const DORMER_ROOF_TO: readonly DormerRoofTo[] = ['ridge', 'slope'];

/** Okap vikýře: jako typ střechy, nebo dutý bedněný (docs/navrh-podkrovi-detaily.md 3). */
export type DormerEave = 'roof' | 'hollow';
export const DORMER_EAVES: readonly DormerEave[] = ['roof', 'hollow'];

/** Nastavení vikýře – ploché, aby šlo stejně do příkazu, info boxu i nástroje (základ 15). */
export interface DormerSettings {
  /** Typ vikýře (tvar a skladby). */
  readonly typeId: Id;
  readonly front: DormerFront;
  /** Čelo v líci fasády: spodek čela nad podlažím hlavní střechy (mm; 0 = podlaha podkroví). */
  readonly frontBase: number;
  /** Šířka mezi vnějšími líci bočnic (mm). */
  readonly width: number;
  /** Výška čela: od spodku čela (horní líc hlavní střechy, u fasády spodek stěny) ke spodnímu líci krokví vikýře (mm). */
  readonly frontHeight: number;
  /** Odstup od okapu: vodorovně od referenční čáry okapu hlavní střechy k vnějšímu líci čela (mm). */
  readonly eaveDistance: number;
  /** Kam dobíhá střecha vikýře: na hřeben (sklon se spočítá), nebo zadaným sklonem. */
  readonly roofTo: DormerRoofTo;
  /** Na hřeben: horní líc střechy vikýře pod hřebenem o (mm, svisle; 0 = přesně na hřebeni). */
  readonly ridgeDrop: number;
  /** Sklon střechy vikýře (°) – jen `roofTo: 'slope'`. */
  readonly slope: number;
  /** Přesah střechy vikýře před čelem a po stranách (mm, vodorovně za ref. čáru). */
  readonly overhangFront: number;
  readonly overhangSide: number;
  /** Okap; dutý bedněný: výška čela, tloušťka prken a jejich materiál (null = jako podbití typu střechy). */
  readonly eave: DormerEave;
  readonly eaveHeight: number;
  readonly eaveBoard: number;
  readonly eaveMaterialId: Id | null;
  /** Rovný podhled ve vikýři a jeho světlá výška od podlahy místnosti (mm; docs/navrh-podkrovi-detaily.md 4). */
  readonly flatCeiling: boolean;
  readonly clearHeight: number;
}

/**
 * Typ vikýře (IfcBuildingElementProxyType „Dormer“; Archicad Dormer + Revit typy dílů): tvar a skladby dílů.
 * Změna typu přestaví všechny vikýře typu. Střecha bez typu (`roofTypeId: null`) má skladbu hlavní střechy.
 */
export interface DormerType {
  readonly id: Id;
  readonly name: string;
  /** Značka typu (V1, V2…). */
  readonly mark: string;
  readonly kind: DormerKind;
  readonly frontWallTypeId: Id;
  readonly cheekWallTypeId: Id;
  readonly roofTypeId: Id | null;
  /** Popis do výpisu; chybí = název typu. */
  readonly description?: string;
  /** Původ v knihovně (základ 21). */
  readonly source?: { readonly libraryId: string; readonly itemId: string; readonly version: number };
}

export interface Dormer {
  readonly id: Id;
  /** Hlavní střecha (hostitel) a hrana jejího obrysu, jejíž rovinou vikýř prochází (okap). */
  readonly roofId: Id;
  readonly edge: number;
  /** Poloha středu čela podél okapu od začátku hrany (mm). */
  readonly along: number;
  readonly status: Status;
  readonly variant: VariantRef;
  readonly settings: DormerSettings;
  /** Klíče dílů, které uživatel smazal (generátor je znovu nevytvoří). */
  readonly removed: readonly string[];
}

/** Klíče dílů vikýře. */
export const DORMER_PARTS = ['front', 'cheekA', 'cheekB', 'roof', 'hole'] as const;
export type DormerPart = (typeof DORMER_PARTS)[number];

/** Meze zadání. Skutečnou šířku hlídá rovina hlavní střechy (`geometry.ts` placeProblem): vikýř smí jít přes celou délku budovy. */
export const DORMER_LIMITS = {
  width: [600, 60000],
  frontBase: [-1000, 5000],
  frontHeight: [300, 5000],
  /** Záporný jen u čela v líci fasády: čelo stojí před okapem (zateplená fasáda před nosnou zdí). */
  eaveDistance: [-500, 30000],
  slope: [3, 45],
  ridgeDrop: [0, 3000],
  overhangFront: [0, 1500],
  overhangSide: [0, 1500],
  eaveHeight: [50, 1500],
  eaveBoard: [5, 60],
  clearHeight: [2000, 6000],
} as const;

export const DEFAULT_DORMER = {
  front: 'roof',
  frontBase: 0,
  width: 2600,
  frontHeight: 1800,
  eaveDistance: 800,
  roofTo: 'ridge',
  ridgeDrop: 0,
  slope: 15,
  overhangFront: 400,
  overhangSide: 250,
  eave: 'roof',
  eaveHeight: 300,
  eaveBoard: 20,
  eaveMaterialId: null,
  flatCeiling: false,
  clearHeight: 2500,
} as const;
