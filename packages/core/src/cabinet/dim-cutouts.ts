// Řídicí kóta k otvoru v dílci (připomínka uživatele k náhledu A1 2026-12-15 / 2: „plné kótování“): bod kóty
// může odkazovat i na hranu ručního výřezu dílce. Výřez je v rovině dílce (u po délce, v po šířce od rohu
// dílce); jako kvádr v soustavě skříně má tloušťku dílce. Natočený výřez (ne po 90°) a výřez předmětu se
// nekótují – jejich hrany nejsou kolmé k pohledu, resp. je počítá typ předmětu.
import { isDerivedCutout, type Cutout } from '../cutout/types.ts';
import type { DimAnchor, LocalAxis } from './dim-anchors.ts';
import { boardBox, type LocalBox } from './frame.ts';
import { cabinetRails, isRailId, railBox } from './rails.ts';
import type { Board, BoardOrientation, Cabinet } from './types.ts';

/** Osy roviny dílce v soustavě skříně: [u po délce, v po šířce]. */
export const PLANE_AXES: Readonly<Record<BoardOrientation, readonly [LocalAxis, LocalAxis]>> = {
  front: ['x', 'z'],
  side: ['y', 'z'],
  flat: ['x', 'y'],
};

const SIZE = { x: 'dx', y: 'dy', z: 'dz' } as const;

/** Rozměr výřezu v rovině dílce po osách u a v (natočení o 90° prohodí). null = šikmý výřez. */
export function cutoutSpan(cu: Cutout): readonly [number, number] | null {
  const q = cu.angle / 90;
  if (Math.abs(q - Math.round(q)) > 1e-6) return null;
  const d = cu.shape === 'circle' ? cu.width : cu.depth;
  return Math.abs(Math.round(q)) % 2 ? [d, cu.width] : [cu.width, d];
}

/** Kvádr výřezu v soustavě skříně (tloušťka dílce); null = výřez se nekótuje. */
export function cutoutBox(b: Board, cu: Cutout): LocalBox | null {
  const span = cutoutSpan(cu);
  if (!span || isDerivedCutout(cu)) return null;
  const k = boardBox(b);
  const [u, v] = PLANE_AXES[b.orientation];
  return {
    ...k,
    [u]: k[u] + cu.x - span[0] / 2,
    [SIZE[u]]: span[0],
    [v]: k[v] + cu.y - span[1] / 2,
    [SIZE[v]]: span[1],
  } as LocalBox;
}

/** Kvádr, na který odkaz míří (dílec nebo jeho výřez); null = už ve skříni není. */
export function anchorBox(c: Cabinet, a: DimAnchor): LocalBox | null {
  if (isRailId(a.board)) {
    const k = railBox(c, a.board);
    return k && a.axis ? axisBox(k) : k;
  }
  const b = c.boards.find((x) => x.id === a.board);
  if (!b) return null;
  if (!a.cutout) return boardBox(b);
  const cu = b.cutouts?.find((x) => x.id === a.cutout);
  return cu ? cutoutBox(b, cu) : null;
}

/** Klíč konce kóty: dílec, nebo `dílec#výřez`. */
export const anchorKey = (a: Pick<DimAnchor, 'board' | 'cutout'>): string =>
  a.cutout ? `${a.board}#${a.cutout}` : a.board;

/** Kótovatelné kvádry skříně: dílce a jejich ruční výřezy. */
/** Kvádr tyče sražený na osu (výška osy). */
const axisBox = (k: LocalBox): LocalBox => ({ ...k, z: k.z + k.dz / 2, dz: 0 });

/** Kótovatelné kvádry skříně: dílce, jejich ruční výřezy a šatní tyče (líce i osa, A2). */
export function anchorTargets(c: Cabinet): { board: string; cutout?: string; axis?: true; box: LocalBox }[] {
  const rails = cabinetRails(c).flatMap((r) => [
    { board: r.id, box: r.box },
    { board: r.id, axis: true as const, box: axisBox(r.box) },
  ]);
  return [...anchorBoards(c), ...rails];
}

function anchorBoards(c: Cabinet): { board: string; cutout?: string; box: LocalBox }[] {
  return c.boards.flatMap((b) => [
    { board: b.id, box: boardBox(b) },
    ...(b.cutouts ?? []).flatMap((cu) => {
      const box = cutoutBox(b, cu);
      return box ? [{ board: b.id, cutout: cu.id, box }] : [];
    }),
  ]);
}
