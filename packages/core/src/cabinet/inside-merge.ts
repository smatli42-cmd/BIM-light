// Obsah dvou přihrádek nad sebou slitých do jedné (rychlé skládání, pokyn uživatele 2026-12-27): zrušením pevné
// police nebo spáry v čele nesmí zmizet police, zásuvky ani tyče z ubrané přihrádky.
import { replaceAt } from '../panel-grid/edit.ts';
import type { GridPath, GridRect } from '../panel-grid/types.ts';
import { drawerCount } from './drawers.ts';
import { BELOW_TOP, nextRailId, type SpaceRail } from './rails.ts';
import { MAX_DRAWERS, type CabinetSpace, type SpaceNode } from './types.ts';

/** Tyče obou dílů: přesnou výšku drží, jen když slitá přihrádka pokryje oba (`whole`); jinak visí pod deskou. */
function mergedRails(kept: CabinetSpace, gone: CabinetSpace, r: GridRect | undefined, whole: boolean) {
  const rails: SpaceRail[] = [...(kept.rails ?? [])];
  for (const t of gone.rails ?? []) {
    const pull = t.kind === 'pullout';
    const { z, ...bare } = t;
    if (pull || !whole || !r) {
      if (!rails.some((x) => (x.kind === 'pullout') === pull)) rails.push({ ...bare, id: nextRailId(rails) });
    } else rails.push({ ...bare, id: nextRailId(rails), z: z ?? r.z1 - BELOW_TOP });
  }
  return rails;
}

/** Přihrádka na `path` převezme police, zásuvky a tyče zrušené přihrádky `gone` (její místo `r`). */
export function withContents(
  tree: SpaceNode,
  path: GridPath,
  gone: SpaceNode,
  r: GridRect | undefined,
  whole: boolean,
): SpaceNode {
  if (gone.kind !== 'panel') return tree;
  const g = gone as CabinetSpace;
  return replaceAt<CabinetSpace>(tree, path, (n) => {
    if (n.kind !== 'panel') return n;
    const pullOuts = (n.pullOuts ?? 0) + (g.pullOuts ?? 0);
    const rails = mergedRails(n, g, r, whole);
    const next = {
      ...n,
      shelves: n.shelves + g.shelves,
      ...(pullOuts && { pullOuts }),
      ...(rails.length && { rails }),
    };
    if (n.front !== 'drawers' || g.front !== 'drawers') return next;
    // Poměry výšek čel by k součtu neseděly.
    const { drawerHeights: _h, ...plain } = next;
    return { ...plain, drawers: Math.min(MAX_DRAWERS, drawerCount(n) + drawerCount(g)) };
  });
}
