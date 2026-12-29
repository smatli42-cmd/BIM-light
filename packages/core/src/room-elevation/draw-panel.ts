// Kresba jednoho panelu výkresu obkladu (prvky stavby 9, základ 5): obrys místnosti, výplně zón, hranice
// zón, otvory; střední a jemná podrobnost navíc spáry, zvýrazněné úzké řezy a počátek spárořezu (křížek
// s kroužkem); jemná i rozměry řezaných kusů. Vše v souřadnicích výkresu (panels.ts), barvy a pera z look.ts.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { surfaceLook } from '../covering/color.ts';
import { clipSegment } from '../covering/clip-line.ts';
import { difference, planePolygon, rect, type PlanePolygon } from '../covering/polygon.ts';
import type { SurfaceTiling } from '../covering/tiles.ts';
import type { TilePiece } from '../covering/tiling.ts';
import { zoneBands, zonesFor } from '../covering/zones.ts';
import { drawPanelFixtures } from './draw-fixtures.ts';
import type { PanelFixtures } from './fixtures.ts';
import { partRings, regionLines } from './draw-regions.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { simplePieces } from '../section/pieces.ts';
import type { Detail, PaperSizes } from '../style/types.ts';
import { strokeOf, type ElevationLook } from './look.ts';
import { toDrawing, type RoomElevationPanel } from './panels.ts';
import type { RoomElevation } from './types.ts';

export interface PanelCtx {
  readonly model: Model;
  readonly view: RoomElevation;
  readonly room: Room;
  readonly look: ElevationLook;
  readonly detail: Detail;
  readonly scale: number;
  readonly paper: PaperSizes;
  /** Kreslí se úpravy povrchů (vrstva viditelná) a spárořez (styl / podrobnost). */
  readonly coverings: boolean;
  readonly joints: boolean;
}

const line = (
  points: readonly Vec2[],
  stroke: Stroke,
  role: string,
  id: string,
  closed = false,
): Primitive => ({
  kind: 'line',
  points,
  closed,
  stroke,
  source: { elementId: id, role },
});

const fills = (
  polys: readonly PlanePolygon[],
  p: RoomElevationPanel,
  color: string,
  transparency: number,
  id: string,
  role: string,
) =>
  polys.flatMap(simplePieces).map((ring): Primitive => ({
    kind: 'fill',
    polygon: ring.map((q) => toDrawing(p, q)),
    color,
    transparency,
    source: { elementId: id, role },
  }));

/** Výplně zón barvou úpravy (funkce grafiky: barva povrchu, jinak materiál typu). */
function zoneFills(c: PanelCtx, p: RoomElevationPanel): Primitive[] {
  return p.surfaces.flatMap((s) => {
    const look = surfaceLook(c.model, c.room, s.typeId, c.view);
    if (!s.typeId || !look.visible || !look.color) return [];
    return fills(s.polygons, p, look.color, look.transparency, c.room.id, 'zóna úpravy');
  });
}

/** Hranice výškových zón přes celý líc, přerušené v otvorech. */
function zoneLines(c: PanelCtx, p: RoomElevationPanel): Primitive[] {
  if (p.place !== 'wall' || !p.wallId || !p.side) return [];
  const { u0, v0, u1, v1 } = p.box;
  // Hranice zón se uvnitř dílů dělení nekreslí (díl má vlastní hranice, draw-regions.ts).
  const cuts = [...p.openings.map((o) => o.outline), ...partRings(c, p)];
  const net = difference(p.shape ?? planePolygon(rect(u0, v0, u1, v1)), cuts);
  const st = strokeOf(c.look.room, c.look.room.projectionPen);
  return zoneBands(zonesFor(c.room, p.wallId, p.side), v1)
    .map((b) => b.v1)
    .filter((v) => v > v0 + 1 && v < v1 - 1)
    .flatMap((v) => clipSegment(net, { x: u0, y: v }, { x: u1, y: v }))
    .map((s) => line([toDrawing(p, s.a), toDrawing(p, s.b)], st, 'hranice zóny', c.room.id));
}

/** Obrys panelu perem řezu: líc stěny (obdélník), nebo obrys podlahy / stropu. */
function outline(c: PanelCtx, p: RoomElevationPanel): Primitive[] {
  const st = strokeOf(c.look.room, c.look.room.cutPen);
  const { u0, v0, u1, v1 } = p.box;
  const rings =
    p.place === 'wall'
      ? ((p.outline ?? p.shape)?.map((q) => q.outer) ?? [rect(u0, v0, u1, v1)])
      : p.surfaces.flatMap((s) => s.polygons.flatMap((q) => [q.outer, ...q.holes]));
  return rings.map((r) =>
    line(
      r.map((q) => toDrawing(p, q)),
      st,
      'obrys místnosti',
      c.room.id,
      true,
    ),
  );
}

/** Tloušťka horní poličky předstěny nad její hranou (mm ve skutečnosti, maketa). */
const SHELF = 25;

/** Hrany předstěny (boky a horní hrana) perem pohledu, nad nízkou předstěnou i polička; dole stojí na podlaze. */
function frontEdge(c: PanelCtx, p: RoomElevationPanel, wallTop: number): Primitive[] {
  const { u0, v0, u1, v1 } = p.box;
  const pts = [
    { x: u0, y: v0 },
    { x: u0, y: v1 },
    { x: u1, y: v1 },
    { x: u1, y: v0 },
  ].map((q) => toDrawing(p, q));
  const id = p.wallId ?? c.room.id;
  const shelf = [u0, u1].map((x) => toDrawing(p, { x, y: v1 + SHELF }));
  return [
    line(pts, strokeOf(c.look.room, c.look.room.projectionPen), 'předstěna', id),
    ...(v1 + SHELF < wallTop
      ? [line(shelf, strokeOf(c.look.room, c.look.room.layerPen), 'polička předstěny', id)]
      : []),
  ];
}

function openings(c: PanelCtx, p: RoomElevationPanel): Primitive[] {
  return p.openings.map((o) => {
    const e = c.look.opening(o.opening);
    return line(
      o.outline.map((q) => toDrawing(p, q)),
      strokeOf(e, e.projectionPen),
      'otvor',
      o.opening.id,
      true,
    );
  });
}

/** Rozměr řezu kusu: jen zkrácený směr (např. „120“), oba = „300×120“. */
function cutText(t: SurfaceTiling, k: TilePiece): string {
  const w = Math.round(k.width);
  const h = Math.round(k.height);
  const cw = k.width < t.tile.width - 0.5;
  const ch = k.height < t.tile.height - 0.5;
  return cw && ch ? `${w}×${h}` : cw ? `${w}` : `${h}`;
}

/** Rozměry řezaných kusů (jemná podrobnost), jen kde se text vejde. */
function cutLabels(c: PanelCtx, p: RoomElevationPanel, t: SurfaceTiling, color: string): Primitive[] {
  const hMm = c.paper.labelText * 0.8;
  const h = hMm * c.scale;
  return t.layout.pieces
    .filter((k) => !k.whole)
    .flatMap((k): Primitive[] => {
      const text = cutText(t, k);
      if (k.height < 1.6 * h || k.width < (text.length * 0.65 + 0.6) * h) return [];
      const pts = k.polygons.flatMap((q) => q.outer);
      const mid = {
        x: pts.reduce((s, q) => s + q.x, 0) / pts.length,
        y: pts.reduce((s, q) => s + q.y, 0) / pts.length,
      };
      return [
        {
          kind: 'text',
          at: toDrawing(p, mid),
          text,
          heightMm: hMm,
          angle: 0,
          color,
          source: { elementId: c.room.id, role: 'rozměr řezu' },
        },
      ];
    });
}

/** Křížek s kroužkem v počátku spárořezu (táhne se myší, covering.setOrigin). */
export function originMark(at: Vec2, size: number, st: Stroke, id: string): Primitive[] {
  const r = size / 2;
  const ring = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 2 * Math.PI;
    return { x: at.x + (r / 2) * Math.cos(a), y: at.y + (r / 2) * Math.sin(a) };
  });
  return [
    line(
      [
        { x: at.x - r, y: at.y },
        { x: at.x + r, y: at.y },
      ],
      st,
      'počátek spárořezu',
      id,
    ),
    line(
      [
        { x: at.x, y: at.y - r },
        { x: at.x, y: at.y + r },
      ],
      st,
      'počátek spárořezu',
      id,
    ),
    line(ring, st, 'počátek spárořezu', id, true),
  ];
}

const joints = (c: PanelCtx, p: RoomElevationPanel, t: SurfaceTiling, js: Stroke): Primitive[] =>
  t.layout.joints.map((s) => line([toDrawing(p, s.a), toDrawing(p, s.b)], js, 'spárořez', c.room.id));

function tiling(c: PanelCtx, p: RoomElevationPanel): Primitive[] {
  const out: Primitive[] = [];
  const marked = new Set<string>();
  for (const t of p.tilings) {
    const l = c.look.type(t.type);
    if (!l.line.visible) continue;
    const narrow = c.view.narrowCuts === true && l.narrow.fillColor;
    if (narrow)
      for (const k of t.layout.pieces.filter((x) => x.narrow))
        out.push(...fills(k.polygons, p, narrow, l.narrow.transparency, c.room.id, 'úzký řez'));
    if (l.joint) out.push(...joints(c, p, t, strokeOf(l.joint, l.joint.layerPen)));
    if (c.detail === 'fine') out.push(...cutLabels(c, p, t, l.line.lineColor));
    if (t.originKey && !marked.has(t.originKey)) {
      marked.add(t.originKey);
      const size = (c.paper.tileOriginMark ?? 4) * c.scale;
      out.push(
        ...originMark(toDrawing(p, t.layout.cross), size, strokeOf(l.line, l.line.projectionPen), c.room.id),
      );
    }
  }
  return out;
}

/** Plocha panelu: výplně dospod, pak spárořez, hranice zón a otvory. */
function face(c: PanelCtx, p: RoomElevationPanel): Primitive[] {
  return [
    ...(c.coverings ? zoneFills(c, p) : []),
    ...(c.coverings && c.joints ? tiling(c, p) : []),
    ...(c.coverings ? zoneLines(c, p) : []),
    ...(c.coverings ? regionLines(c, p) : []),
    ...openings(c, p),
  ];
}

/** Celý panel: stěna, předstěny před ní, předměty a obrys navrch. */
export function drawPanel(
  c: PanelCtx,
  p: RoomElevationPanel,
  fixtures: PanelFixtures | null = null,
  fronts: readonly RoomElevationPanel[] = [],
): Primitive[] {
  if (!fronts.length) return [...drawPanelFixtures(c, p, fixtures, face(c, p)), ...outline(c, p)];
  // Hrany předstěny patří ke stěně: umyvadlo na ní je zakryje.
  const wall = [
    ...face(c, p),
    ...outline(c, p),
    ...fronts.flatMap((f) => [...face(c, f), ...frontEdge(c, f, p.box.v1)]),
  ];
  return drawPanelFixtures(c, p, fixtures, wall);
}
