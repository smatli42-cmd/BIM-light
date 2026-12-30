// Plocha krytiny po rovinách (návrhy 12-30, A11): plocha roviny pokračuje pod střechu vikýře až po styk horních
// líců, krytina končí dřív – v pokosu se skladbou vikýře. Kolik chybí, se bere z horní vrstvy těles, která kreslí 3D.
import type { Model } from '../model/types.ts';
import { roofGeometry, type RoofGeometry } from '../roof/planes.ts';
import { roofSolids, roofSolidsCut, type RoofSolid } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { area3 } from './report.ts';

/** Plocha krytiny (m², ve sklonu) podle hrany roviny; střecha bez vrstev = celé roviny. */
export function roofCoveringAreas(
  model: Model,
  roof: Roof,
  geo: RoofGeometry = roofGeometry(model, roof),
): ReadonlyMap<number, number> {
  const whole = roofSolids(model, roof, geo);
  const cut = roofSolidsCut(model, roof, geo);
  const last = whole.reduce((n, s) => Math.max(n, s.layer), 0);
  const top = (list: readonly RoofSolid[], plane: number) =>
    list.reduce((sum, s) => (s.plane === plane && s.layer === last ? sum + area3(s.top) : sum), 0);
  // Střecha vikýře má u pokosu jiný tvar v každé vrstvě, platí tedy přímo její krytina ve 3D.
  const area = (edge: number, plane: number) =>
    roof.joinRoof ? top(cut, edge) : Math.max(0, plane - (top(whole, edge) - top(cut, edge)));
  return new Map(geo.planes.map((p) => [p.edge, area(p.edge, p.area / 1e6)]));
}
