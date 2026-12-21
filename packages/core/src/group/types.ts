// Skupiny prvků (pravidla-interakce: Skupiny prvků; Revit Model Group, Archicad Group, IFC IfcGroup).
// Skupina i typ skupiny jsou záznamy v modelu. Členství drží skupina (jako IfcRelAssignsToGroup);
// prvek svou skupinu najde přes index `groupOf` (members.ts) – jeden zdroj pravdy, nic se nerozjede.
import type { Id } from '../ids/index.ts';

/**
 * Umístění instance skupiny (posun, otočení, zrcadlení) vůči ostatním instancím téhož typu.
 * Rozdíl umístění dvou propojených instancí = transformace, kterou se obsah přenáší.
 * Fáze A (bez služby K1): přenáší se jen posun; otočení a zrcadlení jsou uložené, zatím 0 / false.
 */
export interface GroupPlacement {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Natočení kolem svislé osy ve stupních (proti směru hodinových ručiček). */
  readonly rotationDeg: number;
  readonly mirrored: boolean;
}

export const ORIGIN_PLACEMENT: GroupPlacement = { x: 0, y: 0, z: 0, rotationDeg: 0, mirrored: false };

/** Typ skupiny (Revit Group Type): název sdílejí všechny propojené instance. */
export interface GroupType {
  readonly id: Id;
  /** Název, např. „Plná vazba V1“. */
  readonly name: string;
}

/** Instance skupiny: odkaz na typ + umístění + členové (prvky, otvory, kóty, místnosti, sestavy i jiné skupiny). */
export interface Group {
  readonly id: Id;
  readonly typeId: Id;
  readonly storeyId: Id;
  readonly placement: GroupPlacement;
  /** Id přímých členů; člen může být i jiná skupina (vnořená) nebo celá sestava nábytku (S2). */
  readonly memberIds: readonly Id[];
  /**
   * Prvky vyloučené z této instance (Revit Exclude, skupiny-rozbor 8): zůstanou v typu i v ostatních
   * instancích, tady se nekreslí, nevybírají, nepočítají do výkazů ani IFC. Chybí = žádné.
   */
  readonly excluded?: readonly Id[];
}
