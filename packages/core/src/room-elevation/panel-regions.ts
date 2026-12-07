// Plochy přes zóny na panelu výkresu obkladu (krok C připomínek 2026-12-07): rozsah každé plochy líce
// v rovině panelu (u po líci, v nad čistou podlahou) – pro kresbu obrysů, přichycení a zásah myší.
import { regionSpan, regionsFor, type RegionSpan } from '../covering/regions.ts';
import type { CoveringRegion } from '../covering/types.ts';
import type { Room } from '../room/types.ts';
import type { RoomElevationPanel } from './panels.ts';

export interface PanelRegion {
  readonly region: CoveringRegion;
  readonly span: RegionSpan;
}

/** Úsek líce panelu (klíč `wallId:strana/úsek`). */
export const panelRun = (p: RoomElevationPanel): number => Number(p.key.split('/')[1] ?? 0) || 0;

/** Plochy líce na panelu stěny (v pořadí, pozdější nahoře); podlaha a strop žádné. */
export function panelRegions(room: Room, p: RoomElevationPanel): PanelRegion[] {
  if (p.place !== 'wall' || !p.wallId || !p.side) return [];
  const run = panelRun(p);
  return regionsFor(room, p.wallId, p.side)
    .filter((r) => (r.run ?? 0) === run)
    .flatMap((region) => {
      const span = regionSpan(region, p.box.u1, p.box.v1);
      return span ? [{ region, span }] : [];
    });
}
