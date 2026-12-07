// Navázání spárořezu sousedních ploch (prvky stavby 9): ostění otvoru navazuje na líc stěny (řady a sloupce
// pokračují, u hrany ostění je celá hrana dlaždice) a se zapnutou volbou místnosti `tileWrap` pokračuje
// spárořez stěn přes roh – jako by se stěny rozvinuly do pásu. Počátek mřížky (pivot) se přepočítá do
// souřadnic sousední plochy a posune na nejbližší rovnocenný bod u plochy (`nearestOrigin`).
import type { Vec2 } from '../geometry/index.ts';
import { surfacePoint } from './frame.ts';
import type { CoveringSurface } from './surface-types.ts';
import { bondShift, nearestOrigin, rowShift, tileAngle } from './tile-frame.ts';
import { alignAnchor, alignShift } from './tiling.ts';
import type { TileFormat } from './types.ts';

/** Plocha stěny s vlastním rozvržením (vstup navázání). */
export interface LinkFace {
  readonly surface: CoveringSurface;
  readonly tile: TileFormat;
  readonly typeId: string;
  /** Počátek mřížky v rovině plochy. */
  readonly origin: Vec2;
}

const near = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) < 1;
const flat = (s: CoveringSurface, u: number): Vec2 => {
  const p = surfacePoint(s.frame, { x: u, y: 0 });
  return { x: p.x, y: p.y };
};

/**
 * Počátky stěn navázané přes roh: od nejdelší plochy (stejná zóna a typ) střídavě dopředu a dozadu po
 * obvodu, dokud se řetěz nepotká – nenavazující roh tak vyjde naproti hlavní stěně. Vrací mapu id plochy
 * → { počátek, id hlavní plochy }.
 */
export function wrapOrigins(faces: readonly LinkFace[]): Map<string, { origin: Vec2; master: string }> {
  const out = new Map<string, { origin: Vec2; master: string }>();
  const groups = new Map<string, LinkFace[]>();
  for (const f of faces) {
    const k = `${f.surface.zone ?? 0}|${f.typeId}`;
    groups.set(k, [...(groups.get(k) ?? []), f]);
  }
  for (const list of groups.values()) {
    const len = (f: LinkFace) => f.surface.faceLength ?? 0;
    const master = list.reduce((a, b) => (len(b) > len(a) ? b : a));
    if (tileAngle(master.tile) !== 0 && list.length > 1) continue;
    out.set(master.surface.id, { origin: master.origin, master: master.surface.id });
    let fwd: LinkFace | undefined = master;
    let back: LinkFace | undefined = master;
    const ends = (f: LinkFace) => [flat(f.surface, 0), flat(f.surface, len(f))] as const;
    const step = (from: LinkFace, dir: 1 | -1): LinkFace | undefined => {
      const [a0, a1] = ends(from);
      const next = list.find(
        (f) => !out.has(f.surface.id) && near(dir > 0 ? a1 : a0, ends(f)[dir > 0 ? 0 : 1]),
      );
      const o = out.get(from.surface.id)?.origin;
      if (!next || !o) return undefined;
      const raw = { x: dir > 0 ? o.x - len(from) : o.x + len(next), y: o.y };
      const target = alignAnchor(next.surface.polygons, next.tile);
      out.set(next.surface.id, { origin: nearestOrigin(raw, target, next.tile), master: master.surface.id });
      return next;
    };
    while (fwd || back) {
      fwd = fwd && step(fwd, 1);
      back = back && step(back, -1);
    }
  }
  return out;
}

/**
 * Počátek a formát ostění navázaného na líc stěny (stejná stěna, strana, úsek a zóna). Boky a nadpraží /
 * parapet: celá hrana dlaždice u hrany ostění, řady (bok) a sloupce (nadpraží, parapet) pokračují ze stěny,
 * vazba se v ostění neuplatní. Dno niky pokračuje jako stěna. Natočený obklad se nenavazuje (vlastní).
 */
export function jambOrigin(
  jamb: CoveringSurface,
  wall: LinkFace,
  tile: TileFormat,
): { origin: Vec2; tile: TileFormat } | null {
  const at = jamb.jambAt;
  if (!at || tileAngle(wall.tile) !== 0 || tileAngle(tile) !== 0) return null;
  const ws = alignShift(wall.tile);
  const c = { x: wall.origin.x + ws.x, y: wall.origin.y + ws.y };
  const pu = wall.tile.width + wall.tile.joint;
  const pv = wall.tile.height + wall.tile.joint;
  const colAt = (v: number) => c.x + rowShift(Math.floor((v - c.y) / pv), bondShift(wall.tile), pu) - at.u0;
  const stack: TileFormat = { ...tile, bond: 'stack' };
  const corner = (() => {
    switch (jamb.jambPart) {
      case 'left':
        return { x: 0, y: c.y };
      case 'right':
        return { x: at.depth - tile.width, y: c.y };
      case 'head':
        return { x: colAt(at.v1 + 1), y: at.depth - tile.height };
      case 'sill':
        return { x: colAt(at.v0 - 1), y: 0 };
      default:
        return null;
    }
  })();
  if (!corner) return { origin: { x: wall.origin.x - at.u0, y: wall.origin.y }, tile };
  const s = alignShift(stack);
  return { origin: { x: corner.x - s.x, y: corner.y - s.y }, tile: stack };
}
