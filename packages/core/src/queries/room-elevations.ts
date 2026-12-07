// Dotaz na rozvinuté pohledy místností (výkres obkladu, prvky stavby 9) pro AI a okno pohledu: seznam
// pohledů a jejich stěny (označení, délka, výška, otvory, počátek spárořezu a jeho klíč pro covering.setOrigin).
import { S } from '../commands/schema.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { elevationPanels, toDrawing, type RoomElevationPanel } from '../room-elevation/panels.ts';
import type { RoomElevation } from '../room-elevation/types.ts';
import { faceMissing } from '../room-elevation/face-missing.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });

function panelsOf(m: Model, e: RoomElevation) {
  const room = m.rooms[e.roomId];
  if (!room) return [];
  let panels: RoomElevationPanel[];
  try {
    panels = elevationPanels(m, room, e.face, e.scale);
  } catch (err) {
    return [{ error: err instanceof Error ? err.message : String(err) }];
  }
  return panels.map((p) => ({
    mark: p.mark,
    place: p.place,
    ...(p.wallId && { wallId: p.wallId, side: p.side }),
    x0: r1(p.dx + p.box.u0),
    width: r1(p.box.u1 - p.box.u0),
    height: r1(p.box.v1 - p.box.v0),
    openings: p.openings.map((o) => ({
      openingId: o.opening.id,
      u0: r1(o.u0),
      u1: r1(o.u1),
      v0: r1(o.v0),
      v1: r1(o.v1),
    })),
    origins: p.tilings.map((t) => ({
      originKey: t.originKey,
      typeId: t.type.id,
      origin: pt(t.layout.origin),
      at: pt(toDrawing(p, t.layout.origin)),
      offset: pt(t.offset),
      narrow: t.layout.narrow,
    })),
  }));
}

export const roomElevationList = defineQuery<{ roomId?: string }, unknown>({
  name: 'roomElevation.list',
  label: 'Rozvinuté pohledy',
  description:
    'Rozvinuté pohledy místností (výkresy obkladu): id, name, roomId, face (null = celá místnost, jinak ' +
    'wallId:strana), faceMissing (true = stěna výkresu už místnost neohraničuje – přesměruj ' +
    'roomElevation.update s wallId / side, nebo smaž), scale, styleId a panels = stěny v pořadí A, B… (mark, wallId, side, ' +
    'x0 = levý okraj panelu ve výkresu, width, height v mm; svisle je výkres stěny v mm nad čistou podlahou, ' +
    'zóny a jejich výšky ukáže covering.faceZones, ' +
    'openings s rozsahem u / v, origins = počátek spárořezu v rovině plochy, at = křížek ve výkresu (mm), ' +
    'posun, počet úzkých řezů), ' +
    'u celé místnosti i podlaha a strop s formátem dlaždic. roomId = jen pohledy této místnosti.',
  group: 'Povrchy',
  params: S.object({ roomId: S.id }, []),
  run: (m, p) =>
    Object.values(m.roomElevations)
      .filter((e) => !p.roomId || e.roomId === p.roomId)
      .map((e) => ({
        id: e.id,
        name: e.name,
        roomId: e.roomId,
        face: e.face,
        faceMissing: faceMissing(m, e),
        scale: e.scale,
        styleId: e.styleId,
        panels: panelsOf(m, e),
      })),
});
