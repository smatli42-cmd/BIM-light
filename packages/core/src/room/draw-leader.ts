// Kresba odkazové čáry razítka místnosti (pokyn uživatele 2026-11-30): tenká čára z položky kresby
// `room.tagLeader` (základy 11, 32), na konci tečka (ISO 128-22: odkaz končící uvnitř předmětu), šipka nebo nic.
// Velikost zakončení pevná na papíře (základ 29) jako zakončení kót.
import { drawMarker } from '../dimension/marker.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { LEADER_GAP_MM, leaderPath, type StampBox } from './leader.ts';
import type { Room } from './types.ts';

/** Body čáry razítka pro měřítko (kresba, úchyty, dotaz pro AI); null = čára vypnutá. */
export function roomLeaderPoints(r: Room, box: StampBox, scale: number) {
  return r.tagLeader ? leaderPath(r, r.tagLeader, box, LEADER_GAP_MM * scale) : null;
}

export function drawRoomLeader(r: Room, box: StampBox, scale: number, gx: ElementGraphics): Primitive[] {
  const item = gx.item('room.tagLeader');
  const pts = item && roomLeaderPoints(r, box, scale);
  if (!item || !pts || pts.length < 2) return [];
  const source = { elementId: r.id, role: 'odkaz popisky místnosti' };
  const { stroke } = item;
  const out: Primitive[] = [{ kind: 'line', points: pts, closed: false, stroke, source }];
  const mark = r.tagLeader?.endMark ?? 'dot';
  const at = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  if (mark === 'none' || !at || !prev) return out;
  const len = Math.hypot(at.x - prev.x, at.y - prev.y) || 1;
  const dir = { x: (at.x - prev.x) / len, y: (at.y - prev.y) / len };
  out.push(...drawMarker(mark, { at, dir, mid: prev }, Number(item.options['size']) * scale, stroke, source));
  return out;
}
