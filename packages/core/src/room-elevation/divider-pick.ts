// Vybraná dělicí čára ve výkresu obkladu (návrh ovládání výkresu obkladu VO1): kde leží (panel, poloha,
// rozsah) pro zvýraznění a dočasné kóty ke krajům plochy. Výběr sám je stav rozhraní (id čáry).
import type { FaceSide } from '../covering/types.ts';
import { faceKey } from '../covering/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { panelBoundaries } from './panel-parts.ts';
import { elevationPanels } from './panels.ts';
import type { ElevationDividerHit } from './regions.ts';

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
  for (const panel of elevationPanels(model, room, e.face, e.scale)) {
    if (panel.wallId !== wallId || panel.side !== side) continue;
    const pieces = panelBoundaries(room, panel).filter((b) => b.id === dividerId);
    const first = pieces[0];
    if (!first) continue;
    const a = Math.min(...pieces.map((b) => b.a));
    const b = Math.max(...pieces.map((x) => x.b));
    return { roomId: room.id, panel, surface: faceKey(wallId, side), boundary: { ...first, a, b } };
  }
  return null;
}
