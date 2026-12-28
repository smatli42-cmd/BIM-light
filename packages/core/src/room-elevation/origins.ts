// Počátky spárořezu ve výkresu obkladu (prvky stavby 9, základ 14): kde leží křížek každé obkládané plochy
// ve výkresu a jak posun myší ve výkresu přeložit na parametry příkazu covering.setOrigin (stejný příkaz
// jako tažení v půdorysu; strop je zrcadlený, takže svislý posun se obrátí). Okno aplikace jen táhne.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { splitPartKey } from '../covering/tile-parts.ts';
import { bounds } from '../covering/tiling.ts';
import type { Room } from '../room/types.ts';
import { frontAt, hitOrder } from './front-panels.ts';
import { originSnaps, snapOrigin, type SnappedOrigin } from './origin-snaps.ts';
import { toDrawing, toPlaneDelta, type RoomElevationPanel } from './panels.ts';
import { viewPanels } from './viewports.ts';

export interface ElevationOrigin {
  readonly roomId: Id;
  /** Klíč posunu (`floor`, `ceiling`, část líce `wallId:strana/r0z1p0`, část plochy `…#plocha/p0`). */
  readonly key: string;
  /** Plocha přes zóny, část (rozhodnutí uživatele 2026-12-07 / 2) a obálka části v rovině panelu. */
  readonly region?: string;
  readonly part?: string;
  readonly bounds?: { readonly u0: number; readonly v0: number; readonly u1: number; readonly v1: number };
  /** Obrys části (v ní i otvory) v rovině panelu – obálka části ve tvaru L zasahuje i do sousední. */
  readonly polygons?: RoomElevationPanel['tilings'][number]['polygons'];
  readonly panel: RoomElevationPanel;
  /** Bod zarovnání, počátek a křížení spár (křížek) v rovině plochy (u, v). */
  readonly anchor: Vec2;
  readonly origin: Vec2;
  readonly cross: Vec2;
  /** Křížek ve výkresu (na křížení spár, rozhodnutí uživatele 2026-12-07 / 1). */
  readonly at: Vec2;
}

/**
 * Počátky spárořezu pohledu: jeden křížek na panel a klíč – každá oddělená část líce (zóna, kus oddělený
 * otvorem nebo plochou, plocha přes zóny) má svůj. Se spárami přes roh mají stěny klíč hlavní stěny
 * a táhnou týž `covering.setOrigin`, takže se pohnou spolu.
 */
export function elevationOrigins(model: Model, elevationId: Id): ElevationOrigin[] {
  const e = model.roomElevations[elevationId];
  const room = e && model.rooms[e.roomId];
  if (!e || !room) return [];
  const seen = new Set<string>();
  const panels = viewPanels(model, room, e);
  const all = hitOrder(panels).flatMap((panel) =>
    panel.tilings.flatMap((t): ElevationOrigin[] => {
      const key = t.originKey;
      if (!key || seen.has(`${panel.key}|${key}`)) return [];
      seen.add(`${panel.key}|${key}`);
      const { anchor, origin, cross } = t.layout;
      // Křížek stěny schovaný za předstěnou: spáry táhne křížek předstěny.
      if (!panel.front && frontAt(panels, toDrawing(panel, cross))) return [];
      const region = t.surface.region;
      const own = region || t.part;
      return [
        {
          roomId: room.id,
          key,
          panel,
          anchor,
          origin,
          cross,
          at: toDrawing(panel, cross),
          ...(region && { region }),
          ...(t.part && { part: t.part }),
          ...(own && { bounds: bounds(t.polygons), polygons: t.polygons }),
        },
      ];
    }),
  );
  // Navázaná mřížka má křížek jen na stěně; na předstěně, jen když je ten na stěně schovaný za ní.
  const onWall = new Set(all.flatMap((o) => (o.panel.front ? [] : [`${o.panel.key}|${o.key}`])));
  return all.filter((o) => !o.panel.front || !onWall.has(`${o.panel.front}|${o.key}`));
}

/** Parametry covering.setOrigin po posunu křížku o `delta` (mm výkresu). */
export function originParams(o: ElevationOrigin, delta: Vec2) {
  const d = toPlaneDelta(o.panel, delta);
  const offset = { x: o.origin.x + d.x - o.anchor.x, y: o.origin.y + d.y - o.anchor.y };
  const { base, part } = splitPartKey(o.key);
  const [face, region] = base.split('#');
  const [wallId, side] = face?.includes(':') ? face.split(':') : [];
  return wallId
    ? {
        roomId: o.roomId,
        place: 'wall' as const,
        wallId,
        side,
        ...(region && { region }),
        ...(part && { part }),
        offset,
      }
    : // Podlaha a strop: klíč `floor` / `ceiling`, díl dělení `floor#p1` (D3).
      { roomId: o.roomId, place: face as 'floor' | 'ceiling', ...(region && { region }), offset };
}

/** Bod výkresu → rovina plochy panelu (strop je zrcadlený). */
export const toPlane = (p: RoomElevationPanel, q: Vec2): Vec2 => ({
  x: q.x - p.dx,
  y: p.flipV ? -(q.y - p.dy) : q.y - p.dy,
});

const inside = (q: Vec2, b: { u0: number; v0: number; u1: number; v1: number }) =>
  q.x >= b.u0 - 1 && q.x <= b.u1 + 1 && q.y >= b.v0 - 1 && q.y <= b.v1 + 1;

const onShape = (q: Vec2, o: ElevationOrigin) =>
  !!o.polygons?.some((x) => pointInPolygon(q, x.outer) && !(x.holes ?? []).some((h) => pointInPolygon(q, h)));

/**
 * Počátek pro bod výkresu `at` (klik „Posunout počátek“): část, do které bod padne (plocha přes zóny leží
 * nahoře a vyhrává), jinak počátek líce / podlahy / stropu jeho panelu; nebo null.
 */
export const originUnder = (model: Model, elevationId: Id, at: Vec2): ElevationOrigin | null =>
  pickOrigin(elevationOrigins(model, elevationId), at);

/** Výběr z počátků `all` pro bod výkresu (originUnder). */
export function pickOrigin(all: readonly ElevationOrigin[], at: Vec2): ElevationOrigin | null {
  const list = all.filter((o) => inside(toPlane(o.panel, at), o.panel.box));
  const own = list.filter((o) => o.bounds && inside(toPlane(o.panel, at), o.bounds));
  const exact = own.filter((o) => onShape(toPlane(o.panel, at), o));
  return exact[exact.length - 1] ?? own[own.length - 1] ?? list.find((o) => !o.region) ?? null;
}

export interface OriginMove {
  /** Parametry covering.setOrigin. */
  readonly params: ReturnType<typeof originParams>;
  /** Nový počátek ve výkresu a přichycení (pro vodítko a popisek). */
  readonly at: Vec2;
  readonly snapped: SnappedOrigin;
}

/**
 * Přesun počátku na bod výkresu `target`: přichycení k bodům panelu v dosahu `tol` (mm výkresu; 0 = volně)
 * a parametry příkazu. Tažení i klik „Posunout počátek“ i AI (přes dotaz covering.originPoints) dávají
 * týž výsledek.
 */
export function moveOrigin(room: Room, o: ElevationOrigin, target: Vec2, tol: number): OriginMove {
  const plane = toPlane(o.panel, target);
  const snapped =
    tol > 0 ? snapOrigin(originSnaps(room, o.panel), plane, tol) : { point: plane, u: null, v: null };
  const at = toDrawing(o.panel, snapped.point);
  return { params: originParams(o, { x: at.x - o.at.x, y: at.y - o.at.y }), at, snapped };
}
