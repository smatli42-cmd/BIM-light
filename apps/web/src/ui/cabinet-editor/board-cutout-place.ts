// Umístění výřezu dílce kliknutím ve velkém pohledu editoru skříně (připomínka uživatele 2026-12-13, 2. kolo;
// standard-rucni-kresleni RK2): náhled obdélníku u kurzoru přichycený k hranám a osám dílce a k jiným
// výřezům (Alt volně), klik do dílce = cutout.add, klik mimo dílec řekne proč, Esc konec (editor-input.ts).
import { boardPlaneMap, boardPlaneView, cutoutSnap, type Cutout, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { boardCutoutPlacing, startBoardCutoutPlacing } from '../../session/board-cutout-place.ts';
import type { Session } from '../../session/session.ts';
import type { EditorViewKind } from './editor-drawing.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export interface PlaceGhost {
  /** Obrys náhledu v kresbě pohledu. */
  readonly ring: Vec2[];
  /** Střed v rovině dílce a v kresbě pohledu. */
  readonly uv: Vec2;
  readonly at: Vec2;
  readonly label: string | null;
  readonly inside: boolean;
}

/** Náhled výřezu u kurzoru (q v px), null = jiný pohled než rovina dílce / nic se neumisťuje. */
export function placeGhost(s: Session, id: string, kind: EditorViewKind, v: Viewport, q: Vec2, alt = false) {
  const p = boardCutoutPlacing(id);
  const c = s.model.cabinets?.[id];
  const b = c?.boards.find((x) => x.id === p?.boardId);
  if (!p || !c || !b || boardPlaneView(b) !== kind) return null;
  const map = boardPlaneMap(s.model, c, b);
  const raw = map.from(v.toWorld(q));
  const ghost: Cutout = {
    id: '~nový',
    shape: 'rect',
    x: r1(raw.x),
    y: r1(raw.y),
    width: p.width,
    depth: p.depth,
    radius: p.radius,
    angle: 0,
  };
  const host = { cabinetId: id, boardId: b.id };
  const snap = cutoutSnap(s.model, host, ghost, { x: 0, y: 0 }, alt ? 0 : 8 / v.s);
  const uv = { x: r1(ghost.x + snap.delta.x), y: r1(ghost.y + snap.delta.y) };
  const [hw, hd] = [p.width / 2, p.depth / 2];
  const corners = [
    { x: uv.x - hw, y: uv.y - hd },
    { x: uv.x + hw, y: uv.y - hd },
    { x: uv.x + hw, y: uv.y + hd },
    { x: uv.x - hw, y: uv.y + hd },
  ];
  const inside = uv.x >= 0 && uv.x <= b.length && uv.y >= 0 && uv.y <= b.width;
  return { ring: corners.map((x) => map.to(x)), uv, at: map.to(uv), label: snap.label, inside } as PlaceGhost;
}

/** Klik při umisťování: do dílce položí výřez; vrací, jestli stisk převzal. */
export function placeBoardCutout(
  s: Session,
  id: string,
  kind: EditorViewKind,
  v: Viewport,
  q: Vec2,
  alt = false,
): boolean {
  const p = boardCutoutPlacing(id);
  if (!p) return false;
  const g = placeGhost(s, id, kind, v, q, alt);
  if (!g) {
    s.toast('Výřez dílce se vkládá v pohledu, kde dílec leží v rovině výkresu.', 'bad');
    return true;
  }
  if (!g.inside) {
    s.toast('Výřez musí ležet v dílci – klikni do dílce.', 'bad');
    return true;
  }
  startBoardCutoutPlacing(s, null);
  if (p.template) {
    const host = { board: [id, p.boardId] };
    const mount = { kind: 'face', host, u: g.uv.x, v: g.uv.y };
    return (s.run('item.place', { template: p.template, mount }), true);
  }
  s.run('cutout.add', {
    cabinetId: id,
    boardId: p.boardId,
    ...g.uv,
    width: p.width,
    depth: p.depth,
    radius: p.radius,
  });
  return true;
}
