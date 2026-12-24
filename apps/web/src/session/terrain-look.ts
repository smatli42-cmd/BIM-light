// Vzhled terénu ve výkresech: volby info boxu mění styl pohledu (platí pro všechny výkresy ve stylu). Co má pohled
// upravené místně, mění se v něm, jinak by volba neměla účinek.
import {
  heightAtLocal,
  planContourStep,
  styleOfView,
  terrainItem,
  type GraphicView,
  type ItemKey,
  type ItemPatches,
  type Vec2,
} from '@bim-light/core';
import { is3DFocused } from '../view3d/state.ts';
import { windowSection } from './section-windows.ts';
import type { Session } from './session.ts';
import { terrainSelected } from './terrain-ui.ts';

export type LookView = GraphicView & { readonly id: string };

export const setTerrainItem = (s: Session, v: LookView, key: ItemKey, patch: ItemPatches[ItemKey]) =>
  setTerrainItems(s, v, { [key]: patch });

/** Víc položek jedním krokem Zpět. */
export function setTerrainItems(s: Session, v: LookView, items: ItemPatches) {
  const local = Object.keys(items).some((key) => v.local.items?.[key as ItemKey] !== undefined);
  const target = local ? { viewId: v.id } : { styleId: styleOfView(s.model.display, v).id };
  return s.run('display.setItems', { ...target, items });
}

/** Stav položky v pohledu: vidět a její volby. */
export const terrainPart = (s: Session, v: LookView, key: ItemKey) => {
  const st = terrainItem(s.model, v, key);
  return { visible: st?.visible ?? false, options: st?.options ?? {} };
};

/** Rozteč vrstevnic, jaká se v půdorysu kreslí (m). */
export const contourStep = (s: Session, v: LookView & { readonly scale: number }): number =>
  planContourStep(terrainPart(s, v, 'terrain.contour').options, v.scale);

/** Stavový řádek s vybraným terénem v půdorysu: „terén pod myší 249,62 m“ (maketa PU1); jinak null. */
export function terrainUnderMouse(s: Session, p: Vec2): string | null {
  const t = s.model.site?.terrain;
  if (!t || !terrainSelected(s) || is3DFocused(s) || windowSection(s, s.active)) return null;
  const g = s.model.project.georef;
  const z = heightAtLocal(t, g, p);
  if (z === null) return 'mimo terén';
  const m = (g.elevationBpv + z / 1000).toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); // prettier-ignore
  return `terén pod myší ${m} m`;
}
