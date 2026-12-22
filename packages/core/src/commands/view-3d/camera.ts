// Kamera uloženého 3D pohledu a jeho velikost na výkrese (3D pohled na výkrese, STAV-vykresy). Otáčení ve 3D okně
// pohled nemění; uloží ho až tlačítko Uložit pohled kamery = příkaz view3d.setCamera.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import {
  DEFAULT_ASPECT,
  DEFAULT_FOCAL,
  DEFAULT_PAPER_WIDTH,
  DIRECTION_3D,
  DIRECTIONS_3D,
  convertCamera,
  fitCamera,
  FOCAL_RANGE,
  type Camera3d,
  type Direction3d,
} from '../../view-3d/camera.ts';
import { PROJECTIONS, type Point3, type Projection3d, type View3d } from '../../view-3d/types.ts';
import { cameraOf, viewBounds } from '../../view-3d-drawing/content.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { scaledCrops, withoutCrops } from './on-sheet.ts';
import { POINT3, putView3d, view3dOf } from './view-3d.ts';

export interface CameraInput {
  readonly direction?: Direction3d;
  readonly position?: Point3;
  readonly target?: Point3;
  readonly projection?: Projection3d;
  readonly focalLength?: number;
  readonly height?: number;
  readonly aspect?: number;
}

export const CAMERA_FIELDS = {
  direction: S.enumOf(
    DIRECTIONS_3D,
    'hotový směr na celý obsah pohledu: axonometrie z rohů south-east / south-west / north-east / north-west, ' +
      'front = zepředu (od jihu), back = zezadu, left / right = z boků, top = shora',
  ),
  position: { ...POINT3, description: 'poloha kamery v mm (osy modelu, z nad ±0,000)' },
  target: { ...POINT3, description: 'bod, na který se kamera dívá (střed obrazu), v mm' },
  projection: S.enumOf(PROJECTIONS, 'perspective | axonometric; chybí = projekce pohledu'),
  focalLength: S.number('ohnisko perspektivy v mm (políčko 36 × 24; výchozí 33)', {
    minimum: FOCAL_RANGE[0],
    maximum: FOCAL_RANGE[1],
  }),
  height: S.number('výška obrazu v cíli (mm modelu) – přiblížení axonometrie ve 3D okně', { minimum: 1 }),
  aspect: S.number('šířka : výška obrazu (rámeček perspektivy na výkrese), výchozí 1,5', {
    minimum: 0.2,
    maximum: 5,
  }),
} as const;

const same = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1;

/** Nová kamera pohledu: hotový směr, daná poloha a cíl, nebo úprava uložené (jen uvedené položky). */
function nextCamera(m: Model, v: View3d, projection: Projection3d, p: CameraInput): Camera3d {
  if (p.direction && (p.position || p.target))
    fail('invalid', 'Zadej buď hotový směr direction, nebo polohu position a cíl target');
  if (!!p.position !== !!p.target) fail('invalid', 'Poloha kamery position a cíl target patří k sobě');
  const { focalLength, aspect } = p;
  if (p.direction) {
    const o = {
      aspect: aspect ?? v.camera?.aspect ?? DEFAULT_ASPECT,
      focalLength: focalLength ?? v.camera?.focalLength ?? DEFAULT_FOCAL,
    };
    return fitCamera(viewBounds(m, v), DIRECTION_3D[p.direction].from, projection, o);
  }
  const own = p.position ? v.camera : cameraOf(m, v);
  const old = own && projection !== v.projection ? convertCamera(own, projection) : own;
  const { position = old?.position, target = old?.target } = p;
  if (!position || !target || same(position, target))
    return fail('invalid', 'Kamera a její cíl nesmí být v jednom místě');
  const dist = Math.hypot(position.x - target.x, position.y - target.y, position.z - target.z);
  return {
    position,
    target,
    focalLength: focalLength ?? old?.focalLength ?? DEFAULT_FOCAL,
    height: p.height ?? old?.height ?? dist,
    aspect: aspect ?? old?.aspect ?? DEFAULT_ASPECT,
  };
}

/** Pohled s novou kamerou; jiná projekce zruší ořez kreseb na výkresech. */
export function withCamera(m: Model, v: View3d, p: CameraInput): Model {
  const projection = p.projection ?? v.projection;
  const camera = nextCamera(m, v, projection, p);
  const base = projection === v.projection ? m : withoutCrops(m, v.id);
  return putView3d(base, { ...v, projection, camera, inViews: v.inViews ?? true });
}

export const view3dSetCamera = defineCommand<{ viewId: Id } & CameraInput>({
  name: 'view3d.setCamera',
  label: 'Uložit pohled kamery',
  description:
    'Uloží 3D pohledu kameru – otevření pohledu ji obnoví a kresba na výkrese ji používá (otáčení v okně ji ' +
    'nemění). Buď direction (hotový směr na celý obsah), nebo position + target; bez nich se upraví jen ' +
    'uvedené položky (ohnisko, poměr stran). Pohled se zařadí mezi Pohledy (Organizátor). Pro výkres je ' +
    'nejčastější { direction, projection: "axonometric" }; kameru vrací view3d.list.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, ...CAMERA_FIELDS }, ['viewId']),
  examples: [
    { viewId: 'VIEW3D_ID', direction: 'south-east', projection: 'axonometric' },
    {
      viewId: 'VIEW3D_ID',
      position: { x: 12000, y: -9000, z: 5000 },
      target: { x: 4000, y: 3000, z: 1500 },
      projection: 'perspective',
      focalLength: 35,
    },
  ],
  run: (model, { viewId, ...p }) => ({ model: withCamera(model, view3dOf(model, viewId), p) }),
});

export const view3dSetScale = defineCommand<{ viewId: Id; scale?: number; paperWidth?: number }>({
  name: 'view3d.setScale',
  label: 'Velikost 3D pohledu na výkrese',
  description:
    'Velikost 3D pohledu na výkrese: axonometrie má měřítko scale (100 = 1:100), perspektiva měřítko nemá – ' +
    'zadává se šířka obrazu na papíře paperWidth v mm. Patří pohledu, změní se na všech výkresech.',
  group: 'Zobrazení',
  params: S.object(
    {
      viewId: S.id,
      scale: S.number('jmenovatel měřítka axonometrie, výchozí 100', { minimum: 1, maximum: 5000 }),
      paperWidth: S.number('šířka perspektivy na papíře v mm, výchozí 150', { minimum: 20, maximum: 1500 }),
    },
    ['viewId'],
  ),
  examples: [{ viewId: 'VIEW3D_ID', scale: 50 }],
  run(model, p) {
    const v = view3dOf(model, p.viewId);
    if (p.scale === undefined && p.paperWidth === undefined)
      fail('invalid', 'Zadej scale (axonometrie) nebo paperWidth (perspektiva)');
    const k = (p.paperWidth ?? 0) / (v.paperWidth ?? DEFAULT_PAPER_WIDTH);
    const m = k && v.projection === 'perspective' ? scaledCrops(model, v.id, k) : model;
    const { scale = v.scale, paperWidth = v.paperWidth } = p;
    const size = { ...(scale && { scale }), ...(paperWidth && { paperWidth }) };
    return { model: putView3d(m, { ...v, ...size }) };
  },
});

export const view3dSetOpenCabinets = defineCommand<{ viewId: Id; open: boolean }>({
  name: 'view3d.setOpenCabinets',
  label: 'Skříně s otevřenými dvířky',
  description:
    'Ukáže ve 3D pohledu (v okně i na výkrese) skříně s otevřenými dvířky, takže je vidět vnitřek.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, open: { type: 'boolean' } }, ['viewId', 'open']),
  run: (model, p) => ({
    model: putView3d(model, { ...view3dOf(model, p.viewId), openCabinets: p.open }),
  }),
});
