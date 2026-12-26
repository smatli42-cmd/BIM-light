// Obsah pole nezávislých čel (atyp A2): čelo, pant, druh pantu, zásuvky, výsuv a úchytka – stejné volby
// jako čelo přihrádky (cabinet.setSpace), jen v mřížce čel. Prosklení cabinet.setGlazing a poloha úchytky
// cabinet.setHandle s `fronts: true`.
import {
  DRAWER_HEIGHTS_SCHEMA,
  MAX_RUNNER,
  MIN_RUNNER,
  RUNNER_STEP,
  withDrawers,
} from '../../cabinet/drawers.ts';
import type { FrontCell } from '../../cabinet/front-grid.ts';
import {
  HANDLE_PARAM_DOC,
  HANDLE_SCHEMA,
  handleTypeFor,
  withHandleType,
  withOversizeNotes,
  type HandleParam,
} from './handle-type.ts';
import {
  DOOR_HINGES,
  HINGE_DOC,
  DOOR_OVERLAYS,
  MAX_DRAWERS,
  SPACE_FRONTS,
  type DoorHinge,
  type DoorOverlay,
  type SpaceFront,
} from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { GridPathError, replaceAt } from '../../panel-grid/edit.ts';
import type { GridPath } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { changeFronts, FRONT_PATH } from './front-grid.ts';
import { GROUP } from './shared.ts';
import { SLIDING_OFF_DOC, withoutSliding, withOffNote } from './sliding-off.ts';

interface Params {
  cabinetId: Id;
  path: GridPath;
  front?: SpaceFront;
  hinge?: DoorHinge;
  overlay?: DoorOverlay;
  drawers?: number;
  drawerHeights?: number[] | null;
  drawerDepth?: number | null;
  handle?: HandleParam | null;
}

/** Pole s novým obsahem: null odebere (úchytku, výsuv), čísla zaokrouhlí. */
function patched(model: Model, cell: FrontCell, p: Params, typeId: Id | undefined): FrontCell {
  const { handle, drawerDepth, drawers, drawerHeights, cabinetId: _c, path: _p, ...rest } = p;
  const c0 = withDrawers(cell, drawers, drawerHeights);
  const h0 = handle === null ? (({ handle: _h, ...x }) => x)(c0) : c0;
  const base = drawerDepth === null ? (({ drawerDepth: _d, ...x }) => x)(h0) : h0;
  const next: FrontCell = {
    ...base,
    ...rest,
    ...(handle && { handle: withHandleType(model, cell.handle, typeId) }),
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
    'right / top (výklop nahoru) / bottom (sklopná), overlay = druh pantu (full naložený / half polonaložený / inset vložený), drawers = počet ' +
    'zásuvek, drawerHeights = poměry výšek čel odspodu (nestejné zásuvky), drawerDepth = délka výsuvu (null = podle přihrádky za čelem). ' +
    HANDLE_PARAM_DOC +
    ' Pant mimo bok / příčku a zásuvky přes dvě přihrádky se nezakazují, vrátí hlášku.' +
    SLIDING_OFF_DOC,
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      path: FRONT_PATH,
      front: S.enumOf(SPACE_FRONTS, 'čelo: none / door / doors / filler / drawers / integrated'),
      hinge: S.enumOf(DOOR_HINGES, `jedna dvířka, závěs: ${HINGE_DOC}`),
      overlay: S.enumOf(DOOR_OVERLAYS, 'druh pantu: full / half / inset'),
      drawers: S.number('počet zásuvek nad sebou', { minimum: 1, maximum: MAX_DRAWERS }),
      drawerHeights: DRAWER_HEIGHTS_SCHEMA,
      drawerDepth: {
        oneOf: [
          S.number('délka výsuvu zásuvek (mm, po 50)', { minimum: MIN_RUNNER, maximum: MAX_RUNNER }),
          { type: 'null' },
        ],
      },
      handle: HANDLE_SCHEMA,
    },
    ['cabinetId', 'path'],
  ),
  examples: [{ cabinetId: '<id skříně>', path: [1], front: 'door', hinge: 'right' }],
  run(model, p, ctx) {
    const got = p.handle ? handleTypeFor(model, ctx, p.handle) : null;
    const bare = withoutSliding(got?.model ?? model, p.cabinetId, p.front);
    model = bare.model;
    const r = changeFronts(model, p.cabinetId, (root) =>
      replaceAt(root, p.path, (n) => {
        if (n.kind !== 'panel') throw new GridPathError('Obsah má jen pole čel, ne dělení');
        return patched(model, n as FrontCell, p, got?.typeId);
      }),
    );
    return withOffNote(got ? withOversizeNotes(r, p.cabinetId) : r, bare.off);
  },
});
