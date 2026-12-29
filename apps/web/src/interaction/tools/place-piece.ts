// Kam nový kus nábytku přijde (nástroje Skříň a Nový kus nábytku): u stěny zády k líci a posun jen podél ní, volně
// levým předním rohem v bodě s natočením po 90°; hrany kusu se přichytí ke stěnám a sousednímu nábytku.
import { boxOutline, placeCabinetAt, snapShift, type Id, type Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { edgesFor, SNAP_PX } from './select/cabinet-ops.ts';

export interface PieceSize {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  /** Spodek kusu nad podlažím (mm): nad nízkou předstěnou visí kus na stěně za ní. */
  readonly elevation?: number;
}
export interface PiecePlace {
  /** Bod příkazu: u stěny střed šířky, volně levý přední roh. */
  readonly point: Vec2;
  readonly position: Vec2;
  readonly angle: number;
  readonly wallId: Id | null;
}

/** Lokální soustava kusu z polohy a natočení. */
function frameOf(pl: { position: Vec2; angle: number }) {
  const a = (pl.angle * Math.PI) / 180;
  const ex = { x: Math.cos(a), y: Math.sin(a) };
  return { origin: pl.position, ex, ey: { x: -ex.y, y: ex.x }, z0: 0 };
}

const boxOf = (d: PieceSize) => ({ x: 0, y: 0, z: 0, dx: d.width, dy: d.depth, dz: d.height });

export function placePiece(s: Session, at: Vec2, d: PieceSize, turn: number, alt: boolean): PiecePlace {
  const found = placeCabinetAt(s.model, s.storeyId, at, d.width, d.depth, d.elevation);
  const pl = found.wallId ? found : { ...found, angle: turn };
  if (alt) return { ...pl, point: at };
  const f = frameOf(pl);
  const v = snapShift(f, boxOf(d), edgesFor(s, []), s.viewport.px(SNAP_PX));
  // U stěny jen posun podél stěny (osa x kusu) – kolmo ho ke stěně postaví příkaz sám.
  const along = pl.wallId ? f.ex.x * v.x + f.ex.y * v.y : null;
  const shift = along === null ? v : { x: f.ex.x * along, y: f.ex.y * along };
  const moved = (p: Vec2) => ({ x: p.x + shift.x, y: p.y + shift.y });
  return { ...pl, position: moved(pl.position), point: moved(pl.point) };
}

export const pieceOutline = (pl: PiecePlace, d: PieceSize): Vec2[] => boxOutline(frameOf(pl), boxOf(d));
