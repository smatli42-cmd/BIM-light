// Dotaz na nezávislá čela skříně (atyp A2, navrh-atyp-nabytek-2 3.8): pole mřížky čel s obrysem a obsahem,
// dělení a hlášky nesouladu s vnitřkem – stejná data, ze kterých editor kreslí čela (základ 15).
import { frontProblems } from '../cabinet/front-checks.ts';
import { laidFronts, type FrontCell } from '../cabinet/front-grid.ts';
import { roleThickness } from '../cabinet/roles.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { nodeAt } from '../panel-grid/edit.ts';
import type { GridSplit } from '../panel-grid/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export const cabinetFronts = defineQuery<{ cabinetId: string }, unknown>({
  name: 'cabinet.fronts',
  label: 'Nezávislá čela skříně',
  description:
    'Nezávislá čela skříně cabinetId: independent (false = čela podle přihrádek, zapne ' +
    'cabinet.setFrontsIndependent), cells (path = cesta pro cabinet.splitFront / setFront / setFrontSize, ' +
    'x0 / x1 / z0 / z1 obrys čela v pohledu na čelo, width / height, front, hinge, overlay, drawers, ' +
    'handle, glazing, fixed = pevná velikost v dělení), splits (path, dir) a problems (hlášky nesouladu ' +
    's vnitřkem: pant bez boku / příčky, dvířka přes příčku, zásuvky přes víc přihrádek).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run: (m, p) => {
    const c = m.cabinets?.[p.cabinetId] ?? fail('not-found', `Skříň ${p.cabinetId} neexistuje`);
    if (!c.fronts || !c.corpus) return { independent: false, cells: [], splits: [], problems: [] };
    const root = c.fronts;
    const lay = laidFronts(c.corpus, roleThickness(c.roles, 'carcass'), root);
    const fixed = (path: readonly number[]) =>
      path.length > 0 &&
      (nodeAt<FrontCell>(root, path.slice(0, -1)) as GridSplit<FrontCell>).sizes[
        path[path.length - 1] as number
      ] != null;
    return {
      independent: true,
      cells: lay.panels.map(({ path, rect: r, panel }) => ({
        path,
        ...{ x0: r1(r.x0), x1: r1(r.x1), z0: r1(r.z0), z1: r1(r.z1) },
        ...{ width: r1(r.x1 - r.x0), height: r1(r.z1 - r.z0) },
        front: panel.front,
        hinge: panel.hinge ?? null,
        overlay: panel.overlay ?? 'full',
        drawers: panel.front === 'drawers' ? (panel.drawers ?? 3) : 0,
        drawerHeights: panel.drawerHeights ?? null,
        handle: panel.handle ?? null,
        glazing: panel.glazing?.kind ?? null,
        fixed: fixed(path),
      })),
      splits: lay.splits.map((x) => ({ path: x.path, dir: x.dir })),
      problems: frontProblems(c),
    };
  },
});
