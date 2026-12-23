// Co z terénu ukázat ve 3D pohledu (navrh-teren T1a, info box Terén › Ve 3D).
import type { Id } from '../../ids/index.ts';
import type { TerrainView3d } from '../../view-3d/types.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { putView3d, view3dOf } from './view-3d.ts';

export const view3dSetTerrain = defineCommand<{ viewId: Id } & Partial<TerrainView3d>>({
  name: 'view3d.setTerrain',
  label: 'Terén ve 3D',
  description:
    'Nastaví, co 3D pohled ukáže z terénu (jen uvedené položky): photo = letecký snímek, contours = vrstevnice, ' +
    'parcels = hranice parcel, around = kolik metrů kolem domu (null = celý terén).',
  group: 'Zobrazení',
  params: S.object(
    {
      viewId: S.id,
      photo: { type: 'boolean' },
      contours: { type: 'boolean' },
      parcels: { type: 'boolean' },
      around: {
        oneOf: [S.number('m', { minimum: 1, maximum: 1000 }), { type: 'null' }],
        description: 'metry kolem domu, null = celý terén',
      },
    },
    ['viewId'],
  ),
  run(model, { viewId, ...set }) {
    const v = view3dOf(model, viewId);
    return { model: putView3d(model, { ...v, terrain: { ...v.terrain, ...set } }) };
  },
});
