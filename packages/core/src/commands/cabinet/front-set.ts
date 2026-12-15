// Obsah pole nezávislých čel (atyp A2): čelo, pant, druh pantu, zásuvky, výsuv a úchytka – stejné volby
// jako čelo přihrádky (cabinet.setSpace), jen v mřížce čel. Prosklení cabinet.setGlazing a poloha úchytky
// cabinet.setHandle s `fronts: true`.
import { MAX_RUNNER, MIN_RUNNER, RUNNER_STEP } from '../../cabinet/drawers.ts';
import type { FrontCell } from '../../cabinet/front-grid.ts';
import { CABINET_HANDLE_KINDS, type CabinetHandleSpec } from '../../cabinet/handles.ts';
import {
  DOOR_HINGES,
  DOOR_OVERLAYS,
  MAX_DRAWERS,
  SPACE_FRONTS,
  type DoorHinge,
  type DoorOverlay,
  type SpaceFront,
} from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { GridPathError, replaceAt } from '../../panel-grid/edit.ts';
import type { GridPath } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { changeFronts, FRONT_PATH } from './front-grid.ts';
import { GROUP } from './shared.ts';

interface Params {
  cabinetId: Id;
  path: GridPath;
  front?: SpaceFront;
  hinge?: DoorHinge;
  overlay?: DoorOverlay;
  drawers?: number;
  drawerDepth?: number | null;
  handle?: CabinetHandleSpec | null;
}

/** Pole s novým obsahem: null odebere (úchytku, výsuv), čísla zaokrouhlí. */
function patched(cell: FrontCell, p: Params): FrontCell {
  const { handle, drawerDepth, cabinetId: _c, path: _p, ...rest } = p;
  const h0 = handle === null ? (({ handle: _h, ...x }) => x)(cell) : cell;
  const base = drawerDepth === null ? (({ drawerDepth: _d, ...x }) => x)(h0) : h0;
  const next: FrontCell = {
    ...base,
    ...rest,
    ...(handle && { handle: { ...cell.handle, ...handle } }),
    ...(p.drawers !== undefined && { drawers: Math.round(p.drawers) }),
    ...(typeof drawerDepth === 'number' && {
      drawerDepth: Math.round(drawerDepth / RUNNER_STEP) * RUNNER_STEP,
    }),
  };
  return next.front === 'door' && !next.hinge ? { ...next, hinge: 'left' } : next;
}

export const cabinetSetFront = defineCommand<Params>({
  name: 'cabinet.setFront',
  label: 'Obsah čela',
  description:
    'Obsah pole nezávislých čel path skříně cabinetId: front (none = otevřené, door = dvířka, doors = pár, ' +
    'filler = výplň, drawers = zásuvky, integrated = čelo spotřebiče), hinge = závěs jedněch dvířek left / ' +
    'right, overlay = druh pantu (full naložený / half polonaložený / inset vložený), drawers = počet ' +
    'zásuvek, drawerDepth = délka výsuvu (null = podle přihrádky za čelem), handle = úchytka {kind, length} ' +
    'nebo null. Pant mimo bok / příčku a zásuvky přes dvě přihrádky se nezakazují, vrátí hlášku.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      path: FRONT_PATH,
      front: S.enumOf(SPACE_FRONTS, 'čelo: none / door / doors / filler / drawers / integrated'),
      hinge: S.enumOf(DOOR_HINGES, 'jedna dvířka: závěs left / right'),
      overlay: S.enumOf(DOOR_OVERLAYS, 'druh pantu: full / half / inset'),
      drawers: S.number('počet zásuvek nad sebou', { minimum: 1, maximum: MAX_DRAWERS }),
      drawerDepth: {
        oneOf: [
          S.number('délka výsuvu zásuvek (mm, po 50)', { minimum: MIN_RUNNER, maximum: MAX_RUNNER }),
          { type: 'null' },
        ],
      },
      handle: {
        oneOf: [
          S.object(
            {
              kind: S.enumOf(CABINET_HANDLE_KINDS, 'úchytka: bar / knob / edge / push'),
              length: S.number('rozteč madla / délka lišty (mm)', { minimum: 16, maximum: 3000 }),
            },
            ['kind'],
          ),
          { type: 'null' },
        ],
      },
    },
    ['cabinetId', 'path'],
  ),
  examples: [{ cabinetId: '<id skříně>', path: [1], front: 'door', hinge: 'right' }],
  run(model, p) {
    return changeFronts(model, p.cabinetId, (root) =>
      replaceAt(root, p.path, (n) => {
        if (n.kind !== 'panel') throw new GridPathError('Obsah má jen pole čel, ne dělení');
        return patched(n as FrontCell, p);
      }),
    );
  },
});
