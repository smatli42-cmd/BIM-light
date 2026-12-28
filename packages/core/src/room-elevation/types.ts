// Rozvinutý pohled místnosti = výkres obkladu (prvky stavby 9, základ 26; Revit Interior Elevation, Archicad
// Interior Elevation): pohled zevnitř na každou stěnu místnosti se zónami, spárořezem, otvory a kótami,
// u celé místnosti navíc dlažba podlahy a podhled stropu (pohled nahoru zrcadlově), mají-li formát.
// Pohled si drží jen odkaz na místnost (a stěnu); kresba se vždy počítá z modelu (základ 4).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { GraphicView } from '../view/types.ts';

export const ELEVATION_FIXTURES = ['items', 'outlets'] as const;
export type ElevationFixtures = (typeof ELEVATION_FIXTURES)[number];

export interface RoomElevation extends GraphicView {
  readonly id: Id;
  readonly name: string;
  readonly roomId: Id;
  /** Jedna stěna (klíč `wallId:strana`), nebo null = všechny stěny místnosti, podlaha a strop. */
  readonly face: string | null;
  /** Měřítko (jmenovatel); mění jen tloušťky čar (základ 29). */
  readonly scale: number;
  /** Zařazený mezi Pohledy Organizátoru (připraven na výkres; připomínka k V2). Chybí = ne. */
  readonly inViews?: boolean;
  /**
   * Zvýraznit úzké řezy výplní (rozhodnutí uživatele 2026-12-07: výchozí vypnuto – červené dlaždice mátly,
   * vypadaly jako jiná dlažba). Počet úzkých řezů je ve výkazu dlaždic vždy.
   */
  readonly narrowCuts?: boolean;
  /**
   * Předměty na stěnách (navrh-zarizovaci-predmety, Z3): `items` = předměty s kótami os a výšek, `outlets` = navíc
   * vývody vody a odpadu. Chybí = bez předmětů (dosavadní výkres obkladu).
   */
  readonly fixtures?: ElevationFixtures;
  /**
   * Ruční posun výřezů na výkrese (fronta PR1210-2, Revit / Archicad: výřez na listu jde přetáhnout):
   * klíč výřezu (klíč panelu `wallId:strana/úsek`, `floor`, `ceiling`, `legend`, `plan`) → posun (mm výkresu)
   * od automatické polohy. Chybí = automatické rozmístění.
   */
  readonly offsets?: Readonly<Record<string, Vec2>>;
  /**
   * Výřezy odebrané z výkresu (VO4, Revit: smazání pohledu ze značky interiérového pohledu, Archicad: výběr
   * stran): klíče jako u `offsets`. Model se nemění; rozpiska počítá jen viditelné pohledy, automatické
   * rozmístění skryté vynechá. Chybí = vše viditelné.
   */
  readonly hidden?: readonly string[];
}

/** Výchozí měřítko výkresu obkladu (praxe koupelen 1:20 – 1:25). */
export const DEFAULT_ROOM_ELEVATION_SCALE = 25;
