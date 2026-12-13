// Čtvereček vzorku v rozpisce výkresu obkladu (krok A připomínek 2026-12-07): přesně to, co je na stěně –
// výplň barvou úpravy (funkce grafiky, `surfaceLook`), u formátu spárořez s vazbou a natočením typu,
// zmenšený tak, aby byly vidět aspoň tři dlaždice (jinak by velký formát ve čtverečku spáru neměl), spáry
// perem a barvou spár typu. Obrys perem hranice zón. Velikost čtverečku na papíře z `paperSizes`.
import type { Primitive } from '../drawing/primitives.ts';
import { surfaceLook } from '../covering/color.ts';
import { planePolygon, rect } from '../covering/polygon.ts';
import { layoutTile } from '../covering/tiles.ts';
import { tileLayout } from '../covering/tiling.ts';
import type { CoveringType, TileFormat } from '../covering/types.ts';
import type { PanelCtx } from './draw-panel.ts';
import { strokeOf } from './look.ts';

/** Kolik dlaždic aspoň po delší straně čtverečku (vzor musí být poznat). */
const MIN_TILES = 3;

/** Formát zmenšený do čtverečku strany `size` (mm výkresu); malý formát zůstane v měřítku výkresu. */
export function swatchTile(tile: TileFormat, size: number): TileFormat {
  const step = Math.max(tile.width, tile.height) + tile.joint;
  const k = Math.min(1, size / (MIN_TILES * step));
  return { ...tile, width: tile.width * k, height: tile.height * k, joint: tile.joint * k };
}

/** Vzorek typu ve čtverečku s levým dolním rohem (x, y) a stranou `size` (mm výkresu). */
export function legendSwatch(
  c: PanelCtx,
  type: CoveringType,
  x: number,
  y: number,
  size: number,
): Primitive[] {
  const ring = rect(x, y, x + size, y + size);
  const source = { elementId: c.view.id, role: 'vzorek úpravy' };
  const out: Primitive[] = [];
  const look = surfaceLook(c.model, c.room, type.id, c.view);
  if (look.visible && look.color)
    out.push({ kind: 'fill', polygon: ring, color: look.color, transparency: look.transparency, source });
  const l = c.look.type(type);
  const tile = layoutTile(c.model, type);
  if (c.joints && tile && l.line.visible && l.joint) {
    const js = strokeOf(l.joint, l.joint.layerPen);
    const lay = tileLayout(planePolygon(ring), swatchTile(tile, size), { x: 0, y: 0 });
    for (const s of lay.joints)
      out.push({ kind: 'line', points: [s.a, s.b], closed: false, stroke: js, source });
  }
  const st = strokeOf(c.look.room, c.look.room.projectionPen);
  out.push({ kind: 'line', points: ring, closed: true, stroke: st, source });
  return out;
}
