// Příkazy vzhledu 3D pohledu (lišta 3D okna podle Ardit Designeru): projekce, režim zobrazení, slunce
// a stíny, rovina řezu, mřížka. Nic z toho nemění prvky modelu.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { convertCamera } from '../../view-3d/camera.ts';
import { switchedHatchStates, type HatchPart } from '../../view/hatch-layers.ts';
import {
  PROJECTIONS,
  RENDER_MODES,
  type CutPlane3d,
  type Projection3d,
  type RenderMode3d,
  type Sun3d,
  type View3d,
} from '../../view-3d/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { withoutCrops } from './on-sheet.ts';
import { POINT3, putView3d, view3dOf } from './view-3d.ts';

/** Tlačítko Spáry / Povrchové šrafy = stav vrstvy Šrafy › Spárořez / Povrchové šrafy v pohledu (H1c). */
function switched(model: Model, v: View3d, part: HatchPart, visible: boolean | null): View3d {
  const layerStates = switchedHatchStates(model.display, v, part, visible);
  return { ...v, local: { ...v.local, layerStates } };
}

const viewParam = (key: string, schema: JsonSchema) =>
  S.object({ viewId: S.id, [key]: schema }, ['viewId', key]);

export const view3dSetProjection = defineCommand<{ viewId: Id; projection: Projection3d }>({
  name: 'view3d.setProjection',
  label: 'Projekce 3D',
  description: 'Přepne 3D pohled na perspektivu (perspective), nebo axonometrii (axonometric).',
  group: 'Zobrazení',
  params: viewParam('projection', S.enumOf(PROJECTIONS, 'perspective | axonometric')),
  run(model, p) {
    const v = view3dOf(model, p.viewId);
    if (v.projection === p.projection) return { model };
    const camera = v.camera && { camera: convertCamera(v.camera, p.projection) };
    // Kresba na výkrese má jinou velikost i jednotky: starý ořez by ukázal jiný kus.
    const m = withoutCrops(model, v.id);
    return { model: putView3d(m, { ...v, ...camera, projection: p.projection }) };
  },
});

export const view3dSetRenderMode = defineCommand<{ viewId: Id; mode: RenderMode3d }>({
  name: 'view3d.setRenderMode',
  label: 'Režim zobrazení 3D',
  description:
    'Režim zobrazení 3D pohledu: materials = materiály, white = bílý model, wireframe = čárový (drátový), ' +
    'hidden-lines = skryté hrany, sketch = skica (bílý model, kreslené hrany a stíny).',
  group: 'Zobrazení',
  params: viewParam('mode', S.enumOf(RENDER_MODES, 'režim zobrazení')),
  run: (model, p) => ({
    model: putView3d(model, { ...view3dOf(model, p.viewId), renderMode: p.mode }),
  }),
});

const SUN = S.object(
  {
    shadows: { type: 'boolean', description: 'vrhat stíny' },
    mode: S.enumOf(['manual', 'time'], 'manual = azimut a výška, time = podle data a času v místě stavby'),
    azimuth: S.number('° od severu po směru hodin'),
    altitude: S.number('° nad obzorem (0–90)'),
    date: { type: 'string', description: 'RRRR-MM-DD' },
    time: { type: 'string', description: 'HH:MM místního času' },
  },
  [],
);

function validSun(s: Sun3d): Sun3d {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date)) fail('invalid', 'Datum musí být RRRR-MM-DD');
  const day = new Date(`${s.date}T00:00:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== s.date)
    fail('invalid', `Datum ${s.date} neexistuje`);
  if (!/^\d{1,2}:\d{2}$/.test(s.time)) fail('invalid', 'Čas musí být HH:MM');
  const [h, min] = s.time.split(':').map(Number) as [number, number];
  if (h > 23 || min > 59) fail('invalid', `Čas ${s.time} neexistuje`);
  if (s.altitude < 0 || s.altitude > 90) fail('invalid', 'Výška slunce musí být 0–90°');
  return { ...s, azimuth: ((s.azimuth % 360) + 360) % 360 };
}

export const view3dSetSun = defineCommand<{ viewId: Id; sun: Partial<Sun3d> }>({
  name: 'view3d.setSun',
  label: 'Slunce a stíny',
  description:
    'Nastaví slunce 3D pohledu (jen uvedené položky): shadows = stíny, mode manual (azimuth, altitude) ' +
    'nebo time (date, time – poloha podle georeference stavby). Vypočtenou polohu ukáže view3d.list.',
  group: 'Zobrazení',
  params: viewParam('sun', SUN),
  run(model, p) {
    const v = view3dOf(model, p.viewId);
    return { model: putView3d(model, { ...v, sun: validSun({ ...v.sun, ...p.sun }) }) };
  },
});

export const view3dSetCutPlane = defineCommand<{ viewId: Id; plane: CutPlane3d | null }>({
  name: 'view3d.setCutPlane',
  label: 'Řez ve 3D',
  description:
    'Ořízne 3D pohled rovinou: origin = bod roviny (mm), normal = směr, kterým model zůstane ' +
    '(např. směr pohledu); null = bez 3D řezu. Řezné plochy se nevyplňují.',
  group: 'Zobrazení',
  params: viewParam('plane', {
    oneOf: [S.object({ origin: POINT3, normal: POINT3 }, ['origin', 'normal']), { type: 'null' }],
    description: 'rovina řezu, null = vypnout',
  }),
  run(model, p) {
    const v = view3dOf(model, p.viewId);
    if (!p.plane) return { model: putView3d(model, { ...v, cutPlane: null }) };
    const { x, y, z } = p.plane.normal;
    const len = Math.hypot(x, y, z);
    if (len < 1e-9) fail('invalid', 'Směr roviny řezu nesmí být nulový');
    const normal = { x: x / len, y: y / len, z: z / len };
    return { model: putView3d(model, { ...v, cutPlane: { origin: p.plane.origin, normal } }) };
  },
});

export const view3dSetGrid = defineCommand<{ viewId: Id; grid: boolean }>({
  name: 'view3d.setGrid',
  label: 'Mřížka ve 3D',
  description: 'Zapne / vypne mřížku v pracovní rovině 3D pohledu (úroveň aktivního podlaží).',
  group: 'Zobrazení',
  params: viewParam('grid', { type: 'boolean' }),
  run: (model, p) => ({ model: putView3d(model, { ...view3dOf(model, p.viewId), grid: p.grid }) }),
});

export const view3dSetTileJoints = defineCommand<{ viewId: Id; visible: boolean | null }>({
  name: 'view3d.setTileJoints',
  label: 'Spárořez ve 3D',
  description:
    'Zapne / vypne spáry obkladů a dlažeb ve 3D pohledu (čáry na povrchu, režim materiály, bílý model a ' +
    'skryté hrany). Je to zkratka vrstvy Šrafy › Spárořez v tomto pohledu: true = Normální, false = Skrytá, ' +
    'null = podle kombinace vrstev stylu (Studie má spárořez skrytý, Projekt vidět).',
  group: 'Zobrazení',
  params: viewParam('visible', {
    oneOf: [{ type: 'boolean' }, { type: 'null' }],
    description: 'zapnuto, null = podle stylu',
  }),
  run: (model, p) => ({
    model: putView3d(model, switched(model, view3dOf(model, p.viewId), 'finish', p.visible)),
  }),
});

export const view3dSetSurfacePatterns = defineCommand<{ viewId: Id; visible: boolean | null }>({
  name: 'view3d.setSurfacePatterns',
  label: 'Povrchové šrafy ve 3D',
  description:
    'Zapne / vypne povrchové šrafy materiálů ve 3D pohledu (prkna, cihly, tašky ve skutečných mm; režim ' +
    'materiály, bílý model a skryté hrany). Je to zkratka vrstvy Šrafy › Povrchové šrafy v tomto pohledu: ' +
    'true = Normální, false = Skrytá, null = podle kombinace vrstev stylu (Elektro skryté).',
  group: 'Zobrazení',
  params: viewParam('visible', {
    oneOf: [{ type: 'boolean' }, { type: 'null' }],
    description: 'zapnuto, null = podle stylu',
  }),
  run: (model, p) => ({
    model: putView3d(model, switched(model, view3dOf(model, p.viewId), 'surface', p.visible)),
  }),
});
