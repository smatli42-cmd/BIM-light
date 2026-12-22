// Obsah 3D okna od nuly (testy, náhledy); okno samo drží scénu s pamětí (scene-cache.ts). Co se ve 3D ukáže: stěny
// a desky podle 3D pohledu (View3d z jádra: styl, vrstvy, filtr rekonstrukce, pravidla) – skrytá vrstva, filtr fáze
// i pravidlo „skrýt“ prvek vynechají, otvor skrytý filtrem stěnu nevyřízne (stejně jako v půdorysu, plán stěn Z10).
// Barva a průhlednost povrchu přes funkci grafiky. Jen čtení jádra.
import type { GraphicView, Id, Model, View3d } from '@bim-light/core';
import type { Box3D } from './clip.ts';
import { RoomScene } from './scene-rooms.ts';
import { SolidScene } from './scene-solids.ts';
import type { Solid } from './solids.ts';

export { shownModel } from './scene-shown.ts';

/**
 * Tělesa modelu pro 3D okno od nuly; `only` = jen tyto prvky, null = vše; `storeys` = jen prvky těchto podlaží (rozsah
 * podlaží), null = všechna. Okno samo drží `SolidScene` a po změně přepočítá jen změněné prvky.
 */
export const modelSolids = (
  model: Model,
  view: GraphicView,
  only: ReadonlySet<Id> | null = null,
  storeys: ReadonlySet<Id> | null = null,
  openCabinets = false,
): Solid[] => [...new SolidScene().solids(model, view, { only, storeys, openCabinets })];

/** Povrchy místností a jejich spáry pro 3D okno od nuly: podle filtru, oříznuté kvádrem a řezem. */
export const viewSheets = (model: Model, view: View3d, only: ReadonlySet<Id> | null, box: Box3D | null) =>
  new RoomScene().content(model, view, only, box);
