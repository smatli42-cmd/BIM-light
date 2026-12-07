// Počátky spárořezu ve výkresu obkladu (prvky stavby 9, základ 14): kde leží křížek každé obkládané plochy
// ve výkresu a jak posun myší ve výkresu přeložit na parametry příkazu covering.setOrigin (stejný příkaz
// jako tažení v půdorysu; strop je zrcadlený, takže svislý posun se obrátí). Okno aplikace jen táhne.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { elevationPanels, toDrawing, toPlaneDelta, type RoomElevationPanel } from './panels.ts';

export interface ElevationOrigin {
  readonly roomId: Id;
  /** Klíč posunu (`floor`, `ceiling`, `wallId:strana`). */
  readonly key: string;
  readonly panel: RoomElevationPanel;
  /** Bod zarovnání a počátek v rovině plochy (u, v). */
  readonly anchor: Vec2;
  readonly origin: Vec2;
  /** Křížek ve výkresu. */
  readonly at: Vec2;
}

/**
 * Počátky spárořezu pohledu: jeden křížek na panel a klíč. Líc rozdělený na víc úseků má křížek v každém
 * úseku, všechny táhnou týž `covering.setOrigin`, takže se pohnou spolu.
 */
export function elevationOrigins(model: Model, elevationId: Id): ElevationOrigin[] {
  const e = model.roomElevations[elevationId];
  const room = e && model.rooms[e.roomId];
  if (!e || !room) return [];
  const seen = new Set<string>();
  return elevationPanels(model, room, e.face, e.scale).flatMap((panel) =>
    panel.tilings.flatMap((t) => {
      const key = t.originKey;
      if (!key || seen.has(`${panel.key}|${key}`)) return [];
      seen.add(`${panel.key}|${key}`);
      const { anchor, origin } = t.layout;
      return [{ roomId: room.id, key, panel, anchor, origin, at: toDrawing(panel, origin) }];
    }),
  );
}

/** Parametry covering.setOrigin po posunu křížku o `delta` (mm výkresu). */
export function originParams(o: ElevationOrigin, delta: Vec2) {
  const d = toPlaneDelta(o.panel, delta);
  const offset = { x: o.origin.x + d.x - o.anchor.x, y: o.origin.y + d.y - o.anchor.y };
  const [wallId, side] = o.key.includes(':') ? o.key.split(':') : [];
  return wallId
    ? { roomId: o.roomId, place: 'wall' as const, wallId, side, offset }
    : { roomId: o.roomId, place: o.key as 'floor' | 'ceiling', offset };
}
