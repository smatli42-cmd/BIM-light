// Nový uložený 3D pohled: prázdný, nebo kopie jiného (Uložit jako nový pohled), i s kamerou a jen s vybranými prvky.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { carriedTo } from '../../view/by-style.ts';
import { tempIsolate } from '../../view/temporary.ts';
import { hideableIds } from '../../view/hidden.ts';
import { newView3d, type Box3, type View3d } from '../../view-3d/types.ts';
import { fileBeside } from '../../view-folder/edit.ts';
import { storeyOf, styleOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { ELEMENT_IDS } from '../view/hidden.ts';
import { CAMERA_FIELDS, withCamera, type CameraInput } from './camera.ts';
import { BOX, putView3d, STOREYS, validBox, view3dOf } from './view-3d.ts';

interface Params {
  readonly name?: string;
  readonly fromViewId?: Id;
  readonly styleId?: Id;
  readonly storeyIds?: Id[] | null;
  readonly sectionBox?: Box3 | null;
  readonly elementIds?: Id[];
  readonly openCabinets?: boolean;
  readonly camera?: CameraInput;
}

/** Základ nového pohledu: kopie zdroje, nebo prázdný pohled se stylem. */
function baseView(m: Model, p: Params, id: Id): View3d {
  const names = Object.values(m.views3d).map((v) => v.name);
  const from = p.fromViewId ? view3dOf(m, p.fromViewId) : null;
  if (from) {
    const name = p.name?.trim() || uniqueName(names, from.name.replace(/ \(\d+\)$/, ''));
    const styled = p.styleId && p.styleId !== from.styleId ? carriedTo(from, p.styleId) : from;
    return { ...styled, id, name };
  }
  const styleId = p.styleId ?? Object.values(m.views)[0]?.styleId ?? '';
  return newView3d(id, p.name?.trim() || `3D ${names.length + 1}`, styleId);
}

export const view3dCreate = defineCommand<Params>({
  name: 'view3d.create',
  label: 'Nový 3D pohled',
  description:
    'Vytvoří uložený 3D pohled s názvem. fromViewId = kopie nastavení jiného 3D pohledu (Uložit jako nový ' +
    'pohled), styleId = styl (výchozí styl prvního pohledu), storeyIds = zobrazená podlaží (null = všechna), ' +
    'sectionBox = ořezový kvádr v mm (null = bez ořezu), elementIds = ukázat jen tyto prvky (skříň nebo atyp ' +
    'z výběru; 3D k výkresu kusu založí pieceDrawing.create › view3d), openCabinets = skříně s otevřenými dvířky, camera = kamera jako view3d.setCamera ' +
    '(např. { direction: "south-east", projection: "axonometric" }).',
  group: 'Zobrazení',
  params: S.object(
    {
      name: { type: 'string' },
      fromViewId: S.id,
      styleId: S.id,
      storeyIds: STOREYS,
      sectionBox: BOX,
      elementIds: { type: 'array', items: S.id, description: ELEMENT_IDS },
      openCabinets: { type: 'boolean' },
      camera: S.object(CAMERA_FIELDS, []),
    },
    [],
  ),
  examples: [
    { name: 'Axonometrie', camera: { direction: 'south-east', projection: 'axonometric' } },
    { name: 'Skříň 3D', elementIds: ['CABINET_ID'], openCabinets: true, camera: { direction: 'south-west' } },
  ],
  run(model, p, ctx) {
    const base = baseView(model, p, ctx.newId());
    styleOf(model, base.styleId);
    (p.storeyIds ?? []).forEach((id) => storeyOf(model, id));
    const only = p.elementIds && hideableIds(model, p.elementIds);
    if (only && !only.ids.length) fail('invalid', only.reason);
    const v: View3d = {
      ...base,
      ...(p.storeyIds !== undefined && { storeyIds: p.storeyIds }),
      ...(p.sectionBox !== undefined && { sectionBox: validBox(p.sectionBox) }),
      ...(only && { temporary: tempIsolate(only.ids) }),
      ...(p.openCabinets !== undefined && { openCabinets: p.openCabinets }),
    };
    const put = putView3d(model, v);
    const m = p.camera ? withCamera(put, v, p.camera) : put;
    const filed = p.fromViewId ? fileBeside(m, { kind: 'view3d', id: p.fromViewId }, v.id) : { model: m };
    return { ...filed, created: [v.id] };
  },
});
