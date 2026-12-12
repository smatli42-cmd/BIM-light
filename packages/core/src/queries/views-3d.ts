// Dotaz na 3D pohledy pro AI a 3D okno: název, styl, filtr rekonstrukce, podlaží, ořezový kvádr.
import { S } from '../commands/schema.ts';
import { showsTileJoints3d } from '../covering/draw-joints.ts';
import { sunOf } from '../sun/position.ts';
import { layerState } from '../view/effective.ts';
import { defineQuery } from './types.ts';
import { view3dCutSectionId } from '../view-3d/cut-section.ts';

export const view3dList = defineQuery<Record<string, never>, unknown>({
  name: 'view3d.list',
  label: '3D pohledy',
  description:
    '3D pohledy projektu: id, název, styl (id a název), filtr rekonstrukce, zobrazená podlaží (null = ' +
    'všechna), ořezový kvádr (mm, null = vypnutý), projekce, režim zobrazení, slunce (s vypočtenou ' +
    'polohou sunAzimuth / sunAltitude), rovina řezu (cutSectionId = řez projektu, jehož rovinou je oříznutý, ' +
    'null = ruční / bez řezu), mřížka, spárořez (tileJoints: zobrazený, ' +
    'tileJointsSet: volba pohledu, null = podle stylu), povrchové šrafy (surfacePatternsSet: volba ' +
    'pohledu view3d.setSurfacePatterns, null = podle stylu), stav vrstev (layers: viditelná / zamčená) ' +
    'a dočasné skrytí / izolace (temporary, null = vše).',
  group: 'Zobrazení',
  params: S.object({}, []),
  run: (m) =>
    Object.values(m.views3d).map((v) => ({
      id: v.id,
      name: v.name,
      styleId: v.styleId,
      styleName: m.display.styles[v.styleId]?.name ?? '',
      phaseFilterId: v.phaseFilterId,
      storeyIds: v.storeyIds,
      storeyNames: v.storeyIds?.map((id) => m.storeys[id]?.name ?? '?') ?? null,
      sectionBox: v.sectionBox,
      projection: v.projection,
      renderMode: v.renderMode,
      sun: v.sun,
      sunAzimuth: Math.round(sunOf(m, v.sun).azimuth * 10) / 10,
      sunAltitude: Math.round(sunOf(m, v.sun).altitude * 10) / 10,
      cutPlane: v.cutPlane,
      cutSectionId: view3dCutSectionId(m, v),
      grid: v.grid,
      tileJoints: showsTileJoints3d(m, v),
      tileJointsSet: v.tileJoints ?? null,
      surfacePatternsSet: v.surfacePatterns ?? null,
      layersModified: Object.keys(v.local.layerStates ?? {}).length > 0,
      layers: Object.values(m.display.layers).map((l) => ({
        id: l.id,
        name: l.name,
        ...layerState(m.display, v, l.id),
      })),
      temporary: v.temporary ?? null,
      hiddenElements: v.hiddenElements ?? [],
    })),
});
