// Dolištování (připomínka uživatele 2026-12-11 / 6; Revit / Archicad, kuchyňská praxe): lišty v líci čel,
// které vyplní mezeru mezi skříní a stěnou (vlevo, vpravo – od podlahy po vršek skříně) a stropem (nahoře –
// přes celou šířku i s bočními lištami). Vlastnost korpusu `fillers` (šířky v mm); dílce role „dolištování“
// (gen filler-l, filler-r, filler-t) jsou v kresbě, 3D i legendě. „Dotáhnout“ změří mezeru k líci stěny
// nebo sousední skříni (do 300 mm) a ke stropu místnosti.
import { insidePolys } from '../ceiling/segments.ts';
import { roomHeights } from '../ceiling/zones.ts';
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roomHeight } from '../room/geometry.ts';
import { roomInfo } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import type { Ctx } from './corpus.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { kitOf, kitTop } from './kit.ts';
import { snapEdges } from './snap.ts';
import type { Board, Cabinet, CabinetFillers } from './types.ts';

type Gen = Omit<Board, 'id'>;

/** Klíč horní lišty. */
export const FILLER_TOP = 'filler-t';

/** Nejdelší mezera, kterou „Dotáhnout“ vyplní (větší = skříň ke stěně nepatří). */
export const MAX_FILLER = 300;

export const FILLER_SIDES = ['left', 'right', 'top'] as const;
export type FillerSide = (typeof FILLER_SIDES)[number];

/** Lišty dolištování podle šířek v korpusu (v rovině čel; bez čel před korpusem). */
export function fillerBoards({ p, t, y0 }: Ctx): Gen[] {
  const f = p.fillers;
  if (!f) return [];
  const tf = t('filler');
  const y = y0 >= tf ? 0 : y0 - tf;
  const [l, r, top] = [f.left ?? 0, f.right ?? 0, f.top ?? 0];
  const strip = (name: string, gen: string, x: number, z: number, length: number, width: number): Gen => ({
    role: 'filler',
    name,
    gen,
    orientation: 'front',
    ...{ x, y, z, length, width, thickness: tf },
  });
  return [
    ...(l > 0 ? [strip('dolištování vlevo', 'filler-l', -l, 0, l, p.height)] : []),
    ...(r > 0 ? [strip('dolištování vpravo', 'filler-r', p.width, 0, r, p.height)] : []),
    ...(top > 0 ? [strip('dolištování nahoře', FILLER_TOP, -l, p.height, l + p.width + r, top)] : []),
  ];
}

/** Mezera od boku skříně (x = 0 vlevo, x = šířka vpravo) k nejbližší hraně ve směru ven, v polovině hloubky. */
function sideGap(model: Model, c: Cabinet, side: 'left' | 'right'): number | null {
  const k = c.corpus;
  if (!k) return null;
  const f = cabinetFrame(model, c);
  const loc = (q: Vec2) => ({ x: dot(sub(q, f.origin), f.ex), y: dot(sub(q, f.origin), f.ey) });
  const yc = k.depth / 2;
  let best: number | null = null;
  for (const e of snapEdges(model, c.storeyId, new Set([c.id]))) {
    const [a, b] = [loc(e.a), loc(e.b)];
    if ((a.y - yc) * (b.y - yc) > 0 || a.y === b.y) continue;
    const x = a.x + ((yc - a.y) / (b.y - a.y)) * (b.x - a.x);
    const d = side === 'left' ? -x : x - k.width;
    if (d >= -0.5 && d <= MAX_FILLER && (best === null || d < best)) best = Math.max(0, d);
  }
  return best === null ? null : Math.round(best);
}

/** Nejnižší strop místnosti nad skříní (střed a rohy); jinde v místnosti může být výš nebo níž. */
function heightOver(model: Model, room: Room, c: Cabinet, k: { width: number; depth: number }): number {
  const frame = cabinetFrame(model, c);
  const at = [
    [k.width / 2, k.depth / 2],
    ...[1, k.width - 1].flatMap((x) => [1, k.depth - 1].map((y) => [x, y] as const)),
  ].map(([x = 0, y = 0]) => toPlan(frame, x, y));
  const over = roomHeights(model, room).zones.filter((z) => at.some((p) => insidePolys(p, z.polygons)));
  return over.length ? Math.min(...over.map((z) => z.height)) : roomHeight(model, room);
}

/** Mezera od vršku skříně ke stropu místnosti, ve které skříň stojí (bez místnosti výška podlaží). */
function topGap(model: Model, c: Cabinet): number | null {
  const k = c.corpus;
  if (!k || c.slope?.manual) return null;
  const centre = toPlan(cabinetFrame(model, c), k.width / 2, k.depth / 2);
  const room = Object.values(model.rooms).find((r) => {
    if (r.storeyId !== c.storeyId) return false;
    const g = roomInfo(model, r);
    return g.state === 'ok' && pointInPolygon(centre, g.outline);
  });
  const ceiling = room ? heightOver(model, room, c, k) : (model.storeys[c.storeyId]?.height ?? 0);
  const d = Math.round(ceiling - c.elevation - k.height - kitTop(c, kitOf(c)));
  return d <= MAX_FILLER ? Math.max(0, d) : null;
}

/** Mezera, kterou má lišta na straně zakrýt (mm); 0 = skříň u souseda stojí těsně, null = soused do 300 mm není. */
export const fillerGap = (model: Model, c: Cabinet, side: FillerSide): number | null =>
  side === 'top' ? topGap(model, c) : sideGap(model, c, side);

/** Dolištování dotažené ke stěně / skříni a stropu; strany bez nalezené mezery zůstanou, jak jsou. */
export function fittedFillers(
  model: Model,
  c: Cabinet,
  sides: readonly FillerSide[] = FILLER_SIDES,
): CabinetFillers {
  const out: { -readonly [K in FillerSide]?: number } = { ...c.corpus?.fillers };
  for (const s of sides) {
    const d = fillerGap(model, c, s);
    if (d !== null) out[s] = d;
  }
  return out;
}
