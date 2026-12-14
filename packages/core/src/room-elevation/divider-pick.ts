// Vybraná dělicí čára ve výkresu obkladu (návrh ovládání výkresu obkladu VO1): kde leží (panel, poloha,
// rozsah) pro zvýraznění a dočasné kóty ke krajům plochy. Výběr sám je stav rozhraní (id čáry).
import type { FaceSide } from '../covering/types.ts';
import { faceKey } from '../covering/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { panelBoundaries } from './panel-parts.ts';
import type { ElevationDividerHit } from './regions.ts';
import { viewPanels } from './viewports.ts';

/** Dělicí čára `dividerId` líce `wallId:side` ve výkresu (spojené kusy hranice), nebo null. */
export function elevationDividerById(
  model: Model,
  elevationId: Id,
  wallId: Id,
  side: FaceSide,
  dividerId: string,
): ElevationDividerHit | null {
  const e = model.roomElevations[elevationId];
  const room = e && model.rooms[e.roomId];
  if (!e || !room) return null;
  for (const panel of viewPanels(model, room, e)) {
    if (panel.wallId !== wallId || panel.side !== side) continue;
    const pieces = panelBoundaries(room, panel).filter((b) => b.id === dividerId);
    const first = pieces[0];
    if (!first) continue;
    const last = pieces[pieces.length - 1] ?? first;
    const a = Math.min(...pieces.map((b) => b.a));
    const b = Math.max(...pieces.map((x) => x.b));
    const whole =
      first.dir === 'free' ? { ...first, q: last.q, b: first.b + (last.b - last.a) } : { ...first, a, b };
    return { roomId: room.id, panel, surface: faceKey(wallId, side), boundary: whole };
  }
  return null;
}
