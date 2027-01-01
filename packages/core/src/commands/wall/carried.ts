// Co kopie stěny nese navíc k tvaru (RD-30): přepisy vlastností a grafiky, přetření ploch, oplechování koruny
// a vazba vršku a spodku na střechu. Kopie, zrcadlení, schránka, kopie podlaží i přenos do propojených skupin
// jdou jednou cestou (instantiate.ts); chybějící pole = ztráta práce uživatele.
import { pointAt, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { distToSegment, insidePoly } from '../../roof-frame/spec.ts';
import { findRoof } from '../../roof/queries.ts';
import { cleanSurfaces } from '../../surface-pattern/override.ts';
import type { Wall, WallRingBeam, WallRoofAttach } from '../../wall/types.ts';

type CarriedKey =
  | 'properties'
  | 'graphicOverride'
  | 'surfaces'
  | 'coping'
  | 'roofAttach'
  | 'roofBase'
  | 'front'
  | 'plateDetail'
  | 'ringBeam';
export type CarriedFields = Partial<Pick<Wall, CarriedKey>>;

export const carriedOf = (w: Wall): CarriedFields => ({
  ...(w.properties && { properties: w.properties }),
  ...(w.graphicOverride && { graphicOverride: w.graphicOverride }),
  ...(w.surfaces && { surfaces: w.surfaces }),
  ...(w.coping && { coping: w.coping }),
  ...(w.roofAttach && { roofAttach: w.roofAttach }),
  ...(w.roofBase && { roofBase: w.roofBase }),
  ...(w.front && { front: w.front }),
  ...(w.plateDetail && { plateDetail: w.plateDetail }),
  ...(w.ringBeam && { ringBeam: w.ringBeam }),
});

/** Věnec bez materiálu, který v modelu není (bude železobetonový). */
const ringInto = (model: Model, r: WallRingBeam): WallRingBeam =>
  r.materialId && model.materials[r.materialId] ? r : { height: r.height };

/** Totéž bez odkazů, které v modelu nejsou (schránka z doby před smazáním povrchu, materiálu nebo střechy). */
export function carriedInto(model: Model, s: CarriedFields): CarriedFields {
  const known = (id: Id) => !!model.display.appearances?.[id];
  const surfaces = cleanSurfaces(
    s.surfaces &&
      Object.fromEntries(
        Object.entries(s.surfaces).map(([k, { appearanceId, ...v }]) => [
          k,
          appearanceId && known(appearanceId) ? { ...v, appearanceId } : v,
        ]),
      ),
  );
  return {
    ...(s.properties && { properties: s.properties }),
    ...(s.graphicOverride && { graphicOverride: s.graphicOverride }),
    ...(surfaces && { surfaces }),
    ...(s.coping && model.materials[s.coping.materialId] && { coping: s.coping }),
    ...(findRoof(model, s.roofAttach?.roofId) && { roofAttach: s.roofAttach as WallRoofAttach }),
    ...(findRoof(model, s.roofBase?.roofId) && { roofBase: s.roofBase as WallRoofAttach }),
    // Kopie najde stěnu za sebou sama (wall-front/follow.ts).
    ...(s.front && { front: s.front }),
    ...(s.plateDetail && { plateDetail: s.plateDetail }),
    ...(s.ringBeam && { ringBeam: ringInto(model, s.ringBeam) }),
  };
}

const SAMPLES = [0.5, 0.25, 0.75, 0.05, 0.95];

/** Leží bod v obrysu střechy? Okraj platí – obvodová zeď má referenční čáru přesně na hraně střechy. */
const underRoof = (p: Vec2, outline: readonly Vec2[]): boolean =>
  insidePoly(p, outline) ||
  outline.some((a, i) => distToSegment(p, a, outline[(i + 1) % outline.length] as Vec2) < 1);

/**
 * Vazba stěny na střechu, pod kterou stěna v půdorysu neleží, se zruší (kopie odnesená jinam). Střecha
 * zkopírovaná se stěnou (`together`) zůstane – drží stejnou polohu jako u originálu.
 */
export function dropFarRoofs(model: Model, ids: readonly Id[], together: ReadonlySet<Id> = new Set()): Model {
  const walls = ids.flatMap((id) => {
    const w = model.elements[id];
    if (w?.category !== 'wall' || (!w.roofAttach && !w.roofBase)) return [];
    const far = (a: WallRoofAttach | undefined) => {
      if (!a || together.has(a.roofId)) return false;
      const roof = findRoof(model, a.roofId);
      return !SAMPLES.some((t) => roof && underRoof(pointAt(w.path, t), roof.outline));
    };
    const { roofAttach, roofBase, ...rest } = w;
    if (!far(roofAttach) && !far(roofBase)) return [];
    return [
      {
        ...rest,
        ...(roofAttach && !far(roofAttach) && { roofAttach }),
        ...(roofBase && !far(roofBase) && { roofBase }),
      },
    ];
  });
  return walls.length ? putElements(model, walls) : model;
}
