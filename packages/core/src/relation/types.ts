// Vztahy jako samostatné uložené objekty (základ 1).
// Napojení stěn (základ 24): IFC IfcRelConnectsPathElements s typem ATSTART / ATEND / ATPATH.
import type { FoundationRelation } from '../footing/types.ts';
import type { Id } from '../ids/index.ts';

/** Místo napojení na stěně: začátek, konec, nebo kdekoli po délce (hostitel u T napojení). */
export type ConnectionType = 'ATSTART' | 'ATEND' | 'ATPATH';

export interface ConnectionSide {
  readonly wallId: Id;
  readonly at: ConnectionType;
}

/**
 * Napojení dvou stěn. Roh: ATEND–ATSTART (nebo jiná dvojice konců).
 * T napojení: `relating` je hostitel s ATPATH, `related` je stěna, jejíž konec na něm leží.
 * Kříž X: obě strany ATPATH, `relating` vyhrává při stejné prioritě materiálů.
 */
export interface WallConnection {
  readonly id: Id;
  readonly kind: 'wall-connection';
  readonly relating: ConnectionSide;
  readonly related: ConnectionSide;
  /** „Nespojovat“ (jako Disallow Join): konce se kreslí jako volné, obrysy se jen překryjí (plán stěn Z2). */
  readonly noJoin?: boolean;
  /**
   * Geometrický styl rohu L (hlášení uživatele 2026-11-29, Ardit „Napojení“): chybí = automaticky podle
   * priorit materiálů; `miter` = nosné vrstvy pokosem; `butt` = na tupo, stěna `throughWallId` je průběžná
   * (její nosná vrstva jde na vnější líc nosné vrstvy druhé). Ostatní vrstvy vždy podle priorit spojování.
   */
  readonly joinStyle?: JoinStyle;
  /** U `butt`: průběžná stěna (jedna ze dvou stěn vztahu). */
  readonly throughWallId?: Id;
}

/** Uložený styl rohu (bez „automaticky“ – to je chybějící pole). */
export type JoinStyle = 'miter' | 'butt';

/** Všechny druhy vztahů: napojení stěn a základ – stěna (přibudou otvor–stěna, výplň–otvor…). */
export type Relation = WallConnection | FoundationRelation;
