// Vikýř (rozhodnutí prvky stavby 15 – Vikýře: generátor typů + ruční odpojení; vzor Archicad Dormer,
// Revit Dormer Opening + stěny připojené ke střechám). Uložené je jen nastavení navázané na rovinu hlavní
// střechy; díly se počítají a jsou samostatné BIM prvky s `generator` = { vikýř, klíč dílu, zámek }:
// čelní stěna, dvě bočnice (stěny se spodkem na hlavní střeše a vrškem pod střechou vikýře), střecha
// vikýře, otvor v hlavní střeše. Okno v čele je běžná výplň otvoru v čelní stěně. Výměny v krovu dělá
// generátor krovu u každého otvoru ve střeše (roof-frame/trimmers.ts). Zatím jen pultový vikýř.
import type { Id } from '../ids/index.ts';
import type { Status, VariantRef } from '../model/types.ts';

/** Typ vikýře; data jsou připravená i pro další tvary (sedlový, valbový, volské oko). */
export type DormerKind = 'shed';
export const DORMER_KINDS: readonly DormerKind[] = ['shed'];

/**
 * Kde stojí čelo: na hlavní střeše (vikýř v ploše střechy, parapet nad krytinou), nebo v líci fasády
 * (čelo od podlahy / nadezdívky přeruší okap – francouzská okna do podlahy).
 */
export type DormerFront = 'roof' | 'facade';
export const DORMER_FRONTS: readonly DormerFront[] = ['roof', 'facade'];

/** Nastavení vikýře – ploché, aby šlo stejně do příkazu, info boxu i nástroje (základ 15). */
export interface DormerSettings {
  readonly kind: DormerKind;
  readonly front: DormerFront;
  /** Čelo v líci fasády: spodek čela nad podlažím hlavní střechy (mm; 0 = podlaha podkroví). */
  readonly frontBase: number;
  /** Šířka mezi vnějšími líci bočnic (mm). */
  readonly width: number;
  /** Výška čela: od spodku čela (horní líc hlavní střechy, u fasády spodek stěny) ke spodnímu líci krokví vikýře (mm). */
  readonly frontHeight: number;
  /** Odstup od okapu: vodorovně od referenční čáry okapu hlavní střechy k vnějšímu líci čela (mm). */
  readonly eaveDistance: number;
  /** Sklon střechy vikýře (°). */
  readonly slope: number;
  /** Přesah střechy vikýře před čelem a po stranách (mm, vodorovně za ref. čáru). */
  readonly overhangFront: number;
  readonly overhangSide: number;
  /** Typ stěn čela a bočnic a typ střechy vikýře. */
  readonly wallTypeId: Id;
  readonly roofTypeId: Id;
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

export const DORMER_LIMITS = {
  width: [600, 12000],
  frontBase: [-1000, 5000],
  frontHeight: [300, 5000],
  eaveDistance: [0, 30000],
  slope: [3, 45],
  overhangFront: [0, 1500],
  overhangSide: [0, 1500],
} as const;

export const DEFAULT_DORMER = {
  kind: 'shed',
  front: 'roof',
  frontBase: 0,
  width: 2600,
  frontHeight: 1800,
  eaveDistance: 800,
  slope: 15,
  overhangFront: 400,
  overhangSide: 250,
} as const;
