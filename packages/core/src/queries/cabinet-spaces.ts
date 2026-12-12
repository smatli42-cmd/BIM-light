// Dotaz na přihrádky skříně (navrh-editor-skrine 2.3, E2): cesty, obdélníky ve světlosti korpusu (na čele),
// obsah a velikost – stejná data, ze kterých editor kreslí přihrádky a kóty (základ 15).
import { drawerCount } from '../cabinet/drawers.ts';
import { laidSpaces } from '../cabinet/spaces.ts';
import type { CabinetSpace, SpaceNode } from '../cabinet/types.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { nodeAt } from '../panel-grid/edit.ts';
import type { GridSplit } from '../panel-grid/types.ts';
import { spacesOf } from '../cabinet/spaces.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export const cabinetSpaces = defineQuery<{ cabinetId: string }, unknown>({
  name: 'cabinet.spaces',
  label: 'Přihrádky skříně',
  description:
    'Přihrádky skříně cabinetId: spaces (path = cesta pro cabinet.setSpace / splitSpace / setSpaceSize, ' +
    'x0 / x1 / z0 / z1 = světlost v pohledu na čelo v lokální soustavě skříně, width / height světlost, ' +
    'shelves, front, hinge, drawers = počet zásuvek, overlay = druh pantu, handle = úchytka {kind, length} nebo null, rail = šatní tyč, fixed = pevná velikost v dělení, nebo rovnoměrná) a splits (dělení: path, ' +
    'dir cols / rows, frontOnly = jen čelo).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run: (m, p) => {
    const c = m.cabinets?.[p.cabinetId] ?? fail('not-found', `Skříň ${p.cabinetId} neexistuje`);
    const root = spacesOf(c);
    const { spaces, splits } = laidSpaces(c);
    const fixed = (path: readonly number[]) => {
      if (!path.length) return false;
      const parent = nodeAt<CabinetSpace>(root, path.slice(0, -1)) as GridSplit<CabinetSpace>;
      return parent.sizes[path[path.length - 1] as number] != null;
    };
    return {
      spaces: spaces.map(({ path, rect: r, panel }) => ({
        path,
        x0: r1(r.x0),
        x1: r1(r.x1),
        z0: r1(r.z0),
        z1: r1(r.z1),
        width: r1(r.x1 - r.x0),
        height: r1(r.z1 - r.z0),
        shelves: panel.shelves,
        front: panel.front,
        hinge: panel.hinge ?? null,
        drawers: panel.front === 'drawers' ? drawerCount(panel) : 0,
        overlay: panel.overlay ?? 'full',
        handle: panel.handle ?? null,
        rail: !!panel.rail,
        fixed: fixed(path),
      })),
      splits: splits.map((x) => ({
        path: x.path,
        dir: x.dir,
        frontOnly: (nodeAt<CabinetSpace>(root as SpaceNode, x.path) as GridSplit<CabinetSpace>).bar === 0,
      })),
    };
  },
});
