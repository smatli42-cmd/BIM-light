// Předstěna po příkazu (základ 4): záda leží na líci stěny za ní a jdou s ním. Kopie, rozdělená nebo sloučená stěna:
// předstěna přejde na líc, který za ní opravdu je. Nezbyl-li žádný, zůstane jako samostatná stěna a příkaz to řekne.
import { faceRun } from '../fixture/run.ts';
import { followOffset } from '../electro/follow.ts';
import type { FaceLine } from '../fixture/face-line.ts';
import { dist } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { findWall } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import {
  allFronts,
  hostLine,
  lineBehind,
  offLine,
  seat,
  spanOn,
  type FrontSpan,
  type FrontWall,
} from './place.ts';
import { withoutWalls } from './without.ts';

/** Předstěna odtažená od stěny dál už u ní nestojí (mm; jako předmět na stěně). */
const REACH = 300;
/** Kopie a rozdělená stěna: líc musí být přímo za zády (mm). */
const TOUCH = 5;
const SAME = 0.01;

/** Konec, který stál v rohu, v něm zůstane i po posunu boční stěny. */
function cornered(
  before: Model,
  m: Model,
  was: FaceLine,
  line: FaceLine,
  id: string,
  a: FrontSpan,
  b: FrontSpan,
) {
  const [r0, r1] = [
    faceRun(withoutWalls(before, [id]), was, (a.lo + a.hi) / 2),
    faceRun(withoutWalls(m, [id]), line, (b.lo + b.hi) / 2),
  ];
  const at = (side: 'left' | 'right', old: number, now: number) =>
    r0[side].kind === 'corner' && r1[side].kind === 'corner' && Math.abs(r0[side].t - old) < 1
      ? r1[side].t
      : now;
  return { lo: at('left', a.lo, b.lo), hi: at('right', a.hi, b.hi) };
}

type Place = { readonly line: FaceLine; readonly span: FrontSpan };

/** Leží na líci aspoň polovina předstěny? */
function onMost(line: FaceLine, s: FrontSpan): boolean {
  const over = Math.min(s.hi, line.ends[1]) - Math.max(s.lo, line.ends[0]);
  return over > (s.hi - s.lo) / 2;
}

/** Změnila se stěna za předstěnou, předstěna sama se nehnula: jde s lícem. */
function carried(before: Model, m: Model, w: FrontWall, line: FaceLine): Place | null {
  const was = hostLine(before, w.front, w.storeyId);
  if (!was) return null;
  const old = spanOn(was, w.path);
  const move = (t: number) => line.toT(followOffset(was.toU(t), was.wall.path, line.wall.path));
  const [a, b] = [move(old.lo), move(old.hi)];
  const raw = { lo: Math.min(a, b), hi: Math.max(a, b) };
  const span = cornered(before, m, was, line, w.id, old, raw);
  if (onMost(line, raw)) return { line, span };
  // Zkrácená stěna: předstěna mezi rohy se zkrátí s ní. Rozdělená: patří k části, která je za ní.
  return behind(m, w, TOUCH) ?? (span.hi - span.lo > 1 && onMost(line, span) ? { line, span } : null);
}

function behind(m: Model, w: FrontWall, reach: number): Place | null {
  const line = lineBehind(m, w, reach);
  return line && { line, span: spanOn(line, w.path) };
}

/** Předstěna posunutá sama, zkopírovaná nebo vložená: zůstane u svého líce, je-li opravdu za ní. */
function seated(w: FrontWall, line: FaceLine, reach: number): Place | null {
  const { depth, parallel } = offLine(line, w.path);
  const span = spanOn(line, w.path);
  return parallel && Math.abs(depth) <= reach && onMost(line, span) ? { line, span } : null;
}

/** Líc a úsek předstěny po příkazu; null = za zády už žádná stěna není. */
function placeOf(before: Model, m: Model, w: FrontWall): Place | null {
  const prev = findWall(before, w.id);
  const line = hostLine(m, w.front, w.storeyId);
  const still = !!prev?.front && prev.path === w.path && prev.front.wallId === w.front.wallId;
  if (still) return (line && carried(before, m, w, line)) ?? behind(m, w, TOUCH);
  const reach = prev ? REACH : TOUCH;
  return (line && seated(w, line, reach)) ?? behind(m, w, reach);
}

const sameSeat = (w: FrontWall, s: ReturnType<typeof seat>) =>
  w.front.wallId === s.front.wallId &&
  w.front.face === s.front.face &&
  w.referenceLine === s.referenceLine &&
  w.side === s.side &&
  dist(w.path.start, s.path.start) < SAME &&
  dist(w.path.end, s.path.end) < SAME;

/** Předstěny po příkazu. */
export function followFronts(before: Model, m: Model, notes?: string[]): Model {
  if (before.elements === m.elements && before.wallTypes === m.wallTypes) return m;
  const changed = allFronts(m).flatMap((w): Wall[] => {
    const at = placeOf(before, m, w);
    if (at && at.span.hi - at.span.lo > 1) {
      const s = seat(at.line, at.span);
      return sameSeat(w, s) ? [] : [{ ...w, ...s }];
    }
    notes?.push('Předstěna už nestojí u žádné stěny a zůstala jako samostatná stěna.');
    const { front: _front, ...rest } = w;
    return [rest];
  });
  return changed.length ? putElements(m, changed) : m;
}
