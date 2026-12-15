// Hostitel motoru úprav 2D kresby (engine.ts): co plocha dodá (převod, přichycení, kresba pod kurzorem,
// výběr) a paměť polí, která myš nezadá – sdílené všemi plochami.
import type { DraftOwner, Id, Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { ToolId } from '../../types.ts';

/** Plocha, na které se upravuje (půdorys, okno řezu, papír výkresu a razítka). */
export interface EditHost {
  readonly s: Session;
  px(n: number): number;
  /** Přichycení bodu (od předchozího bodu, Shift = 0 / 90°, Alt vypne). */
  snap(raw: Vec2, from: Vec2 | null, shift: boolean, alt: boolean): { point: Vec2; label: string | null };
  /** Položka kresby této plochy pod kurzorem. */
  pick(p: Vec2): Id | null;
  /** Všechna kresba této plochy. */
  owned(): Id[];
  /** Vybraná kresba této plochy. */
  selected(): Id[];
  /** Vlastník kresby plochy (nová kresba ED3, ED4). */
  owner(): DraftOwner;
  /** Měřítko textu pro výběr oknem (půdorys a řez podle pohledu; papír 1). */
  textScale?(): number;
}

/** Zapamatované hodnoty polí, která myš nezadá (počet v poli, řady a sloupce; Rozhodl Code 6). */
export const MEMORY = new Map<ToolId, (number | null)[]>();
