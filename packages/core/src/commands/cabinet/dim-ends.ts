// Přepis řídicí kóty u otvoru a u jednoho dílce (připomínka uživatele k náhledu A1 2026-12-15 / 2: „plné
// kótování“): konec u hrany výřezu výřez posune (cutout.update), úsek s oběma konci u jednoho dílce nebo
// výřezu změní jeho rozměr – dolní / levý konec stojí, horní / pravý se posune (Rozhodl Code A1 10).
import { boxRange, edgeValue, type DimAnchor, type LocalAxis } from '../../cabinet/dim-anchors.ts';
import { PLANE_AXES } from '../../cabinet/dim-cutouts.ts';
import { boardBox } from '../../cabinet/frame.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Model } from '../../model/types.ts';
import { cutoutUpdate } from '../cutout/shape.ts';
import { fail, type CommandContext } from '../types.ts';
import { cabinetSetBoardEdge } from './board-tools.ts';

/** Výřez konce kóty a souřadnice jeho středu v rovině dílce, která leží na ose kóty. */
function cutoutOf(c: Cabinet, a: DimAnchor) {
  const b = c.boards.find((x) => x.id === a.board) ?? fail('not-found', `Dílec ${a.board} ve skříni není`);
  const cu =
    b.cutouts?.find((x) => x.id === a.cutout) ?? fail('not-found', `Výřez ${a.cutout} v dílci ${b.id} není`);
  const axis = a.edge[0] as LocalAxis;
  const [u, v] = PLANE_AXES[b.orientation];
  if (axis !== u && axis !== v) fail('invalid', `Výřez ${cu.id} na ose ${axis} kótou nejde posunout.`);
  return { b, cu, coord: axis === u ? ('x' as const) : ('y' as const) };
}

/** Posun výřezu o `delta` po ose kóty (cutout.update). */
export function moveCutoutBy(model: Model, c: Cabinet, a: DimAnchor, delta: number, ctx: CommandContext) {
  const { b, cu, coord } = cutoutOf(c, a);
  const p = { cabinetId: c.id, boardId: b.id, cutoutId: cu.id, [coord]: cu[coord] + delta };
  return cutoutUpdate.run(model, p, ctx).model;
}

/** Rozměr výřezu po ose kóty o `delta` větší; spodní / levá hrana stojí. */
function resizeCutout(model: Model, c: Cabinet, a: DimAnchor, delta: number, ctx: CommandContext) {
  const { b, cu, coord } = cutoutOf(c, a);
  const turned = Math.abs(Math.round(cu.angle / 90)) % 2 === 1;
  if (turned && cu.shape !== 'circle') fail('invalid', `Natočený výřez ${cu.id} měň v info boxu.`);
  const size = cu.shape === 'circle' || coord === 'x' ? 'width' : 'depth';
  const p = {
    cabinetId: c.id,
    boardId: b.id,
    cutoutId: cu.id,
    [size]: cu[size] + delta,
    [coord]: cu[coord] + delta / 2,
  };
  return cutoutUpdate.run(model, p, ctx).model;
}

/** Úsek s oběma konci u jednoho dílce / výřezu: změna jeho rozměru, horní konec `top` se posune. */
export function resizeByDim(model: Model, c: Cabinet, top: DimAnchor, delta: number, ctx: CommandContext) {
  if (top.cutout) return resizeCutout(model, c, top, delta, ctx);
  const b =
    c.boards.find((x) => x.id === top.board) ?? fail('not-found', `Dílec ${top.board} ve skříni není`);
  const k = boardBox(b);
  const [lo, hi] = boxRange(k, top.edge[0] as LocalAxis);
  if (hi - lo + delta < 1) fail('invalid', 'Dílec by měl nulový rozměr.');
  const value = edgeValue(k, top.edge) + delta;
  return cabinetSetBoardEdge.run(model, { cabinetId: c.id, boardId: b.id, edge: top.edge, value }, ctx).model;
}
