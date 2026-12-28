// Předmět na místě u stěny jako kus modelu: zády k líci = uchycený na stěnu, pootočený Mezerníkem = volně, dokud za
// zády nemá jinou stěnu (roh). Výška spodku je míra kusu.
import type { FaceMount } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import { wallFrame } from '../item/wall-face.ts';
import type { Model } from '../model/types.ts';
import type { FaceLine } from './face-line.ts';
import { nearestWall, poseOnLine, spanOf, type FixtureSpot } from './spot.ts';

/** Uložení na líci: střed kusu po stěně a výška středu nad podlahou. */
export function wallMount(m: Model, it: Item, line: FaceLine, t: number): FaceMount {
  const host = { wall: line.wall.id, face: line.face };
  const floor = m.storeys[line.wall.storeyId]?.elevation ?? 0;
  const z0 = wallFrame(m, host)?.z0 ?? floor;
  const v = it.elevation + floor - z0 + spanOf(m, it).height / 2;
  return { kind: 'face', host, side: 'front', u: line.toU(t), v, angle: 0 };
}

/** Dotýká se zády líce (mm)? */
const TOUCH = 1;

export function fixtureAt(m: Model, item: Item, s: Pick<FixtureSpot, 'line' | 't' | 'turn'>): Item {
  const { mount: _mount, laid: _laid, ...bare } = item;
  const it: Item = { ...bare, ...poseOnLine(m, item, s.line, s.t, s.turn) };
  if (s.turn === 0) return { ...it, mount: wallMount(m, it, s.line, s.t) };
  const back = nearestWall(
    m,
    it.storeyId,
    it.point,
    TOUCH,
    (h) => Math.abs(h.line.at(h.t).facing - it.rotation) < 0.01,
  );
  return back ? { ...it, mount: wallMount(m, it, back.line, back.line.tOf(it.point)) } : it;
}
