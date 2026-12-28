// Dotaz na rozvinuté pohledy místností (výkres obkladu, prvky stavby 9) pro AI a okno pohledu: seznam
// pohledů a jejich stěny (označení, délka, výška, otvory, počátek spárořezu a jeho klíč pro covering.setOrigin).
import { S } from '../commands/schema.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { toDrawing, type RoomElevationPanel } from '../room-elevation/panels.ts';
import type { RoomElevation } from '../room-elevation/types.ts';
import { faceMissing } from '../room-elevation/face-missing.ts';
import { legendRows } from '../room-elevation/legend-rows.ts';
import { defineQuery } from './types.ts';
import { viewOffset, viewPanels } from '../room-elevation/viewports.ts';
import { hiddenViewports } from '../room-elevation/hidden.ts';
import { roomElevationViewports as roomElevationViewportList } from '../room-elevation/draw.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });

function safePanels(m: Model, e: RoomElevation): RoomElevationPanel[] | string {
  const room = m.rooms[e.roomId];
  if (!room) return [];
  try {
    return viewPanels(m, room, e);
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

/** Řádek rozpisky úprav pod výkresem (stejná data jako kresba): značka, typ, formát, spára, m², kusy. */
const legendRow = (r: ReturnType<typeof legendRows>[number]) => ({
  mark: r.mark,
  typeId: r.type.id,
  name: r.type.name,
  kind: r.kind,
  format: r.format,
  joint: r.joint,
  areaM2: Math.round(r.area / 1e4) / 100,
  whole: r.whole,
  cut: r.cut,
  narrow: r.narrow,
});

/** Rozpiska; chyba výpočtu (vadný typ, spárořez) = `{ error }` místo řádků, dotaz neselže. */
function legendOf(m: Model, panels: readonly RoomElevationPanel[]) {
  try {
    return legendRows(m, panels).map(legendRow);
  } catch (err) {
    return [{ error: err instanceof Error ? err.message : String(err) }];
  }
}

function panelsOf(panels: RoomElevationPanel[] | string) {
  if (typeof panels === 'string') return [{ error: panels }];
  return panels.map((p) => ({
    mark: p.mark,
    place: p.place,
    ...(p.front && { front: p.front }),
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
    origins: p.tilings
      .filter((t) => t.originKey)
      .map((t) => ({
        originKey: t.originKey,
        typeId: t.type.id,
        origin: pt(t.layout.origin),
        cross: pt(t.layout.cross),
        at: pt(toDrawing(p, t.layout.cross)),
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
    'roomElevation.update s wallId / side, nebo smaž), scale, narrowCuts (zvýrazněné úzké řezy), styleId a panels = stěny v pořadí A, B… (mark, wallId, side, front = líc předstěny kreslený přes panel s tímto klíčem, ' +
    'x0 = levý okraj panelu ve výkresu, width, height v mm; svisle je výkres stěny v mm nad čistou podlahou, ' +
    'zóny a jejich výšky ukáže covering.faceZones, ' +
    'openings s rozsahem u / v, origins = počátek spárořezu v rovině plochy, cross = křížení spár, at = křížek ' +
    've výkresu (mm, na křížení spár), ' +
    'posun, počet úzkých řezů), ' +
    'u celé místnosti podlaha s formátem dlaždic a strop vždy; legend = rozpiska pod výkresem (mark = číslo u ' +
    'vzorku, typeId, name, kind, format, joint, areaM2 (i ostění a strany nik), whole / cut / narrow = celé, řezané kusy a úzké řezy, ' +
    'null bez formátu); hidden = výřezy odebrané z výkresu (key, label; panels a legend je nepočítají, ' +
    'vrátí je roomElevation.update › hidden). roomId = jen pohledy této místnosti.',
  group: 'Povrchy',
  params: S.object({ roomId: S.id }, []),
  run: (m, p) =>
    Object.values(m.roomElevations)
      .filter((e) => !p.roomId || e.roomId === p.roomId)
      .map((e) => {
        const panels = safePanels(m, e);
        return {
          id: e.id,
          name: e.name,
          roomId: e.roomId,
          face: e.face,
          faceMissing: faceMissing(m, e),
          scale: e.scale,
          narrowCuts: e.narrowCuts === true,
          styleId: e.styleId,
          hidden: hiddenViewports(m, e).map((v) => ({ key: v.key, label: v.label })),
          panels: panelsOf(panels),
          legend: typeof panels === 'string' ? [] : legendOf(m, panels),
        };
      }),
});

export const roomElevationViewports = defineQuery<{ roomElevationId: string }, unknown>({
  name: 'roomElevation.viewports',
  label: 'Výřezy výkresu obkladu',
  description:
    'Výřezy výkresu obkladu (fronta PR1210-2): key (pro roomElevation.moveViewport), kind (panel / legend / ' +
    'plan = orientační půdorys), label („Pohled A“, „Legenda“…), box = rozsah ve výkrese v mm (x0, y0, x1, y1; ' +
    'y nahoru, i s kótami a nadpisem) a offset = ruční posun od automatické polohy ({x: 0, y: 0} = automaticky); ' +
    'jen viditelné výřezy, skryté ukáže roomElevation.list › hidden.',
  group: 'Povrchy',
  params: S.object({ roomElevationId: S.id }, ['roomElevationId']),
  run: (m, p) => {
    const e = m.roomElevations[p.roomElevationId];
    if (!e) return [];
    return roomElevationViewportList(m, e.id).map((v) => ({
      key: v.key,
      kind: v.kind,
      label: v.label,
      box: { x0: r1(v.box.x0), y0: r1(v.box.y0), x1: r1(v.box.x1), y1: r1(v.box.y1) },
      offset: pt(viewOffset(e, v.key)),
    }));
  },
});
