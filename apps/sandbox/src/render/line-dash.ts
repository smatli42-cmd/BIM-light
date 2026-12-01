// Čárkování čar na obrazovce (katalog-typu-car, základ 29). Vzor je v mm na papíře (jádro, ISO 128-20);
// na obrazovku se přepočte měřítkem pohledu a zoomem, takže čára vypadá jako na vytištěném výkresu
// v daném měřítku (Revit Line Patterns). Vzor se přizpůsobí délce, aby čára začínala i končila čárkou.
import { lineDashMm, type Vec2 } from '@bim-light/core';

/** Nejkratší opakování vzoru na obrazovce; při velkém oddálení se čárky nezmenší do šedé plné čáry. */
export const MIN_PERIOD_PX = 8;

/** Délka lomené čáry v mm modelu (u uzavřené i se spojnicí na začátek). */
export function polylineLength(pts: readonly Vec2[], closed: boolean): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as Vec2;
    const b = pts[i] as Vec2;
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  if (closed && pts.length > 2) {
    const a = pts[pts.length - 1] as Vec2;
    const b = pts[0] as Vec2;
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return len;
}

/**
 * Pole pro `setLineDash` v CSS px: vzor typu čáry (mm na papíře) pro délku čáry na papíře, krát
 * px na mm papíru (= měřítko × px na mm modelu). [] = plná.
 */
export function screenDash(
  lineType: string,
  pts: readonly Vec2[],
  closed: boolean,
  scale: number,
  pxPerModelMm: number,
): number[] {
  const dash = lineDashMm(lineType, polylineLength(pts, closed) / scale);
  if (!dash.length) return [];
  const pxPerPaperMm = scale * pxPerModelMm;
  const period = dash.reduce((a, b) => a + b, 0) * pxPerPaperMm;
  const k = period < MIN_PERIOD_PX ? MIN_PERIOD_PX / period : 1;
  return dash.map((d) => d * pxPerPaperMm * k);
}
