// Na který líc stěny předstěna přijde: zadaný, na straně bodu, jinak jediný líc v místnosti.
import { roomBefore } from '../fixture/along.ts';
import { faceLine, type FaceLine } from '../fixture/face-line.ts';
import { faceRuns } from '../fixture/run.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';

export function faceToRoom(m: Model, w: Wall, face?: 'ref' | 'opp', at?: Vec2): FaceLine | string {
  const lines = (face ? [face] : (['ref', 'opp'] as const)).flatMap((f) => faceLine(m, w.id, f) ?? []);
  const [first, second] = lines;
  if (!first) return 'Stěna z obrysu nemá rovný líc, předstěna k ní nejde';
  if (first.arc) return 'Předstěna jde jen k rovné stěně';
  if (!second) return first;
  if (at) return Math.abs(first.depthOf(at)) <= Math.abs(second.depthOf(at)) ? first : second;
  const inRoom = lines.filter((l) => faceRuns(m, l).some((r) => roomBefore(m, l, r)));
  return inRoom.length === 1
    ? (inRoom[0] as FaceLine)
    : 'face: zadej líc stěny ref nebo opp (vypíše item.wallSpots), nebo bod at v místnosti';
}
