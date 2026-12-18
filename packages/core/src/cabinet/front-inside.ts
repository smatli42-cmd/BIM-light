// Vnitřek skříně s nezávislými čely (atyp A2, navrh-atyp-nabytek-2 3.8): čela se generují z mřížky čel,
// police a korpusy zásuvek z přihrádek. Zásuvky pole čel stojí v přihrádce, kterou čelo nejvíc překrývá
// (výsuv podle ní, korpus oříznutý světlostí přihrádky a šířkou čela); přihrádka se zásuvkami nemá police.
import type { LaidPanel } from '../panel-grid/layout.ts';
import type { GridRect } from '../panel-grid/types.ts';
import type { Ctx } from './corpus.ts';
import { drawerBoxes } from './drawers.ts';
import { FACE, laidFronts, type FrontCell, type FrontNode } from './front-grid.ts';
import { fronts, overlayOf } from './fronts.ts';
import { shelves } from './shelves-gen.ts';
import type { Gen } from './spaces.ts';
import type { CabinetSpace } from './types.ts';

const key = (path: readonly number[]) => path.join('.') || 'r';

/** Plocha překryvu dvou obdélníků v rovině čela. */
export const overlapArea = (a: GridRect, b: GridRect) =>
  Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
  Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0));

/** Index přihrádky, kterou obdélník nejvíc překrývá (-1 = žádnou). */
export function mostOverlap(spaces: readonly { rect: GridRect }[], r: GridRect): number {
  let best = -1;
  let area = 0;
  spaces.forEach((s, i) => {
    const a = overlapArea(s.rect, r);
    if (a > area + 1e-6) [best, area] = [i, a];
  });
  return best;
}

type Spaces = readonly LaidPanel<CabinetSpace>[];
type Cells = readonly LaidPanel<FrontCell>[];

/** Police a korpusy zásuvek přihrádek pod nezávislými čely. */
export function faceInside(ctx: Ctx, spaces: Spaces, cells: Cells): Gen[] {
  const owner = cells.map((x) => (x.panel.front === 'drawers' ? mostOverlap(spaces, x.rect) : -1));
  return spaces.flatMap((sp, i) => {
    const mine = cells.filter((_, k) => owner[k] === i);
    if (mine.length)
      return mine.flatMap((x) => {
        const r = { ...sp.rect, x0: Math.max(sp.rect.x0, x.rect.x0), x1: Math.min(sp.rect.x1, x.rect.x1) };
        return drawerBoxes(ctx, `f${key(x.path)}`, x.panel, r, x.rect);
      });
    const lead = cells[mostOverlap(cells, sp.rect)]?.panel;
    const front = lead ? { front: lead.front, overlay: overlayOf(lead) } : { front: 'none' as const };
    return shelves(ctx, sp.path, sp.rect, {
      shelves: sp.panel.shelves,
      ...(sp.panel.pullOuts && { pullOuts: sp.panel.pullOuts }),
      ...front,
    });
  });
}

/** Pole nezávislých čel s obrysem a jejich dílce (klíč `face:<pole>:i`). */
export function faceFronts(ctx: Ctx, faces: FrontNode): { cells: Cells; boards: Gen[] } {
  const cells = laidFronts(ctx.p, ctx.t('carcass'), faces).panels;
  return { cells, boards: cells.flatMap((x) => fronts(ctx, x.path, x.panel, x.rect, FACE)) };
}
