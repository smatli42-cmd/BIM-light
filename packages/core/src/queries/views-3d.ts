// Dotaz na 3D pohledy pro AI a 3D okno: název, styl, filtr rekonstrukce, podlaží, ořezový kvádr.
import { S } from '../commands/schema.ts';
import { showsTileJoints3d } from '../covering/draw-joints.ts';
import { sunGridAzimuth, sunOf } from '../sun/position.ts';
import { showsSurfacePatterns3d } from '../surface-pattern/element-3d.ts';
import { layerState } from '../view/effective.ts';
import { hatchNodeId, type HatchPart } from '../view/hatch-layers.ts';
import type { Model } from '../model/types.ts';
import { TERRAIN_VIEW, type View3d } from '../view-3d/types.ts';

/** Místní stav uzlu šraf v pohledu (vidět / skrytý), null = podle kombinace stylu. */
function localShown(m: Model, v: View3d, part: HatchPart): boolean | null {
  const id = hatchNodeId(m.display, part);
  const st = id ? v.local.layerStates?.[id] : undefined;
  return st ? st.visible : null;
}
import { defineQuery } from './types.ts';
import { paperScale, paperWidthOf } from '../view-3d-drawing/paper.ts';
import { view3dCutSectionId } from '../view-3d/cut-section.ts';

export const view3dList = defineQuery<Record<string, never>, unknown>({
  name: 'view3d.list',
  label: '3D pohledy',
  description:
    '3D pohledy projektu: id, název, styl (id a název), filtr rekonstrukce, zobrazená podlaží (null = ' +
    'všechna), ořezový kvádr (mm, null = vypnutý), projekce, režim zobrazení, slunce (s vypočtenou ' +
    'polohou sunAzimuth / sunAltitude; sunAzimuth je od skutečného severu, sunGridAzimuth od severu sítě S-JTSK, ' +
    'od kterého se měří natočení projektu a ruční azimut), rovina řezu (cutSectionId = řez projektu, jehož rovinou je oříznutý, ' +
    'null = ruční / bez řezu), mřížka, spárořez (tileJoints: zobrazený, ' +
    'tileJointsSet: místní stav vrstvy Šrafy › Spárořez v pohledu, null = podle kombinace stylu), povrchové ' +
    'šrafy (surfacePatterns: zobrazené, surfacePatternsSet: místní stav vrstvy Šrafy › Povrchové šrafy, null = ' +
    'podle kombinace stylu), stav vrstev (layers: viditelná / zamčená)' +
    ', uložená kamera (camera v mm, null = výchozí směr na celý obsah), velikost na výkrese (scale = měřítko ' +
    'axonometrie, paperWidth = šířka perspektivy v mm papíru), otevřená dvířka skříní (openCabinets), zařazení ' +
    'mezi Pohledy (inViews), co ukázat z terénu (terrain, příkaz view3d.setTerrain) a dočasné skrytí / izolace (temporary, null = vše).',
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
      sunGridAzimuth: Math.round(sunGridAzimuth(m, v.sun) * 10) / 10,
      sunAltitude: Math.round(sunOf(m, v.sun).altitude * 10) / 10,
      cutPlane: v.cutPlane,
      cutSectionId: view3dCutSectionId(m, v),
      grid: v.grid,
      tileJoints: showsTileJoints3d(m, v),
      tileJointsSet: localShown(m, v, 'finish'),
      surfacePatterns: showsSurfacePatterns3d(m, v),
      surfacePatternsSet: localShown(m, v, 'surface'),
      layersModified: Object.keys(v.local.layerStates ?? {}).length > 0,
      layers: Object.values(m.display.layers).map((l) => ({
        id: l.id,
        name: l.name,
        ...layerState(m.display, v, l.id),
      })),
      camera: v.camera ?? null,
      scale: v.projection === 'axonometric' ? paperScale(v) : null,
      paperWidth: v.projection === 'perspective' ? paperWidthOf(v) : null,
      openCabinets: !!v.openCabinets,
      inViews: !!v.inViews,
      terrain: { ...TERRAIN_VIEW, ...v.terrain },
      temporary: v.temporary ?? null,
      hiddenElements: v.hiddenElements ?? [],
    })),
});
