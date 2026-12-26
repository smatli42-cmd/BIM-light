// Kontext levého panelu nábytku: dnešní PanelCtx (vybraná přihrádka, šířka obrázků) a otevření seznamu dílců.
import {
  frontCellRef,
  frontFields,
  isFittingId,
  isLegId,
  isPartPick,
  isRailId,
  laidSpaces,
  type Board,
  type Cabinet,
  type FrontField,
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

/** Nezávislá čela před vybranými přihrádkami (střed přihrádky leží za čelem). */
function facesOver(c: Cabinet, paths: readonly GridPath[]): FrontAt[] {
  const spaces = laidSpaces(c).spaces.filter((q) => paths.some((p) => p.join() === q.path.join()));
  const mid = spaces.map(({ rect: r }) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2] as const);
  const over = ({ rect: r }: FrontField) =>
    mid.some(([x, z]) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
  return frontFields(c)
    .filter((f) => f.fronts && over(f))
    .map((f) => ({ path: f.path, fronts: true }));
}

/** Vybrané přihrádky; jediná přihrádka platí i bez výběru, `strict` jen skutečný výběr. null = nic vybráno. */
export function spacesAt(c: Cabinet, strict = false): readonly GridPath[] | null {
  const b = pickedBoard(c);
  const ref = b && frontCellRef(b);
  if (ref) return ref.grid === 'fronts' ? null : [ref.path];
  const all = leavesOf(c).map((l) => l.path);
  const under = (p: GridPath) => all.filter((q) => p.every((v, i) => q[i] === v));
  const picked = b ? [] : pickedSpacesOf(c.id).flatMap(under);
  if (picked.length) return picked;
  return all.length === 1 && !b && !strict ? [all[0] as GridPath] : null;
}

/** Pole čel, na která působí výběr: vybrané čelo, nebo čela vybraných přihrádek. */
export function frontsAt(c: Cabinet, strict = false): readonly FrontAt[] | null {
  const b = pickedBoard(c);
  const ref = b && frontCellRef(b);
  if (ref?.grid === 'fronts') return [{ path: ref.path, fronts: true }];
  const paths = spacesAt(c, strict);
  if (!paths) return null;
  if (!c.fronts) return paths.map((path) => ({ path, fronts: false }));
  const over = facesOver(c, paths);
  return over.length ? over : null;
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
