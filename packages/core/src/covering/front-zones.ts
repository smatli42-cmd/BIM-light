// Povrchy předstěny jdou s povrchy stěny za ní, dokud předstěna nemá svoje (návrh kap. 5: se stěnou jeden pohled).
import type { Model } from '../model/types.ts';
import { allFronts, FRONT_FACE } from '../wall-front/place.ts';
import { faceKey, type RoomCoverings } from './types.ts';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Změněné povrchy: změnila-li se stěna a předstěna měla dosud totéž co ona, změní se s ní. */
export function frontsAlike(m: Model, old: RoomCoverings, next: RoomCoverings): RoomCoverings {
  const [was, now] = [old.wallOverrides ?? {}, next.wallOverrides ?? {}];
  if (was === now) return next;
  let out = now;
  for (const w of allFronts(m)) {
    const [wall, front] = [faceKey(w.front.wallId, w.front.face), faceKey(w.id, FRONT_FACE)];
    const alone = same(was[wall], now[wall]) || !same(was[front], now[front]) || !same(was[wall], was[front]);
    if (alone) continue;
    const { [front]: _own, ...rest } = out;
    const zones = now[wall];
    out = zones ? { ...rest, [front]: zones } : rest;
  }
  return out === now ? next : { ...next, wallOverrides: out };
}
