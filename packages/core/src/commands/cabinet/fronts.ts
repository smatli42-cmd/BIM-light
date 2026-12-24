// Příkazy nezávislých čel (atyp A2, navrh-atyp-nabytek-2 3.8, Rozhodl Code 7 – podle Polyboardu): zapnout
// (kopie dnešních čel) / vypnout (čela podle přihrádek), rozdělit pole čel, sloučit, obsah pole (čelo, pant,
// druh pantu, zásuvky, úchytka), velikost pole. Vnitřek korpusu se nehne; nesoulad = hláška. Jeden krok Zpět.
import { drawerShare } from '../../cabinet/drawers.ts';
import { facesFromSpaces } from '../../cabinet/front-copy.ts';
import type { FrontCell } from '../../cabinet/front-grid.ts';
import type { Id } from '../../ids/index.ts';
import { GridPathError, mergeAt, nodeAt, replaceAt, setSplit } from '../../panel-grid/edit.ts';
import type { GridPath, GridSplit, SplitDir } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { changeFronts, FRONT_PATH, withFaces, withNotes } from './front-grid.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

export const cabinetSetFrontsIndependent = defineCommand<{ cabinetId: Id; on: boolean }>({
  name: 'cabinet.setFrontsIndependent',
  label: 'Nezávislá čela',
  description:
    'Nezávislá (nesymetrická) čela skříně cabinetId: on = true zkopíruje dnešní čela přihrádek do vlastní ' +
    'mřížky čel přes celé čelo skříně (dál se dělí a mění zvlášť: cabinet.splitFront, setFront, ' +
    'setFrontSize; vnitřek korpusu se nehne). on = false vrátí čela podle přihrádek (ruční dělení čel se ' +
    'ztratí). Mřížku a hlášky nesouladu ukáže dotaz cabinet.fronts.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, on: { type: 'boolean' } }, ['cabinetId', 'on']),
  examples: [{ cabinetId: '<id skříně>', on: true }],
  run(model, { cabinetId, on }) {
    const c = cabinetOf(model, cabinetId);
    if (!!c.fronts === on) return { model };
    return withNotes(putCabinet(model, withFaces(c, on ? facesFromSpaces(c) : undefined)), cabinetId);
  },
});

/** Kopie pole do n dílů: pár dvířek do sloupců = jedna dvířka každému, zásuvky do řad se rozdělí. */
function copies(cell: FrontCell, dir: SplitDir, n: number): FrontCell[] {
  return Array.from({ length: n }, (_, i): FrontCell => {
    if (dir === 'rows' && cell.drawers !== undefined) {
      const { drawerHeights: _h, ...rest } = cell;
      return { ...rest, drawers: drawerShare(cell.drawers, n, i) };
    }
    if (dir === 'cols' && cell.front === 'doors')
      return { ...cell, front: 'door', hinge: i < n / 2 ? 'left' : 'right' };
    return cell;
  });
}

export const cabinetSplitFront = defineCommand<{
  cabinetId: Id;
  path: GridPath;
  dir: SplitDir;
  count?: number;
}>({
  name: 'cabinet.splitFront',
  label: 'Rozdělit čelo',
  description:
    'Rozdělí pole nezávislých čel path na count (výchozí 2) stejných čel: dir cols = vedle sebe, rows = nad ' +
    'sebou; spára 3 mm. Nová čela převezmou obsah pole (pár dvířek do sloupců = jedna dvířka každému). ' +
    'Příčky a police korpusu stojí.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      path: FRONT_PATH,
      dir: S.enumOf(['cols', 'rows'], 'cols vedle sebe / rows nad sebou'),
      count: S.number('počet čel', { minimum: 2, maximum: 12 }),
    },
    ['cabinetId', 'path', 'dir'],
  ),
  examples: [{ cabinetId: '<id skříně>', path: [], dir: 'cols', count: 3 }],
  run(model, { cabinetId, path, dir, count = 2 }) {
    const n = Math.round(count);
    return changeFronts(model, cabinetId, (root) =>
      replaceAt(root, path, (x) => {
        if (x.kind !== 'panel') throw new GridPathError('Rozdělit jde jen pole čel, ne dělení');
        const kids = copies(x as FrontCell, dir, n);
        return { kind: 'split', dir, bar: null, sizes: kids.map(() => null), children: kids };
      }),
    );
  },
});

export const cabinetMergeFront = defineCommand<{ cabinetId: Id; path: GridPath }>({
  name: 'cabinet.mergeFront',
  label: 'Sloučit čela',
  description:
    'Zruší dělení nezávislých čel na path (nebo dělení, ve kterém pole leží): zůstane obsah prvního pole.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, path: FRONT_PATH }, ['cabinetId', 'path']),
  run: (model, { cabinetId, path }) => changeFronts(model, cabinetId, (root) => mergeAt(root, path)),
});

export const cabinetSetFrontSize = defineCommand<{
  cabinetId: Id;
  path: GridPath;
  size?: number | null;
  equal?: boolean;
}>({
  name: 'cabinet.setFrontSize',
  label: 'Velikost čela',
  description:
    'Velikost pole nezávislých čel path v jeho dělení: size = viditelný rozměr čela v mm (šířka sloupce / ' +
    'výška řady), pevný; null = rovnoměrné (dělí si zbytek). equal = true srovná všechna čela dělení. ' +
    'Tah spáry a kóta k hraně čela v editoru dělají totéž.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      path: FRONT_PATH,
      size: { oneOf: [S.number('viditelný rozměr čela (mm)', { minimum: 1 }), { type: 'null' }] },
      equal: { type: 'boolean', description: 'true = všechna čela dělení stejná' },
    },
    ['cabinetId', 'path'],
  ),
  run(model, { cabinetId, path, size, equal }) {
    if (!path.length) fail('invalid', 'Celé čelo nemá velikost v dělení – rozměry mění cabinet.setCorpus');
    const at = path.slice(0, -1);
    const i = path[path.length - 1] as number;
    return changeFronts(model, cabinetId, (root) => {
      const sp = nodeAt(root, at);
      if (sp.kind !== 'split') throw new GridPathError('Pole neleží v dělení');
      const split = sp as GridSplit<FrontCell>;
      if (!split.children[i]) throw new GridPathError(`V dělení není díl ${i}`);
      const sizes = equal
        ? split.sizes.map(() => null)
        : split.sizes.map((v, k) => (k !== i ? v : size == null ? null : Math.round(size * 10) / 10));
      return setSplit(root, at, { sizes });
    });
  },
});
