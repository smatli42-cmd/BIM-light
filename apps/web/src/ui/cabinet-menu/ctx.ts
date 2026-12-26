// Kontext levého panelu nábytku: dnešní PanelCtx (vybraná přihrádka, šířka obrázků) a otevření seznamu dílců.
import {
  frontCellRef,
  isFittingId,
  isLegId,
  isPartPick,
  isRailId,
  type Board,
  type Cabinet,
  type GridPath,
} from '@bim-light/core';
import { pickedBoardsOf, pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import type { PanelCtx } from '../cabinet-panel/CabinetPanel.tsx';
import { currentLeaf, leavesOf } from '../cabinet-panel/summary.ts';

export interface MenuCtx extends PanelCtx {
  /** Otevře seznam dílců pod kresbou. */
  readonly onParts: () => void;
}

/** Šířka obrázků dnešních polí v bodech: úzký panel, široký vedle seznamu skupin. */
const PIC_W = { narrow: 248, wide: 316 };

/** První vybraný skutečný dílec (ne tyč, kování ani nožka). */
export function pickedBoard(c: Cabinet): Board | undefined {
  const other = (x: string) => isRailId(x) || isFittingId(x) || isLegId(x) || isPartPick(x);
  const id = pickedBoardsOf(c.id).find((x) => !other(x));
  return id ? c.boards.find((b) => b.id === id) : undefined;
}

/** Pole, na které působí funkce čel: přihrádka, nebo pole nezávislých čel. */
export interface FrontAt {
  readonly path: GridPath;
  readonly fronts: boolean;
}

/** Vybrané přihrádky nebo přihrádka vybraného čela; jediná přihrádka platí i bez výběru. null = nic vybráno. */
export function frontsAt(c: Cabinet): readonly FrontAt[] | null {
  const b = pickedBoard(c);
  const ref = b && frontCellRef(b);
  if (ref) return [{ path: ref.path, fronts: ref.grid === 'fronts' }];
  const all = leavesOf(c).map((l) => l.path);
  const under = (p: GridPath) => all.filter((q) => p.every((v, i) => q[i] === v));
  const picked = b ? [] : pickedSpacesOf(c.id).flatMap(under);
  if (picked.length) return picked.map((path) => ({ path, fronts: false }));
  return all.length === 1 && !b ? [{ path: all[0] as GridPath, fronts: false }] : null;
}

export function menuCtx(s: Session, c: Cabinet, wide: boolean, onParts: () => void): MenuCtx {
  const front = frontsAt(c)?.[0];
  return {
    ...{ s, c, wide, onParts },
    w: wide ? PIC_W.wide : PIC_W.narrow,
    sel: currentLeaf(c, front && !front.fronts ? [front.path] : pickedSpacesOf(c.id)),
    pick: (i) => {
      const leaf = leavesOf(c)[i];
      if (leaf) pickSpaces(s, c.id, [leaf.path]);
    },
  };
}
